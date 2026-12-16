import MovieCarousel from '../MovieCarousel';
import { useSeasonalTheme } from '../../context/SeasonalThemeContext';
import { SeasonalEmblemIcon } from './SeasonalIcons';

// Khung trưng bày Kệ Phim Lễ Hội Nổi Bật
// Không đặt padding ngang ngoài để khớp 1:1 với px-4 md:px-6 sẵn có bên trong MovieCarousel (không bị double-padding trên mobile)
export default function SeasonalShowcaseSection({ movies = [] }) {
  const { effectiveTheme, themeMeta } = useSeasonalTheme();

  if (
    !effectiveTheme ||
    effectiveTheme === 'none' ||
    !Array.isArray(movies) ||
    movies.length === 0
  ) {
    return null;
  }

  const isChristmas = effectiveTheme === 'christmas';

  return (
    <section
      className={`relative rounded-2xl border pt-4 pb-1 sm:pt-5 sm:pb-2 mb-7 md:mb-9 overflow-hidden ${themeMeta.showcaseClass}`}
    >
      {/* Viền ánh sáng mảnh phía trên khung kệ lễ hội */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r ${themeMeta.hairlineClass}`}
      />

      {/* Hiệu ứng Giáng Sinh Băng Hà (100% GPU opacity/transform + SVG tĩnh -> 0ms lag):
          1. Luồng ánh băng lấp lánh lướt nhẹ dọc viền tuyết trên
          2. Mảng băng nhũ & tuyết phủ tinh tế sát mép trên
          3. Hoa văn sương giá góc trái & sao băng lấp lánh */}
      {isChristmas && (
        <>
          {/* 1. Glacial Border Shimmer Sweep */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0 w-1/3 h-[2.5px] bg-gradient-to-r from-transparent via-white to-transparent seasonal-ice-sweep"
          />

          {/* 2. Frosted Snow Rim & Tiny Icicles along Top Inner Border */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1200 18"
            preserveAspectRatio="none"
            className="pointer-events-none absolute top-0 inset-x-0 w-full h-3 opacity-55"
            fill="none"
          >
            <path
              d="M0 0 H1200 V4 C1140 8 1110 2 1060 6 C1010 10 960 3 900 5 C830 8 790 2 730 7 C660 11 610 3 540 5 C470 8 420 2 360 7 C290 11 240 3 180 5 C120 8 70 3 0 6 Z"
              fill="url(#showcase-frost-rim)"
            />
            <defs>
              <linearGradient id="showcase-frost-rim" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0.05" />
              </linearGradient>
            </defs>
          </svg>

          {/* 3. Corner Ice Filigree & Twinkling Ice-Star Glints */}
          <svg
            aria-hidden="true"
            viewBox="0 0 80 80"
            className="pointer-events-none absolute left-2 top-2 w-12 h-12 opacity-20 text-sky-100"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinecap="round"
          >
            <path d="M4 34 L4 4 L34 4" />
            <path d="M4 18 L18 4" />
            <path d="M12 4 L12 12 L4 12" />
          </svg>

          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="pointer-events-none absolute left-3 bottom-3 w-3.5 h-3.5 text-sky-100 seasonal-twinkle-a"
            fill="currentColor"
          >
            <path d="M12 1 L14.2 9.8 L23 12 L14.2 14.2 L12 23 L9.8 14.2 L1 12 L9.8 9.8 Z" />
          </svg>
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="pointer-events-none absolute right-14 top-4 w-3 h-3 text-white seasonal-twinkle-b"
            fill="currentColor"
          >
            <path d="M12 1 L14.2 9.8 L23 12 L14.2 14.2 L12 23 L9.8 14.2 L1 12 L9.8 9.8 Z" />
          </svg>
        </>
      )}

      {/* Họa tiết Vector chìm ở góc phải */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -right-6 -top-6 ${
          isChristmas ? 'opacity-[0.11] text-sky-100' : 'opacity-[0.07] text-white'
        }`}
      >
        <SeasonalEmblemIcon theme={effectiveTheme} className="w-28 h-28 sm:w-36 sm:h-36 md:w-44 md:h-44" />
      </div>

      {/* Header Kệ Phim Lễ Hội — dùng đúng px-4 md:px-6 khớp trục dọc với tiêu đề và thẻ phim đầu tiên của MovieCarousel */}
      <div className="relative z-10 px-4 md:px-6 mb-1.5">
        <div
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold tracking-[0.14em] uppercase border mb-1.5 max-w-full ${themeMeta.showcaseBadgeClass}`}
        >
          <SeasonalEmblemIcon theme={effectiveTheme} className="w-3 h-3 shrink-0" />
          <span className="truncate">{themeMeta.badgeCode}</span>
        </div>
        <p className="text-xs sm:text-sm text-neutral-300/90 leading-snug">
          {themeMeta.curatedSubtitle}
        </p>
      </div>

      <div className="relative z-10 -mb-3">
        <MovieCarousel title={themeMeta.curatedRowTitle} movies={movies} />
      </div>
    </section>
  );
}
