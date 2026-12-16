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

  const isLight = Boolean(themeMeta.showcaseIsLight);

  return (
    <section
      className={`relative rounded-2xl border pt-4 pb-1 sm:pt-5 sm:pb-2 mb-7 md:mb-9 overflow-hidden ${themeMeta.showcaseClass}`}
    >
      {/* Giáng Sinh: Hiệu ứng phủ tuyết trắng mịn + viền băng tuyết trên nền trắng tuyết (không dùng gradient tối) */}
      {isLight ? (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_14%_18%,rgba(186,230,253,0.45),transparent_42%),radial-gradient(circle_at_88%_12%,rgba(224,242,254,0.65),transparent_38%)]"
          />
          <svg
            aria-hidden="true"
            viewBox="0 0 1200 22"
            preserveAspectRatio="none"
            className="pointer-events-none absolute top-0 inset-x-0 w-full h-4 opacity-90"
            fill="none"
          >
            <path
              d="M0 0 H1200 V7 C1080 15 960 4 840 11 C720 18 600 5 480 12 C360 19 240 4 120 11 C60 14 25 10 0 7 Z"
              fill="#FFFFFF"
            />
          </svg>
        </>
      ) : (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r ${themeMeta.hairlineClass}`}
        />
      )}

      {/* Họa tiết Vector chìm ở góc phải */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -right-6 -top-6 ${
          isLight ? 'opacity-[0.12] text-sky-400' : 'opacity-[0.07] text-white'
        }`}
      >
        <SeasonalEmblemIcon theme={effectiveTheme} className="w-28 h-28 sm:w-36 sm:h-36 md:w-44 md:h-44" />
      </div>

      {/* Header Kệ Phim Lễ Hội */}
      <div className="relative z-10 px-4 md:px-6 mb-1.5">
        <div
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold tracking-[0.14em] uppercase border mb-1.5 max-w-full ${themeMeta.showcaseBadgeClass}`}
        >
          <SeasonalEmblemIcon theme={effectiveTheme} className="w-3 h-3 shrink-0" />
          <span className="truncate">{themeMeta.badgeCode}</span>
        </div>
        <p
          className={`text-xs sm:text-sm leading-snug ${
            isLight ? 'text-slate-600 font-medium' : 'text-neutral-300/90'
          }`}
        >
          {themeMeta.curatedSubtitle}
        </p>
      </div>

      <div className="relative z-10 -mb-3">
        <MovieCarousel
          title={themeMeta.curatedRowTitle}
          movies={movies}
          lightSurface={isLight}
        />
      </div>
    </section>
  );
}
