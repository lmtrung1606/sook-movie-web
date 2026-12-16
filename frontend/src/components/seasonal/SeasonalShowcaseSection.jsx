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

  return (
    <section
      className={`relative rounded-2xl border pt-4 pb-1 sm:pt-5 sm:pb-2 mb-7 md:mb-9 overflow-hidden ${themeMeta.showcaseClass}`}
    >
      {/* Viền ánh kim mảnh phía trên khung kệ lễ hội */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r ${themeMeta.hairlineClass}`}
      />

      {/* Họa tiết Vector chìm ở góc phải */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-6 -top-6 opacity-[0.07] text-white"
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
