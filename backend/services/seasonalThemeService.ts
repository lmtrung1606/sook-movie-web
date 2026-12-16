import mongoose from 'mongoose';
import SystemSetting from '../models/SystemSetting';

export const VALID_THEME_MODES = [
  'auto',
  'none',
  'christmas',
  'new-year',
  'lunar-tet',
  'valentine',
  'vn-national',
  'mid-autumn',
  'halloween',
] as const;

export type SeasonalThemeMode = (typeof VALID_THEME_MODES)[number];
export type EffectiveSeasonalTheme = Exclude<SeasonalThemeMode, 'auto'>;
export type PinnableSeasonalTheme = Exclude<EffectiveSeasonalTheme, 'none'>;

export const PINNABLE_THEMES: readonly PinnableSeasonalTheme[] = [
  'christmas',
  'new-year',
  'lunar-tet',
  'valentine',
  'vn-national',
  'mid-autumn',
  'halloween',
];

export const VALID_REACTION_KINDS = [
  'heart',
  'crystal',
  'star',
  'firework',
  'envelope',
  'blossom',
  'double-heart',
  'rose',
  'gold-star',
  'moon-lantern',
  'pumpkin',
  'bat',
] as const;
export type ReactionKind = (typeof VALID_REACTION_KINDS)[number];

const SETTING_KEY = 'seasonal_theme';
const PINNED_SETTING_KEY = 'seasonal_pinned_movies';
const MAX_PINS_PER_THEME = 12;
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

// Bảng tra ngày Mùng 1 Tết Nguyên Đán (Dương lịch Việt Nam UTC+7, 2025–2036)
export const LUNAR_NEW_YEAR_DATES: Record<number, string> = {
  2025: '2025-01-29',
  2026: '2026-02-17',
  2027: '2027-02-06',
  2028: '2028-01-26',
  2029: '2029-02-13',
  2030: '2030-02-03',
  2031: '2031-01-23',
  2032: '2032-02-11',
  2033: '2033-01-31',
  2034: '2034-02-19',
  2035: '2035-02-08',
  2036: '2036-01-28',
};

// Bảng tra ngày Rằm Trung Thu 15/08 Âm lịch (Dương lịch Việt Nam UTC+7, 2025–2036)
export const MID_AUTUMN_DATES: Record<number, string> = {
  2025: '2025-10-06',
  2026: '2026-09-25',
  2027: '2027-09-15',
  2028: '2028-10-03',
  2029: '2029-09-22',
  2030: '2030-09-12',
  2031: '2031-10-01',
  2032: '2032-09-19',
  2033: '2033-09-08',
  2034: '2034-09-27',
  2035: '2035-09-16',
  2036: '2036-10-04',
};

export interface PinnedMovieItem {
  slug: string;
  name: string;
  origin_name: string;
  thumb_url: string;
  year: string;
  lang: string;
  quality: string;
}

export type PinnedMoviesMap = Partial<Record<PinnableSeasonalTheme, PinnedMovieItem[]>>;

export interface SeasonalThemeStatePayload {
  mode: SeasonalThemeMode;
  effectiveTheme: EffectiveSeasonalTheme;
  updatedBy: string;
  updatedAt: string | null;
  pinnedMovies: PinnedMovieItem[];
  pinnedMoviesByTheme: PinnedMoviesMap;
}

interface InternalThemeCache {
  mode: SeasonalThemeMode;
  updatedBy: string;
  updatedAt: string | null;
  pinnedByTheme: PinnedMoviesMap;
  hydrated: boolean;
}

const themeCache: InternalThemeCache = {
  mode: 'auto',
  updatedBy: 'system',
  updatedAt: null,
  pinnedByTheme: {},
  hydrated: false,
};

export const isValidThemeMode = (value: unknown): value is SeasonalThemeMode =>
  typeof value === 'string' && (VALID_THEME_MODES as readonly string[]).includes(value);

export const isPinnableTheme = (value: unknown): value is PinnableSeasonalTheme =>
  typeof value === 'string' && (PINNABLE_THEMES as readonly string[]).includes(value);

export const normalizeReactionKind = (payload: unknown): ReactionKind => {
  const raw =
    typeof payload === 'string'
      ? payload
      : payload && typeof payload === 'object' && 'kind' in payload
        ? (payload as { kind?: unknown }).kind
        : undefined;
  if (typeof raw === 'string' && (VALID_REACTION_KINDS as readonly string[]).includes(raw)) {
    return raw as ReactionKind;
  }
  return 'heart';
};

export const sanitizePinnedMoviesList = (rawList: unknown): PinnedMovieItem[] => {
  if (!Array.isArray(rawList)) return [];
  const seen = new Set<string>();
  const clean: PinnedMovieItem[] = [];

  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const slug = String(rec.slug || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, '')
      .slice(0, 140);
    const name = String(rec.name || '')
      .trim()
      .slice(0, 180);
    if (!slug || !name || seen.has(slug)) continue;
    seen.add(slug);

    clean.push({
      slug,
      name,
      origin_name: String(rec.origin_name || '').trim().slice(0, 180),
      thumb_url: String(rec.thumb_url || '').trim().slice(0, 400),
      year: rec.year != null ? String(rec.year).trim().slice(0, 10) : '',
      lang: String(rec.lang || 'Vietsub').trim().slice(0, 40),
      quality: String(rec.quality || 'HD').trim().slice(0, 20),
    });

    if (clean.length >= MAX_PINS_PER_THEME) break;
  }

  return clean;
};

const parseStoredPinnedMap = (rawJson: unknown): PinnedMoviesMap => {
  if (typeof rawJson !== 'string' || !rawJson.trim()) return {};
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object') return {};
    const out: PinnedMoviesMap = {};
    for (const theme of PINNABLE_THEMES) {
      if (Array.isArray((parsed as Record<string, unknown>)[theme])) {
        out[theme] = sanitizePinnedMoviesList((parsed as Record<string, unknown>)[theme]);
      }
    }
    return out;
  } catch {
    return {};
  }
};

export const resolveEffectiveTheme = (
  mode: SeasonalThemeMode | string,
  now: Date = new Date()
): EffectiveSeasonalTheme => {
  if (!isValidThemeMode(mode)) {
    return 'none';
  }
  if (mode !== 'auto') {
    return mode;
  }

  const vnTime = new Date(now.getTime() + VN_OFFSET_MS);
  const year = vnTime.getUTCFullYear();
  const month = vnTime.getUTCMonth() + 1;
  const day = vnTime.getUTCDate();
  const currentDayUtc = Date.UTC(year, month - 1, day);

  // 1. Giáng Sinh: 15/12 -> 26/12
  if (month === 12 && day >= 15 && day <= 26) {
    return 'christmas';
  }

  // 2. Giao Thừa & Năm Mới Dương Lịch: 28/12 -> 03/01
  if ((month === 12 && day >= 28) || (month === 1 && day <= 3)) {
    return 'new-year';
  }

  // 3. Tết Nguyên Đán: từ 23 tháng Chạp (-7 ngày trước Mùng 1) đến hết Mùng 7 Tết (+6 ngày)
  const lunarIso = LUNAR_NEW_YEAR_DATES[year];
  if (lunarIso) {
    const [ty, tm, td] = lunarIso.split('-').map(Number);
    const tetDayUtc = Date.UTC(ty, tm - 1, td);
    const diffDays = Math.round((currentDayUtc - tetDayUtc) / DAY_MS);
    if (diffDays >= -7 && diffDays <= 6) {
      return 'lunar-tet';
    }
  }

  // 4. Valentine Lễ Tình Nhân: 12/02 -> 15/02 (kích hoạt khi không trùng tuần Tết Nguyên Đán)
  if (month === 2 && day >= 12 && day <= 15) {
    return 'valentine';
  }

  // 5. Đại Lễ 30/04 - 01/05 (28/04 -> 02/05) & Quốc Khánh 02/09 (31/08 -> 03/09)
  if (
    (month === 4 && day >= 28) ||
    (month === 5 && day <= 2) ||
    (month === 8 && day >= 31) ||
    (month === 9 && day <= 3)
  ) {
    return 'vn-national';
  }

  // 6. Tết Trung Thu: [-3 ngày, +1 ngày] quanh Rằm 15/08 Âm lịch (tức 12/08 -> 16/08 Âm lịch)
  const midAutumnIso = MID_AUTUMN_DATES[year];
  if (midAutumnIso) {
    const [my, mm, md] = midAutumnIso.split('-').map(Number);
    const midAutumnUtc = Date.UTC(my, mm - 1, md);
    const diffDays = Math.round((currentDayUtc - midAutumnUtc) / DAY_MS);
    if (diffDays >= -3 && diffDays <= 1) {
      return 'mid-autumn';
    }
  }

  // 7. Halloween Lễ Hội Ma: 25/10 -> 01/11
  if ((month === 10 && day >= 25) || (month === 11 && day === 1)) {
    return 'halloween';
  }

  return 'none';
};

const hydrateCacheIfNeeded = async (): Promise<void> => {
  if (themeCache.hydrated) return;
  if (mongoose.connection.readyState !== 1) return;

  try {
    const docs = await SystemSetting.find({
      key: { $in: [SETTING_KEY, PINNED_SETTING_KEY] },
    }).lean();

    for (const doc of docs) {
      if (doc.key === SETTING_KEY && isValidThemeMode(doc.value)) {
        themeCache.mode = doc.value;
        themeCache.updatedBy = String(doc.updatedBy || 'system');
        themeCache.updatedAt = doc.updatedAt
          ? new Date(doc.updatedAt).toISOString()
          : null;
      } else if (doc.key === PINNED_SETTING_KEY) {
        themeCache.pinnedByTheme = parseStoredPinnedMap(doc.value);
      }
    }
    themeCache.hydrated = true;
  } catch (err) {
    console.warn('⚠️ [THEME] Không thể nạp cấu hình seasonal_theme từ MongoDB, dùng RAM fallback:', err);
  }
};

const buildStatePayload = (now: Date): SeasonalThemeStatePayload => {
  const effectiveTheme = resolveEffectiveTheme(themeCache.mode, now);
  const activePins =
    effectiveTheme !== 'none'
      ? themeCache.pinnedByTheme[effectiveTheme as PinnableSeasonalTheme] || []
      : [];

  return {
    mode: themeCache.mode,
    effectiveTheme,
    updatedBy: themeCache.updatedBy,
    updatedAt: themeCache.updatedAt,
    pinnedMovies: activePins,
    pinnedMoviesByTheme: { ...themeCache.pinnedByTheme },
  };
};

export const getSeasonalThemeState = async (
  now: Date = new Date()
): Promise<SeasonalThemeStatePayload> => {
  await hydrateCacheIfNeeded();
  return buildStatePayload(now);
};

export const updateSeasonalThemeMode = async (
  nextMode: SeasonalThemeMode,
  adminUsername = 'admin',
  now: Date = new Date()
): Promise<SeasonalThemeStatePayload> => {
  await hydrateCacheIfNeeded();
  const safeActor = String(adminUsername || 'admin').trim() || 'admin';
  const isoNow = now.toISOString();

  if (mongoose.connection.readyState === 1) {
    const updatedDoc = await SystemSetting.findOneAndUpdate(
      { key: SETTING_KEY },
      { $set: { value: nextMode, updatedBy: safeActor } },
      { upsert: true, returnDocument: 'after' }
    ).lean();

    themeCache.mode = nextMode;
    themeCache.updatedBy = safeActor;
    themeCache.updatedAt = (updatedDoc as any)?.updatedAt
      ? new Date((updatedDoc as any).updatedAt).toISOString()
      : isoNow;
    themeCache.hydrated = true;
  } else {
    themeCache.mode = nextMode;
    themeCache.updatedBy = safeActor;
    themeCache.updatedAt = isoNow;
    themeCache.hydrated = true;
  }

  return buildStatePayload(now);
};

export const updateSeasonalPinnedMovies = async (
  theme: PinnableSeasonalTheme,
  rawMovies: unknown,
  adminUsername = 'admin',
  now: Date = new Date()
): Promise<SeasonalThemeStatePayload> => {
  await hydrateCacheIfNeeded();
  const safeActor = String(adminUsername || 'admin').trim() || 'admin';
  const sanitizedList = sanitizePinnedMoviesList(rawMovies);
  const nextMap: PinnedMoviesMap = {
    ...themeCache.pinnedByTheme,
    [theme]: sanitizedList,
  };

  if (mongoose.connection.readyState === 1) {
    await SystemSetting.findOneAndUpdate(
      { key: PINNED_SETTING_KEY },
      { $set: { value: JSON.stringify(nextMap), updatedBy: safeActor } },
      { upsert: true, returnDocument: 'after' }
    ).lean();
  }

  themeCache.pinnedByTheme = nextMap;
  themeCache.updatedBy = safeActor;
  themeCache.updatedAt = now.toISOString();
  themeCache.hydrated = true;

  return buildStatePayload(now);
};

export const resetSeasonalThemeCacheForTests = (): void => {
  themeCache.mode = 'auto';
  themeCache.updatedBy = 'system';
  themeCache.updatedAt = null;
  themeCache.pinnedByTheme = {};
  themeCache.hydrated = false;
};
