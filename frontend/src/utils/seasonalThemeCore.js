// Core pure logic cho Hệ thống Chủ đề Lễ hội Cả Năm (7 Dịp Lễ Vàng VN — REQ-THEME-001..008)
// Đồng bộ 100% thuật toán lịch Việt Nam (UTC+7) với backend/services/seasonalThemeService.ts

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
];

export const PINNABLE_THEMES = [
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
];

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

// Bảng tra ngày Rằm Trung Thu 15/08 Âm lịch (2025–2036)
export const MID_AUTUMN_DATES = {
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

export function isValidThemeMode(mode) {
  return typeof mode === 'string' && VALID_THEME_MODES.includes(mode);
}

export function isPinnableTheme(theme) {
  return typeof theme === 'string' && PINNABLE_THEMES.includes(theme);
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
  const currentDayUtc = Date.UTC(year, month - 1, day);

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
    const tetDayUtc = Date.UTC(ty, tm - 1, td);
    const diffDays = Math.round((currentDayUtc - tetDayUtc) / DAY_MS);
    if (diffDays >= -7 && diffDays <= 6) {
      return 'lunar-tet';
    }
  }

  // 4. Valentine Lễ Tình Nhân: 12/02 – 15/02
  if (month === 2 && day >= 12 && day <= 15) {
    return 'valentine';
  }

  // 5. Đại Lễ 30/04–01/05 (28/04 – 02/05) & Quốc Khánh 02/09 (31/08 – 03/09)
  if (
    (month === 4 && day >= 28) ||
    (month === 5 && day <= 2) ||
    (month === 8 && day >= 31) ||
    (month === 9 && day <= 3)
  ) {
    return 'vn-national';
  }

  // 6. Tết Trung Thu: [-3 ngày, +1 ngày] quanh Rằm 15/08 Âm lịch
  const midAutumnIso = MID_AUTUMN_DATES[year];
  if (midAutumnIso) {
    const [my, mm, md] = midAutumnIso.split('-').map(Number);
    const midAutumnUtc = Date.UTC(my, mm - 1, md);
    const diffDays = Math.round((currentDayUtc - midAutumnUtc) / DAY_MS);
    if (diffDays >= -3 && diffDays <= 1) {
      return 'mid-autumn';
    }
  }

  // 7. Halloween Lễ Hội Ma: 25/10 – 01/11
  if ((month === 10 && day >= 25) || (month === 11 && day === 1)) {
    return 'halloween';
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
    curatedRowTitle: 'Tuyển Tập Đêm Giáng Sinh Kinh Điển',
    curatedSubtitle:
      'Ở Nhà Một Mình (Home Alone), The Grinch, Klaus & những thước phim phép màu mùa đông ấm áp nhất',
    hairlineClass: 'from-sky-200/60 via-white to-sky-200/60',
    pillClass:
      'bg-gradient-to-r from-[#0F291E]/92 via-[#1A1418]/92 to-[#331016]/92 border-sky-100/45 text-sky-100 shadow-[0_8px_30px_rgba(186,230,253,0.2)]',
    showcaseClass:
      'bg-gradient-to-br from-[#0D231A] via-[#151821] to-[#261116] border-2 border-sky-100/85 shadow-[0_14px_40px_rgba(0,0,0,0.62),0_0_28px_rgba(224,242,254,0.22)]',
    showcaseBadgeClass:
      'bg-sky-400/15 border-sky-200/40 text-sky-100',
    accentHex: '#7DD3FC',
    apiSearchQueries: [
      'home alone',
      'the grinch',
      'klaus',
      'polar express',
      'love actually',
      'frozen',
      'giáng sinh',
      'noel',
    ],
    curatedCategorySlugs: ['gia-dinh', 'tinh-cam', 'hai-huoc', 'phieu-luu', 'vien-tuong'],
    curatedKeywords: [
      'ở nhà một mình',
      'home alone',
      'grinch',
      'klaus',
      'bắc cực',
      'polar express',
      'băng giá',
      'frozen',
      'giáng sinh',
      'christmas',
      'noel',
      'tuyết',
      'santa',
    ],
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
      'Tuyển tập phim truyền cảm hứng, nhạc kịch & hành trình bứt phá chào đón thời khắc Năm Mới',
    hairlineClass: 'from-[#F5D076]/75 via-[#FEF08A] to-[#E50914]/80',
    pillClass:
      'bg-gradient-to-r from-[#241B0E]/92 via-[#1C1612]/92 to-[#2B1116]/92 border-[#F5D076]/55 text-[#FEF08A] shadow-[0_8px_30px_rgba(245,208,118,0.26)]',
    showcaseClass:
      'bg-gradient-to-br from-[#21190D] via-[#161518] to-[#241116] border-[#F5D076]/30 shadow-[0_14px_40px_rgba(0,0,0,0.55)]',
    showcaseBadgeClass:
      'bg-amber-400/15 border-amber-300/35 text-amber-200',
    accentHex: '#F5D076',
    apiSearchQueries: [
      'new year',
      'la la land',
      'greatest showman',
      'soul',
      'forrest gump',
      'năm mới',
    ],
    curatedCategorySlugs: ['am-nhac', 'hai-huoc', 'hanh-dong', 'phieu-luu', 'gia-dinh'],
    curatedKeywords: ['năm mới', 'new year', 'la la land', 'showman', 'ước mơ', 'âm nhạc', 'lễ hội'],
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
      'Phim điện ảnh Việt trăm tỷ, hài Tết & gia đình đoàn viên để cả nhà quây quần đầu xuân',
    hairlineClass: 'from-[#FACC15]/85 via-[#E50914] to-[#FACC15]/85',
    pillClass:
      'bg-gradient-to-r from-[#3B0A0E]/95 via-[#280E10]/92 to-[#2E1E0A]/92 border-[#FACC15]/60 text-[#FEF08A] shadow-[0_8px_30px_rgba(229,9,20,0.35)]',
    showcaseClass:
      'bg-gradient-to-br from-[#2C0B0E] via-[#1A1212] to-[#261B0B] border-[#FACC15]/35 shadow-[0_14px_40px_rgba(0,0,0,0.55)]',
    showcaseBadgeClass:
      'bg-[#E50914]/25 border-[#FACC15]/45 text-[#FEF08A]',
    accentHex: '#FACC15',
    apiSearchQueries: [
      'nhà bà nữ',
      'bố già',
      'mai',
      'lật mặt',
      'gặp lại chị bầu',
      'cua lại vợ bầu',
      'tết',
    ],
    curatedCategorySlugs: ['gia-dinh', 'hai-huoc', 'tinh-cam', 'co-trang', 'chinh-kich'],
    curatedKeywords: ['tết', 'xuân', 'nhà bà nữ', 'bố già', 'lật mặt', 'chị bầu', 'gia đình', 'đoàn viên'],
    reactions: [
      { kind: 'heart', label: 'Thả tim' },
      { kind: 'envelope', label: 'Phong bao lộc xuân' },
      { kind: 'blossom', label: 'Hoa mai vàng' },
    ],
  },
  valentine: {
    id: 'valentine',
    label: 'Valentine Lễ Tình Nhân',
    shortLabel: 'Valentine 14/2',
    scheduleLabel: '12/02 – 15/02 hằng năm',
    badgeCode: 'VALENTINE CINEMA · DATE NIGHT',
    heroGreeting: 'Đêm Hẹn Hò Ngọt Ngào Cùng Người Thương',
    lobbyGreeting: 'Mùa Yêu Thương — mở phòng chiếu riêng tư hẹn hò cùng nửa kia ngay',
    curatedRowTitle: 'Tuyển Tập Phim Hẹn Hò Đêm Valentine',
    curatedSubtitle:
      'About Time, La La Land, Your Name & những bản tình ca điện ảnh lãng mạn nhất dành cho cặp đôi xem chung',
    hairlineClass: 'from-rose-400/80 via-[#E11D48] to-amber-200/80',
    pillClass:
      'bg-gradient-to-r from-[#2D0A18]/92 via-[#23101A]/92 to-[#330F1B]/92 border-rose-300/45 text-rose-200 shadow-[0_8px_30px_rgba(244,63,94,0.3)]',
    showcaseClass:
      'bg-gradient-to-br from-[#280B17] via-[#191218] to-[#241019] border-rose-400/30 shadow-[0_14px_40px_rgba(0,0,0,0.55)]',
    showcaseBadgeClass:
      'bg-rose-500/15 border-rose-300/35 text-rose-200',
    accentHex: '#FB7185',
    apiSearchQueries: [
      'about time',
      'la la land',
      'your name',
      'before sunrise',
      'the notebook',
      'titanic',
      'lãng mạn',
    ],
    curatedCategorySlugs: ['tinh-cam', 'am-nhac', 'tam-ly', 'gia-dinh'],
    curatedKeywords: ['about time', 'la la land', 'your name', 'titanic', 'notebook', 'yêu', 'tình nhân', 'hẹn hò'],
    reactions: [
      { kind: 'heart', label: 'Thả tim' },
      { kind: 'double-heart', label: 'Đôi tim hẹn hò' },
      { kind: 'rose', label: 'Hoa hồng nhung' },
    ],
  },
  'vn-national': {
    id: 'vn-national',
    label: 'Đại Lễ Việt Nam (30/4 & 2/9)',
    shortLabel: 'Đại Lễ VN',
    scheduleLabel: '28/04 – 02/05 & 31/08 – 03/09',
    badgeCode: 'VIETNAM CINEMA · KỲ NGHỈ ĐẠI LỄ',
    heroGreeting: 'Tự Hào Việt Nam · Kỳ Nghỉ Lễ Trọn Vẹn',
    lobbyGreeting: 'Kỳ nghỉ Đại Lễ — mở phòng xem chung tận hưởng phim hay cùng bạn bè khắp mọi miền',
    curatedRowTitle: 'Điện Ảnh Việt & Bom Tấn Kỳ Nghỉ Lễ',
    curatedSubtitle:
      'Tuyển tập tác phẩm điện ảnh Việt Nam đáng nhớ & bom tấn giải trí hấp dẫn cho kỳ nghỉ lễ dài ngày',
    hairlineClass: 'from-[#FACC15]/85 via-[#E50914] to-[#FACC15]/85',
    pillClass:
      'bg-gradient-to-r from-[#3A080C]/95 via-[#260D0F]/92 to-[#2E1E08]/92 border-[#FACC15]/60 text-[#FEF08A] shadow-[0_8px_30px_rgba(229,9,20,0.34)]',
    showcaseClass:
      'bg-gradient-to-br from-[#2B090C] via-[#181213] to-[#23190A] border-[#FACC15]/35 shadow-[0_14px_40px_rgba(0,0,0,0.55)]',
    showcaseBadgeClass:
      'bg-[#E50914]/25 border-[#FACC15]/45 text-[#FEF08A]',
    accentHex: '#FACC15',
    apiSearchQueries: [
      'mắt biếc',
      'đất rừng phương nam',
      'hai phượng',
      'tôi thấy hoa vàng',
      'lật mặt',
      'bố già',
      'việt nam',
    ],
    curatedCategorySlugs: ['hanh-dong', 'lich-su', 'chien-tranh', 'gia-dinh', 'chinh-kich'],
    curatedKeywords: ['mắt biếc', 'phương nam', 'hai phượng', 'hoa vàng', 'việt nam', 'lịch sử', 'anh hùng'],
    reactions: [
      { kind: 'heart', label: 'Thả tim' },
      { kind: 'gold-star', label: 'Sao vàng tự hào' },
      { kind: 'firework', label: 'Pháo hoa đại lễ' },
    ],
  },
  'mid-autumn': {
    id: 'mid-autumn',
    label: 'Tết Trung Thu · Đêm Trăng Rằm',
    shortLabel: 'Trung Thu',
    scheduleLabel: '12/08 – 16/08 Âm lịch hằng năm',
    badgeCode: 'MOONLIGHT CINEMA · TẾT TRUNG THU',
    heroGreeting: 'Đêm Trăng Rằm Đoàn Viên Ấm Áp',
    lobbyGreeting: 'Đêm Rằm Trung Thu — cùng mở phòng thưởng thức hoạt hình & phim gia đình dưới ánh trăng',
    curatedRowTitle: 'Đêm Trăng Cổ Tích & Gia Đình Đoàn Viên',
    curatedSubtitle:
      'Tuyệt tác hoạt hình Ghibli, thế giới phép thuật kỳ ảo & phim gia đình ấm áp cho mùa Trăng Rằm',
    hairlineClass: 'from-amber-400/85 via-yellow-300 to-orange-500/80',
    pillClass:
      'bg-gradient-to-r from-[#261808]/92 via-[#181824]/92 to-[#2B170A]/92 border-amber-300/50 text-amber-200 shadow-[0_8px_30px_rgba(245,158,11,0.26)]',
    showcaseClass:
      'bg-gradient-to-br from-[#221609] via-[#141722] to-[#25150B] border-amber-400/30 shadow-[0_14px_40px_rgba(0,0,0,0.55)]',
    showcaseBadgeClass:
      'bg-amber-500/15 border-amber-300/40 text-amber-200',
    accentHex: '#FBBF24',
    apiSearchQueries: [
      'spirited away',
      'totoro',
      'doraemon',
      'ponyo',
      'howl',
      'tây du ký',
      'cổ tích',
    ],
    curatedCategorySlugs: ['gia-dinh', 'phieu-luu', 'co-trang', 'than-thoai', 'vien-tuong'],
    curatedKeywords: ['vùng đất linh hồn', 'spirited away', 'totoro', 'doraemon', 'ponyo', 'trăng', 'cổ tích'],
    reactions: [
      { kind: 'heart', label: 'Thả tim' },
      { kind: 'moon-lantern', label: 'Đèn ông sao' },
      { kind: 'star', label: 'Ánh sao đêm rằm' },
    ],
  },
  halloween: {
    id: 'halloween',
    label: 'Halloween · Đêm Kinh Dị',
    shortLabel: 'Halloween',
    scheduleLabel: '25/10 – 01/11 hằng năm',
    badgeCode: 'HALLOWEEN HORROR NIGHT · SOOK',
    heroGreeting: 'Đêm Halloween Rùng Rợn · Đừng Xem Một Mình',
    lobbyGreeting: 'Đêm Halloween — đừng xem phim ma một mình, mở phòng rủ hội bạn cùng hét ngay!',
    curatedRowTitle: 'Tuyển Tập Kinh Dị Đêm Halloween',
    curatedSubtitle:
      'The Conjuring, Insidious, Quỷ Cẩu & những siêu phẩm kinh dị rợn tóc gáy chuẩn bài cho phòng xem chung ban đêm',
    hairlineClass: 'from-orange-500/85 via-purple-500/85 to-amber-400/85',
    pillClass:
      'bg-gradient-to-r from-[#271207]/94 via-[#1D0F26]/92 to-[#261108]/94 border-orange-400/50 text-orange-200 shadow-[0_8px_30px_rgba(249,115,22,0.28)]',
    showcaseClass:
      'bg-gradient-to-br from-[#231108] via-[#171020] to-[#1E100A] border-orange-400/30 shadow-[0_14px_40px_rgba(0,0,0,0.6)]',
    showcaseBadgeClass:
      'bg-orange-500/15 border-orange-400/40 text-orange-200',
    accentHex: '#FB923C',
    apiSearchQueries: [
      'the conjuring',
      'insidious',
      'annabelle',
      'quỷ cẩu',
      'kẻ ăn hồn',
      'tết ở làng địa ngục',
      'halloween',
    ],
    curatedCategorySlugs: ['kinh-di', 'bi-an', 'tam-ly', 'hinh-su'],
    curatedKeywords: ['ám ảnh kinh hoàng', 'conjuring', 'insidious', 'annabelle', 'quỷ', 'ma', 'halloween', 'kinh dị'],
    reactions: [
      { kind: 'heart', label: 'Thả tim' },
      { kind: 'pumpkin', label: 'Bí ngô hổ phách' },
      { kind: 'bat', label: 'Dơi bóng đêm' },
    ],
  },
};

// Đan xen thông minh (Round-Robin Interleaving) các nhóm kết quả truy vấn kinh điển
// để mỗi thương hiệu (Home Alone, The Grinch, Klaus, Frozen...) đều có đại diện ở top đầu thay vì 1 phim chiếm 5 chỗ liên tiếp
export function interleaveMovieBuckets(buckets) {
  if (!Array.isArray(buckets) || buckets.length === 0) return [];
  const maxLen = Math.max(...buckets.map((b) => (Array.isArray(b) ? b.length : 0)));
  const result = [];
  const seen = new Set();

  for (let idx = 0; idx < maxLen; idx += 1) {
    for (const bucket of buckets) {
      const item = Array.isArray(bucket) ? bucket[idx] : null;
      if (item?.slug && !seen.has(item.slug)) {
        seen.add(item.slug);
        result.push(item);
      }
    }
  }
  return result;
}

// Chọn lọc danh sách phim lễ hội 2 tầng:
// 1. Phim do Admin ghim thủ công (isPinned: true) luôn đứng vị trí số 1 theo đúng thứ tự Admin sắp xếp
// 2. Phim từ Ngân hàng Kinh Điển Theo Mùa (isDedicatedSeasonal: true, đã interleave)
// 3. Phim khớp từ khóa / thể loại từ Trang Chủ bù vào nếu chưa đủ maxItems
export function buildSeasonalCuratedMovies(homeRows, effectiveTheme, maxItems = 18) {
  const meta = SEASONAL_THEME_META[effectiveTheme];
  if (!meta || effectiveTheme === 'none' || !Array.isArray(homeRows) || homeRows.length === 0) {
    return [];
  }

  const seenSlugs = new Set();
  const pinnedList = [];
  const dedicatedList = [];
  const scoredFallback = [];

  for (const row of homeRows) {
    const items = Array.isArray(row?.items) ? row.items : [];
    const isAdminPinned = Boolean(row?.isAdminPinned);
    const isDedicatedSeasonal = Boolean(row?.isDedicatedSeasonal);

    for (const movie of items) {
      if (!movie?.slug || seenSlugs.has(movie.slug)) continue;
      seenSlugs.add(movie.slug);

      if (isAdminPinned) {
        pinnedList.push(movie);
        continue;
      }

      if (isDedicatedSeasonal) {
        dedicatedList.push(movie);
        continue;
      }

      let score = 0;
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

      scoredFallback.push({ movie, score });
    }
  }

  scoredFallback.sort((a, b) => b.score - a.score);
  return [
    ...pinnedList,
    ...dedicatedList,
    ...scoredFallback.map((entry) => entry.movie),
  ].slice(0, maxItems);
}
