import { useSeasonalTheme } from '../../context/SeasonalThemeContext';

const CHRISTMAS_BULBS = [
  { cx: 60, cy: 11, color: '#FDE68A', halo: 'url(#xmas-amber)', group: 'a' },
  { cx: 150, cy: 15, color: '#FF4D5A', halo: 'url(#xmas-ruby)', group: 'b' },
  { cx: 240, cy: 10, color: '#34D399', halo: 'url(#xmas-emerald)', group: 'a' },
  { cx: 340, cy: 11, color: '#BAE6FD', halo: 'url(#xmas-ice)', group: 'b' },
  { cx: 430, cy: 15, color: '#FDE68A', halo: 'url(#xmas-amber)', group: 'a' },
  { cx: 520, cy: 10, color: '#FF4D5A', halo: 'url(#xmas-ruby)', group: 'b' },
  { cx: 620, cy: 11, color: '#34D399', halo: 'url(#xmas-emerald)', group: 'a' },
  { cx: 720, cy: 15, color: '#FDE68A', halo: 'url(#xmas-amber)', group: 'b' },
  { cx: 810, cy: 10, color: '#BAE6FD', halo: 'url(#xmas-ice)', group: 'a' },
  { cx: 900, cy: 11, color: '#FF4D5A', halo: 'url(#xmas-ruby)', group: 'b' },
  { cx: 990, cy: 15, color: '#FDE68A', halo: 'url(#xmas-amber)', group: 'a' },
  { cx: 1080, cy: 10, color: '#34D399', halo: 'url(#xmas-emerald)', group: 'b' },
  { cx: 1180, cy: 11, color: '#FDE68A', halo: 'url(#xmas-amber)', group: 'a' },
  { cx: 1270, cy: 15, color: '#FF4D5A', halo: 'url(#xmas-ruby)', group: 'b' },
  { cx: 1360, cy: 10, color: '#BAE6FD', halo: 'url(#xmas-ice)', group: 'a' },
];

const NEW_YEAR_PENDANTS = [
  { cx: 90, cy: 13, big: true, group: 'a' },
  { cx: 210, cy: 10, big: false, group: 'b' },
  { cx: 330, cy: 14, big: true, group: 'b' },
  { cx: 450, cy: 9, big: false, group: 'a' },
  { cx: 570, cy: 13, big: true, group: 'a' },
  { cx: 690, cy: 10, big: false, group: 'b' },
  { cx: 810, cy: 14, big: true, group: 'b' },
  { cx: 930, cy: 9, big: false, group: 'a' },
  { cx: 1050, cy: 13, big: true, group: 'a' },
  { cx: 1170, cy: 10, big: false, group: 'b' },
  { cx: 1290, cy: 14, big: true, group: 'b' },
];

const HALLOWEEN_BULBS = [
  { cx: 80, cy: 12, orange: true, group: 'a' },
  { cx: 190, cy: 15, orange: false, group: 'b' },
  { cx: 310, cy: 11, orange: true, group: 'a' },
  { cx: 430, cy: 15, orange: false, group: 'b' },
  { cx: 550, cy: 11, orange: true, group: 'a' },
  { cx: 670, cy: 15, orange: false, group: 'b' },
  { cx: 790, cy: 11, orange: true, group: 'a' },
  { cx: 910, cy: 15, orange: false, group: 'b' },
  { cx: 1030, cy: 11, orange: true, group: 'a' },
  { cx: 1150, cy: 15, orange: false, group: 'b' },
  { cx: 1270, cy: 11, orange: true, group: 'a' },
  { cx: 1370, cy: 14, orange: false, group: 'b' },
];

// Dải trang trí Vector SVG dưới mép thanh điều hướng cho cả 7 Mùa Lễ Hội (preserveAspectRatio="xMidYMin slice")
export default function SeasonalHeaderGarland({ hidden = false }) {
  const { effectiveTheme } = useSeasonalTheme();

  if (hidden || !effectiveTheme || effectiveTheme === 'none') return null;

  if (effectiveTheme === 'christmas') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-0 right-0 top-full h-6 sm:h-7 overflow-hidden select-none"
      >
        <svg
          viewBox="0 0 1440 28"
          preserveAspectRatio="xMidYMin slice"
          className="w-full h-full"
          fill="none"
        >
          <defs>
            <radialGradient id="xmas-amber" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.9" />
              <stop offset="45%" stopColor="#F59E0B" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="xmas-ruby" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FDA4AF" stopOpacity="0.9" />
              <stop offset="45%" stopColor="#E50914" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#E50914" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="xmas-emerald" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#A7F3D0" stopOpacity="0.9" />
              <stop offset="45%" stopColor="#10B981" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="xmas-ice" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.9" />
              <stop offset="45%" stopColor="#38BDF8" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
            </radialGradient>
          </defs>

          <line x1="0" y1="0.8" x2="1440" y2="0.8" stroke="#14532D" strokeWidth="1.6" opacity="0.7" />
          <path
            d="M0 2 Q140 18 280 2 Q420 18 560 2 Q700 18 840 2 Q980 18 1120 2 Q1280 18 1440 2"
            stroke="#334155"
            strokeWidth="1.35"
            fill="none"
          />

          {[280, 560, 840, 1120].map((nx) => (
            <g key={nx} transform={`translate(${nx}, 2.5)`}>
              <path d="M-7 1 C-4 -2 -1 0 0 2 C1 0 4 -2 7 1 C4 4 1 3 0 2 C-1 3 -4 4 -7 1Z" fill="#15803D" />
              <circle cx="0" cy="2.2" r="1.9" fill="#E50914" />
            </g>
          ))}

          {CHRISTMAS_BULBS.map((b) => (
            <g key={b.cx} className={b.group === 'a' ? 'seasonal-twinkle-a' : 'seasonal-twinkle-b'}>
              <circle cx={b.cx} cy={b.cy + 2} r="10.5" fill={b.halo} />
              <rect x={b.cx - 1.4} y={b.cy - 2.6} width="2.8" height="2.4" rx="0.6" fill="#94A3B8" />
              <ellipse cx={b.cx} cy={b.cy + 2.2} rx="2.7" ry="3.8" fill={b.color} />
              <circle cx={b.cx - 0.7} cy={b.cy + 1.2} r="0.9" fill="#FFFFFF" opacity="0.82" />
            </g>
          ))}
        </svg>
      </div>
    );
  }

  if (effectiveTheme === 'new-year') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-0 right-0 top-full h-6 sm:h-7 overflow-hidden select-none"
      >
        <svg viewBox="0 0 1440 28" preserveAspectRatio="xMidYMin slice" className="w-full h-full" fill="none">
          <defs>
            <radialGradient id="ny-gold-halo" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FEF9C3" stopOpacity="0.9" />
              <stop offset="50%" stopColor="#F5D076" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#F5D076" stopOpacity="0" />
            </radialGradient>
          </defs>
          <path
            d="M0 1 Q120 15 240 1 Q360 15 480 1 Q600 15 720 1 Q840 15 960 1 Q1080 15 1200 1 Q1320 15 1440 1"
            stroke="#F5D076"
            strokeOpacity="0.42"
            strokeWidth="1.15"
            fill="none"
          />
          {NEW_YEAR_PENDANTS.map((s) => (
            <g key={s.cx} className={s.group === 'a' ? 'seasonal-twinkle-a' : 'seasonal-twinkle-b'}>
              <line x1={s.cx} y1="1" x2={s.cx} y2={s.cy - 3} stroke="#F5D076" strokeOpacity="0.45" strokeWidth="0.9" />
              <circle cx={s.cx} cy={s.cy} r={s.big ? 10 : 7} fill="url(#ny-gold-halo)" />
              {s.big ? (
                <path
                  d={`M${s.cx} ${s.cy - 5.2} L${s.cx + 1.3} ${s.cy - 1.3} L${s.cx + 5.2} ${s.cy} L${s.cx + 1.3} ${s.cy + 1.3} L${s.cx} ${s.cy + 5.2} L${s.cx - 1.3} ${s.cy + 1.3} L${s.cx - 5.2} ${s.cy} L${s.cx - 1.3} ${s.cy - 1.3} Z`}
                  fill="#FEF08A"
                />
              ) : (
                <circle cx={s.cx} cy={s.cy} r="2.1" fill="#FDE68A" />
              )}
            </g>
          ))}
        </svg>
      </div>
    );
  }

  if (effectiveTheme === 'valentine') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-0 right-0 top-full h-6 sm:h-7 overflow-hidden select-none"
      >
        <svg viewBox="0 0 1440 28" preserveAspectRatio="xMidYMin slice" className="w-full h-full" fill="none">
          <defs>
            <radialGradient id="val-rose-halo" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFE4E6" stopOpacity="0.88" />
              <stop offset="50%" stopColor="#FB7185" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#E11D48" stopOpacity="0" />
            </radialGradient>
          </defs>
          <path
            d="M0 1.5 Q120 15 240 1.5 Q360 15 480 1.5 Q600 15 720 1.5 Q840 15 960 1.5 Q1080 15 1200 1.5 Q1320 15 1440 1.5"
            stroke="#FDA4AF"
            strokeOpacity="0.4"
            strokeWidth="1.15"
            fill="none"
          />
          {NEW_YEAR_PENDANTS.map((s) => (
            <g key={s.cx} className={s.group === 'a' ? 'seasonal-twinkle-a' : 'seasonal-twinkle-b'}>
              <circle cx={s.cx} cy={s.cy} r={s.big ? 10 : 7} fill="url(#val-rose-halo)" />
              {s.big ? (
                <path
                  transform={`translate(${s.cx - 5}, ${s.cy - 4.5}) scale(0.42)`}
                  d="M12 20.6C6.2 16 3 12.9 3 8.8C3 5.7 5.4 3.4 8.4 3.4C10.1 3.4 11.7 4.2 12 5.4C12.3 4.2 13.9 3.4 15.6 3.4C18.6 3.4 21 5.7 21 8.8C21 12.9 17.8 16 12 20.6Z"
                  fill="#FB7185"
                />
              ) : (
                <circle cx={s.cx} cy={s.cy} r="2" fill="#FFE4E6" />
              )}
            </g>
          ))}
        </svg>
      </div>
    );
  }

  if (effectiveTheme === 'vn-national') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-0 right-0 top-full h-6 sm:h-7 overflow-hidden select-none"
      >
        <svg viewBox="0 0 1440 28" preserveAspectRatio="xMidYMin slice" className="w-full h-full" fill="none">
          <defs>
            <radialGradient id="vn-star-halo" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FEF9C3" stopOpacity="0.92" />
              <stop offset="50%" stopColor="#FACC15" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#E50914" stopOpacity="0" />
            </radialGradient>
          </defs>
          <line x1="0" y1="1" x2="1440" y2="1" stroke="#E50914" strokeWidth="1.8" opacity="0.8" />
          <path
            d="M0 2 Q180 15 360 2 Q540 15 720 2 Q900 15 1080 2 Q1260 15 1440 2"
            stroke="#FACC15"
            strokeOpacity="0.45"
            strokeWidth="1.15"
            fill="none"
          />
          {[180, 360, 540, 720, 900, 1080, 1260].map((cx, i) => (
            <g key={cx} className={i % 2 === 0 ? 'seasonal-twinkle-a' : 'seasonal-twinkle-b'}>
              <circle cx={cx} cy={12} r="10.5" fill="url(#vn-star-halo)" />
              <path
                transform={`translate(${cx - 5.2}, 6.8) scale(0.44)`}
                d="M12 2.2L14.9 8.6L21.9 9.4L16.7 14.1L18.1 21L12 17.5L5.9 21L7.3 14.1L2.1 9.4L9.1 8.6L12 2.2Z"
                fill="#FACC15"
              />
            </g>
          ))}
        </svg>
      </div>
    );
  }

  if (effectiveTheme === 'halloween') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-0 right-0 top-full h-6 sm:h-7 overflow-hidden select-none"
      >
        <svg viewBox="0 0 1440 28" preserveAspectRatio="xMidYMin slice" className="w-full h-full" fill="none">
          <defs>
            <radialGradient id="hal-orange" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FED7AA" stopOpacity="0.9" />
              <stop offset="48%" stopColor="#F97316" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#EA580C" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="hal-violet" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#E9D5FF" stopOpacity="0.88" />
              <stop offset="48%" stopColor="#A855F7" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#7E22CE" stopOpacity="0" />
            </radialGradient>
          </defs>
          <path
            d="M0 2 Q160 18 320 2 Q480 18 640 2 Q800 18 960 2 Q1120 18 1280 2 Q1360 10 1440 2"
            stroke="#3F3F46"
            strokeWidth="1.3"
            fill="none"
          />
          {[320, 640, 960, 1280].map((bx) => (
            <path
              key={bx}
              transform={`translate(${bx - 8}, 1) scale(0.58)`}
              d="M14 6.5L11.8 3.6L10.8 6.8C7.2 4.2 3.2 4.6 1.4 7.8C4.4 7.8 6.4 9.4 7.2 12.2C9.2 10.8 11.4 11.4 14 14.4C16.6 11.4 18.8 10.8 20.8 12.2C21.6 9.4 23.6 7.8 26.6 7.8C24.8 4.6 20.8 4.2 17.2 6.8L16.2 3.6L14 6.5Z"
              fill="#27272A"
              stroke="#FB923C"
              strokeWidth="1.1"
            />
          ))}
          {HALLOWEEN_BULBS.map((b) => (
            <g key={b.cx} className={b.group === 'a' ? 'seasonal-twinkle-a' : 'seasonal-twinkle-b'}>
              <circle cx={b.cx} cy={b.cy + 2} r="10.5" fill={b.orange ? 'url(#hal-orange)' : 'url(#hal-violet)'} />
              <ellipse cx={b.cx} cy={b.cy + 2} rx="2.7" ry="3.7" fill={b.orange ? '#FB923C' : '#C084FC'} />
            </g>
          ))}
        </svg>
      </div>
    );
  }

  if (effectiveTheme === 'mid-autumn') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-0 right-0 top-full h-11 sm:h-14 overflow-visible select-none"
      >
        <div className="w-full h-[1.5px] bg-gradient-to-r from-amber-400/70 via-yellow-200/80 to-amber-400/70" />
        <div className="hidden sm:block absolute left-5 md:left-7 top-0 seasonal-lantern-sway">
          <StarLanternSvg idPrefix="ma-left" />
        </div>
        <div className="absolute right-3 sm:right-5 md:right-8 top-0 seasonal-lantern-sway">
          <StarLanternSvg idPrefix="ma-right" />
        </div>
      </div>
    );
  }

  // 'lunar-tet': Diềm chỉ vàng kim + Đèn lồng cung đình đỏ son
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute left-0 right-0 top-full h-11 sm:h-14 overflow-visible select-none"
    >
      <div className="w-full h-[1.5px] bg-gradient-to-r from-[#FACC15]/70 via-[#E50914]/80 to-[#FACC15]/70" />
      <div className="hidden sm:block absolute left-5 md:left-7 top-0 seasonal-lantern-sway">
        <PalaceLanternSvg idPrefix="tet-left" />
      </div>
      <div className="absolute right-3 sm:right-5 md:right-8 top-0 seasonal-lantern-sway">
        <PalaceLanternSvg idPrefix="tet-right" />
      </div>
    </div>
  );
}

function StarLanternSvg({ idPrefix }) {
  return (
    <svg viewBox="0 0 44 56" className="w-7 h-9 sm:w-9 sm:h-12 md:w-10 md:h-13" fill="none">
      <defs>
        <radialGradient id={`${idPrefix}-glow`} cx="50%" cy="40%" r="52%">
          <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.65" />
          <stop offset="60%" stopColor="#F59E0B" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="22" cy="22" r="21" fill={`url(#${idPrefix}-glow)`} />
      <line x1="22" y1="0" x2="22" y2="8" stroke="#FBBF24" strokeWidth="1.5" />
      <circle cx="22" cy="21" r="12.2" fill="#DC2626" fillOpacity="0.88" stroke="#FACC15" strokeWidth="1.2" />
      <path
        d="M22 9.8L24.8 16.4L31.9 17.1L26.5 21.8L28.1 28.8L22 25.1L15.9 28.8L17.5 21.8L12.1 17.1L19.2 16.4L22 9.8Z"
        fill="#FEF08A"
        stroke="#F59E0B"
        strokeWidth="0.7"
      />
      <circle cx="22" cy="35.5" r="1.5" fill="#FACC15" />
      <line x1="20" y1="37" x2="19" y2="49" stroke="#F59E0B" strokeWidth="1.2" strokeLinecap="round" />
      <line x1="22" y1="37" x2="22" y2="51" stroke="#FEF08A" strokeWidth="1.2" strokeLinecap="round" />
      <line x1="24" y1="37" x2="25" y2="49" stroke="#F59E0B" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

function PalaceLanternSvg({ idPrefix }) {
  return (
    <svg viewBox="0 0 44 56" className="w-7 h-9 sm:w-9 sm:h-12 md:w-10 md:h-13" fill="none">
      <defs>
        <radialGradient id={`${idPrefix}-glow`} cx="50%" cy="42%" r="52%">
          <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.55" />
          <stop offset="60%" stopColor="#E50914" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#E50914" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="22" cy="23" r="21" fill={`url(#${idPrefix}-glow)`} />
      <line x1="22" y1="0" x2="22" y2="8" stroke="#FACC15" strokeWidth="1.5" />
      <rect x="15" y="7.5" width="14" height="3" rx="1.2" fill="#FACC15" />
      <ellipse cx="22" cy="21" rx="13.5" ry="11.2" fill="#DC2626" stroke="#FACC15" strokeWidth="1.2" />
      <ellipse cx="22" cy="21" rx="7.2" ry="11" stroke="#FDE047" strokeOpacity="0.55" strokeWidth="0.9" />
      <line x1="22" y1="10" x2="22" y2="32" stroke="#FDE047" strokeOpacity="0.6" strokeWidth="0.9" />
      <path d="M22 17.2L25.4 21L22 24.8L18.6 21L22 17.2Z" fill="#FEF08A" />
      <rect x="16" y="31.2" width="12" height="2.8" rx="1.1" fill="#FACC15" />
      <circle cx="22" cy="36.2" r="1.6" fill="#FACC15" />
      <line x1="19.5" y1="37.5" x2="18.5" y2="49" stroke="#EF4444" strokeWidth="1.2" strokeLinecap="round" />
      <line x1="22" y1="37.5" x2="22" y2="51" stroke="#FACC15" strokeWidth="1.2" strokeLinecap="round" />
      <line x1="24.5" y1="37.5" x2="25.5" y2="49" stroke="#EF4444" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}
