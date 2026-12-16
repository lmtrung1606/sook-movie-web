// Core pure logic cho Hệ thống Chủ đề Lễ hội Theo mùa (REQ-THEME-001..005)
// Đồng bộ 100% thuật toán lịch Việt Nam (UTC+7) với backend/services/seasonalThemeService.ts

export const VALID_THEME_MODES = ['auto', 'none', 'christmas', 'new-year', 'lunar-tet'];
export const VALID_REACTION_KINDS = ['heart', 'crystal', 'star', 'firework', 'envelope', 'blossom'];

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const LUNAR_NEW_YEAR_DATES = {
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

export function isValidThemeMode(mode) {
  return typeof mode === 'string' && VALID_THEME_MODES.includes(mode);
}

export function normalizeReactionKind(payload) {
  const raw =
    typeof payload === 'string'
      ? payload
      : payload && typeof payload === 'object'
        ? payload.kind
        : undefined;
  return typeof raw === 'string' && VALID_REACTION_KINDS.includes(raw) ? raw : 'heart';
}

export function resolveEffectiveSeasonalTheme(mode, now = new Date()) {
  if (!isValidThemeMode(mode)) return 'none';
  if (mode !== 'auto') return mode;

  const dateObj = now instanceof Date ? now : new Date(now);
  const vnTime = new Date(dateObj.getTime() + VN_OFFSET_MS);
  const year = vnTime.getUTCFullYear();
  const month = vnTime.getUTCMonth() + 1;
  const day = vnTime.getUTCDate();

  // 1. Giáng Sinh: 15/12 – 26/12
  if (month === 12 && day >= 15 && day <= 26) {
    return 'christmas';
  }

  // 2. Giao Thừa & Năm Mới: 28/12 – 03/01
  if ((month === 12 && day >= 28) || (month === 1 && day <= 3)) {
    return 'new-year';
  }

  // 3. Tết Nguyên Đán: [-7 ngày, +6 ngày] quanh Mùng 1 Tết Âm lịch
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
}

// REQ-THEME-003: Tuyệt đối tắt Canvas 2D ở trang xem phim (/watch, /room) và trang quản trị (/admin)
export function shouldRenderSeasonalCanvas(pathname, effectiveTheme) {
  if (!effectiveTheme || effectiveTheme === 'none') return false;
  const cleanPath = String(pathname || '/').toLowerCase();
  if (
    cleanPath.startsWith('/watch') ||
    cleanPath.startsWith('/room') ||
    cleanPath.startsWith('/admin')
  ) {
    return false;
  }
  return true;
}

// Tính đếm ngược tới 00:00:00 Tết Dương lịch kế tiếp theo giờ Việt Nam (UTC+7)
export function computeNewYearCountdown(now = new Date()) {
  const dateObj = now instanceof Date ? now : new Date(now);
  const vnTime = new Date(dateObj.getTime() + VN_OFFSET_MS);
  const year = vnTime.getUTCFullYear();
  const month = vnTime.getUTCMonth() + 1;
  const day = vnTime.getUTCDate();

  if (month === 1 && day <= 3) {
    return {
      isNewYearArrived: true,
      targetYear: year,
      totalSeconds: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    };
  }

  const targetYear = year + 1;
  const targetUtcMs = Date.UTC(targetYear, 0, 1, 0, 0, 0) - VN_OFFSET_MS;
  const diffMs = Math.max(0, targetUtcMs - dateObj.getTime());
  const totalSeconds = Math.floor(diffMs / 1000);

  return {
    isNewYearArrived: totalSeconds === 0,
    targetYear,
    totalSeconds,
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}

export const SEASONAL_THEME_META = {
  none: {
    id: 'none',
    label: 'Mặc định (Tắt hiệu ứng)',
    shortLabel: 'Mặc định',
    scheduleLabel: 'Giao diện Sook Cinema tiêu chuẩn',
    badgeCode: '',
    heroGreeting: '',
    lobbyGreeting: '',
    curatedRowTitle: '',
    curatedSubtitle: '',
    hairlineClass: '',
    pillClass: '',
    showcaseClass: '',
    showcaseBadgeClass: '',
    accentHex: '#E50914',
    apiSearchQueries: [],
    curatedCategorySlugs: [],
    curatedKeywords: [],
    reactions: [{ kind: 'heart', label: 'Thả tim' }],
  },
  christmas: {
    id: 'christmas',
    label: 'Giáng Sinh An Lành',
    shortLabel: 'Giáng Sinh',
    scheduleLabel: '15/12 – 26/12 hằng năm',
    badgeCode: 'MERRY CHRISTMAS · SOOK CINEMA',
    heroGreeting: 'Giáng Sinh Ấm Áp Bên Người Thương',
    lobbyGreeting: 'Đêm Giáng Sinh ấm áp — rủ bạn bè mở phòng xem chung ngay',
    curatedRowTitle: 'Tuyển Tập Đêm Giáng Sinh Ấm Áp',
    curatedSubtitle:
      'Những thước phim Giáng Sinh, phép màu mùa đông & gia đình sum họp tuyển chọn riêng cho mùa Noel',
    hairlineClass: 'from-emerald-400/80 via-[#E50914] to-amber-300/85',
    pillClass:
      'bg-gradient-to-r from-[#0F291E]/92 via-[#1A1418]/92 to-[#331016]/92 border-amber-200/45 text-amber-200 shadow-[0_8px_30px_rgba(229,9,20,0.32)]',
    showcaseClass:
      'bg-gradient-to-br from-[#0D231A] via-[#151821] to-[#261116] border-emerald-400/25 shadow-[0_14px_40px_rgba(0,0,0,0.55)]',
    showcaseBadgeClass:
      'bg-emerald-500/15 border-emerald-400/35 text-emerald-200',
    accentHex: '#7DD3FC',
    apiSearchQueries: ['giáng sinh', 'noel'],
    curatedCategorySlugs: ['gia-dinh', 'tinh-cam', 'hai-huoc', 'phieu-luu', 'vien-tuong'],
    curatedKeywords: ['giáng sinh', 'christmas', 'noel', 'tuyết', 'winter', 'snow', 'santa', 'ở nhà một mình'],
    reactions: [
      { kind: 'heart', label: 'Thả tim' },
      { kind: 'crystal', label: 'Tinh thể tuyết' },
      { kind: 'star', label: 'Sao Giáng Sinh' },
    ],
  },
  'new-year': {
    id: 'new-year',
    label: 'Giao Thừa & Năm Mới',
    shortLabel: 'Giao Thừa',
    scheduleLabel: '28/12 – 03/01 hằng năm',
    badgeCode: 'NEW YEAR PREMIERE',
    heroGreeting: 'Chào Đón Năm Mới Rực Rỡ',
    lobbyGreeting: 'Đêm Giao Thừa rực rỡ — cùng đếm ngược và thưởng thức phim hay',
    curatedRowTitle: 'Đêm Giao Thừa & Khởi Đầu Rực Rỡ',
    curatedSubtitle:
      'Tuyển tập phim cảm hứng, âm nhạc và hành trình bứt phá chào đón thời khắc chuyển giao Năm Mới',
    hairlineClass: 'from-[#F5D076]/75 via-[#FEF08A] to-[#E50914]/80',
    pillClass:
      'bg-gradient-to-r from-[#241B0E]/92 via-[#1C1612]/92 to-[#2B1116]/92 border-[#F5D076]/55 text-[#FEF08A] shadow-[0_8px_30px_rgba(245,208,118,0.26)]',
    showcaseClass:
      'bg-gradient-to-br from-[#21190D] via-[#161518] to-[#241116] border-[#F5D076]/30 shadow-[0_14px_40px_rgba(0,0,0,0.55)]',
    showcaseBadgeClass:
      'bg-amber-400/15 border-amber-300/35 text-amber-200',
    accentHex: '#F5D076',
    apiSearchQueries: ['năm mới', 'lễ hội'],
    curatedCategorySlugs: ['am-nhac', 'hai-huoc', 'hanh-dong', 'phieu-luu', 'gia-dinh'],
    curatedKeywords: ['năm mới', 'new year', 'party', 'ước mơ', 'hành trình', 'âm nhạc', 'lễ hội'],
    reactions: [
      { kind: 'heart', label: 'Thả tim' },
      { kind: 'firework', label: 'Pháo sáng vàng' },
      { kind: 'star', label: 'Sao Bắc Đẩu' },
    ],
  },
  'lunar-tet': {
    id: 'lunar-tet',
    label: 'Tết Nguyên Đán',
    shortLabel: 'Tết Nguyên Đán',
    scheduleLabel: '23 Tháng Chạp – Mùng 7 Tết Âm lịch',
    badgeCode: 'XUÂN SUM VẦY · TẾT CỔ TRUYỀN',
    heroGreeting: 'An Khang Thịnh Vượng · Vạn Sự Như Ý',
    lobbyGreeting: 'Xuân Sum Vầy — mở phòng xem chung đón lộc đầu năm cùng người thân',
    curatedRowTitle: 'Phim Hay Ngày Tết · Xuân Sum Vầy',
    curatedSubtitle:
      'Phim hài Tết, gia đình đoàn viên & sắc xuân rộn ràng để cả nhà quây quần thưởng thức đầu năm',
    hairlineClass: 'from-[#FACC15]/85 via-[#E50914] to-[#FACC15]/85',
    pillClass:
      'bg-gradient-to-r from-[#3B0A0E]/95 via-[#280E10]/92 to-[#2E1E0A]/92 border-[#FACC15]/60 text-[#FEF08A] shadow-[0_8px_30px_rgba(229,9,20,0.35)]',
    showcaseClass:
      'bg-gradient-to-br from-[#2C0B0E] via-[#1A1212] to-[#261B0B] border-[#FACC15]/35 shadow-[0_14px_40px_rgba(0,0,0,0.55)]',
    showcaseBadgeClass:
      'bg-[#E50914]/25 border-[#FACC15]/45 text-[#FEF08A]',
    accentHex: '#FACC15',
    apiSearchQueries: ['tết', 'mùa xuân'],
    curatedCategorySlugs: ['gia-dinh', 'hai-huoc', 'tinh-cam', 'co-trang', 'chinh-kich'],
    curatedKeywords: ['tết', 'xuân', 'gia đình', 'đoàn viên', 'hài', 'lộc', 'phúc'],
    reactions: [
      { kind: 'heart', label: 'Thả tim' },
      { kind: 'envelope', label: 'Phong bao lộc xuân' },
      { kind: 'blossom', label: 'Hoa mai vàng' },
    ],
  },
};

// Chọn lọc danh sách phim lễ hội (ưu tiên phim khớp từ khóa API chuyên biệt trước, sau đó đến thể loại gia đình/lễ hội)
export function buildSeasonalCuratedMovies(homeRows, effectiveTheme, maxItems = 14) {
  const meta = SEASONAL_THEME_META[effectiveTheme];
  if (!meta || effectiveTheme === 'none' || !Array.isArray(homeRows) || homeRows.length === 0) {
    return [];
  }

  const seenSlugs = new Set();
  const scoredMovies = [];

  for (const row of homeRows) {
    const isDedicatedSeasonalSource = Boolean(row?.isDedicatedSeasonal);
    const items = Array.isArray(row?.items) ? row.items : [];
    for (const movie of items) {
      if (!movie?.slug || seenSlugs.has(movie.slug)) continue;
      seenSlugs.add(movie.slug);

      let score = isDedicatedSeasonalSource ? 12 : 0;
      const haystack = `${movie.name || ''} ${movie.origin_name || ''}`.toLowerCase();
      for (const kw of meta.curatedKeywords) {
        if (haystack.includes(kw)) {
          score += 6;
        }
      }

      const categories = Array.isArray(movie.category) ? movie.category : [];
      for (const cat of categories) {
        if (cat?.slug && meta.curatedCategorySlugs.includes(cat.slug)) {
          score += 2;
        }
      }

      scoredMovies.push({ movie, score });
    }
  }

  scoredMovies.sort((a, b) => b.score - a.score);
  return scoredMovies.slice(0, maxItems).map((entry) => entry.movie);
}
