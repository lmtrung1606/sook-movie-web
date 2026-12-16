import mongoose from 'mongoose';
import SystemSetting from '../models/SystemSetting';

export const VALID_THEME_MODES = ['auto', 'none', 'christmas', 'new-year', 'lunar-tet'] as const;
export type SeasonalThemeMode = (typeof VALID_THEME_MODES)[number];
export type EffectiveSeasonalTheme = Exclude<SeasonalThemeMode, 'auto'>;

export const VALID_REACTION_KINDS = [
  'heart',
  'crystal',
  'star',
  'firework',
  'envelope',
  'blossom',
] as const;
export type ReactionKind = (typeof VALID_REACTION_KINDS)[number];

const SETTING_KEY = 'seasonal_theme';
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

// Bảng tra ngày Mùng 1 Tết Nguyên Đán (theo Dương lịch Việt Nam UTC+7, giai đoạn 2025–2036)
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

export interface SeasonalThemeStatePayload {
  mode: SeasonalThemeMode;
  effectiveTheme: EffectiveSeasonalTheme;
  updatedBy: string;
  updatedAt: string | null;
}

interface InternalThemeCache {
  mode: SeasonalThemeMode;
  updatedBy: string;
  updatedAt: string | null;
  hydrated: boolean;
}

const themeCache: InternalThemeCache = {
  mode: 'auto',
  updatedBy: 'system',
  updatedAt: null,
  hydrated: false,
};

export const isValidThemeMode = (value: unknown): value is SeasonalThemeMode =>
  typeof value === 'string' && (VALID_THEME_MODES as readonly string[]).includes(value);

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

  // 1. Giáng Sinh: 15/12 -> 26/12 (bao gồm cả hai ngày biên)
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
    const currentDayUtc = Date.UTC(year, month - 1, day);
    const tetDayUtc = Date.UTC(ty, tm - 1, td);
    const diffDays = Math.round((currentDayUtc - tetDayUtc) / DAY_MS);
    if (diffDays >= -7 && diffDays <= 6) {
      return 'lunar-tet';
    }
  }

  return 'none';
};

const hydrateCacheIfNeeded = async (): Promise<void> => {
  if (themeCache.hydrated) return;
  if (mongoose.connection.readyState !== 1) return;

  try {
    const doc = await SystemSetting.findOne({ key: SETTING_KEY }).lean();
    if (doc && isValidThemeMode((doc as any).value)) {
      themeCache.mode = (doc as any).value;
      themeCache.updatedBy = String((doc as any).updatedBy || 'system');
      themeCache.updatedAt = (doc as any).updatedAt
        ? new Date((doc as any).updatedAt).toISOString()
        : null;
    }
    themeCache.hydrated = true;
  } catch (err) {
    console.warn('⚠️ [THEME] Không thể nạp cấu hình seasonal_theme từ MongoDB, dùng RAM fallback:', err);
  }
};

export const getSeasonalThemeState = async (
  now: Date = new Date()
): Promise<SeasonalThemeStatePayload> => {
  await hydrateCacheIfNeeded();
  return {
    mode: themeCache.mode,
    effectiveTheme: resolveEffectiveTheme(themeCache.mode, now),
    updatedBy: themeCache.updatedBy,
    updatedAt: themeCache.updatedAt,
  };
};

export const updateSeasonalThemeMode = async (
  nextMode: SeasonalThemeMode,
  adminUsername = 'admin',
  now: Date = new Date()
): Promise<SeasonalThemeStatePayload> => {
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

  return {
    mode: themeCache.mode,
    effectiveTheme: resolveEffectiveTheme(themeCache.mode, now),
    updatedBy: themeCache.updatedBy,
    updatedAt: themeCache.updatedAt,
  };
};

export const resetSeasonalThemeCacheForTests = (): void => {
  themeCache.mode = 'auto';
  themeCache.updatedBy = 'system';
  themeCache.updatedAt = null;
  themeCache.hydrated = false;
};
