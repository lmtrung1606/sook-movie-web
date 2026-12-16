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

// Dải trang trí Vector SVG gắn dưới mép thanh điều hướng
// Dùng preserveAspectRatio="xMidYMin slice" để bóng đèn & ngôi sao giữ tỷ lệ tròn 1:1 chuẩn xác trên cả Mobile 320px lẫn Desktop 4K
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

          <line
            x1="0"
            y1="0.8"
            x2="1440"
            y2="0.8"
            stroke="#14532D"
            strokeWidth="1.6"
            opacity="0.7"
          />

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
            <g
              key={b.cx}
              className={
                b.group === 'a' ? 'seasonal-twinkle-a' : 'seasonal-twinkle-b'
              }
            >
              <circle cx={b.cx} cy={b.cy + 2} r="10.5" fill={b.halo} />
              <rect
                x={b.cx - 1.4}
                y={b.cy - 2.6}
                width="2.8"
                height="2.4"
                rx="0.6"
                fill="#94A3B8"
              />
              <ellipse
                cx={b.cx}
                cy={b.cy + 2.2}
                rx="2.7"
                ry="3.8"
                fill={b.color}
              />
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
        <svg
          viewBox="0 0 1440 28"
          preserveAspectRatio="xMidYMin slice"
          className="w-full h-full"
          fill="none"
        >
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
            <g
              key={s.cx}
              className={
                s.group === 'a' ? 'seasonal-twinkle-a' : 'seasonal-twinkle-b'
              }
            >
              <line
                x1={s.cx}
                y1="1"
                x2={s.cx}
                y2={s.cy - 3}
                stroke="#F5D076"
                strokeOpacity="0.45"
                strokeWidth="0.9"
              />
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

  // 'lunar-tet': Diềm chỉ vàng kim + Đèn lồng cung đình (ẩn đèn góc trái trên màn nhỏ < sm để không che chữ tiêu đề)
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
      <ellipse
        cx="22"
        cy="21"
        rx="13.5"
        ry="11.2"
        fill="#DC2626"
        stroke="#FACC15"
        strokeWidth="1.2"
      />
      <ellipse
        cx="22"
        cy="21"
        rx="7.2"
        ry="11"
        stroke="#FDE047"
        strokeOpacity="0.55"
        strokeWidth="0.9"
      />
      <line
        x1="22"
        y1="10"
        x2="22"
        y2="32"
        stroke="#FDE047"
        strokeOpacity="0.6"
        strokeWidth="0.9"
      />
      <path d="M22 17.2L25.4 21L22 24.8L18.6 21L22 17.2Z" fill="#FEF08A" />
      <rect x="16" y="31.2" width="12" height="2.8" rx="1.1" fill="#FACC15" />
      <circle cx="22" cy="36.2" r="1.6" fill="#FACC15" />
      <line x1="19.5" y1="37.5" x2="18.5" y2="49" stroke="#EF4444" strokeWidth="1.2" strokeLinecap="round" />
      <line x1="22" y1="37.5" x2="22" y2="51" stroke="#FACC15" strokeWidth="1.2" strokeLinecap="round" />
      <line x1="24.5" y1="37.5" x2="25.5" y2="49" stroke="#EF4444" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}
