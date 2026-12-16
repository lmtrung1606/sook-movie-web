import { useEffect, useState } from 'react';
import { useSeasonalTheme } from '../../context/SeasonalThemeContext';
import { computeNewYearCountdown } from '../../utils/seasonalThemeCore';
import { SeasonalEmblemIcon } from './SeasonalIcons';

const pad2 = (n) => String(n).padStart(2, '0');

export default function SeasonalEditorialPill({ variant = 'hero' }) {
  const { effectiveTheme, themeMeta } = useSeasonalTheme();
  const [countdown, setCountdown] = useState(() => computeNewYearCountdown());

  useEffect(() => {
    if (effectiveTheme !== 'new-year') return undefined;
    setCountdown(computeNewYearCountdown());
    const timer = setInterval(() => {
      setCountdown(computeNewYearCountdown());
    }, 1000);
    return () => clearInterval(timer);
  }, [effectiveTheme]);

  if (!effectiveTheme || effectiveTheme === 'none') return null;

  const isLobby = variant === 'lobby';
  const newYearStatusText = countdown.isNewYearArrived
    ? `CHÚC MỪNG NĂM MỚI ${countdown.targetYear}`
    : `ĐẾM NGƯỢC ${countdown.targetYear} · ${
        countdown.days > 0 ? `${countdown.days}N ` : ''
      }${pad2(countdown.hours)}:${pad2(countdown.minutes)}:${pad2(countdown.seconds)}`;

  const primaryMessage =
    effectiveTheme === 'new-year'
      ? newYearStatusText
      : isLobby
        ? themeMeta.lobbyGreeting
        : themeMeta.heroGreeting;

  return (
    <div
      className={`inline-flex items-center justify-center md:justify-start gap-1.5 sm:gap-2 max-w-full rounded-full border backdrop-blur-md transition-all duration-300 ${
        isLobby
          ? 'px-3 py-1 text-[11px]'
          : 'px-3 sm:px-3.5 py-1 sm:py-1.5 text-[11px] md:text-xs mb-2.5 sm:mb-3'
      } ${themeMeta.pillClass}`}
    >
      <SeasonalEmblemIcon
        theme={effectiveTheme}
        className="w-3.5 h-3.5 shrink-0"
      />
      {/* Ẩn nhãn phụ tiếng Anh & dấu '|' trên màn hình nhỏ < sm để pill luôn gọn 1 dòng, không bao giờ rớt dấu '|' lẻ loi */}
      <span className="hidden sm:inline font-extrabold tracking-[0.15em] uppercase whitespace-nowrap">
        {themeMeta.badgeCode}
      </span>
      <span className="hidden sm:inline opacity-40" aria-hidden="true">
        |
      </span>
      <span
        className={`truncate ${
          effectiveTheme === 'new-year'
            ? 'font-mono font-bold tracking-wider text-white/95'
            : 'font-semibold sm:font-medium text-white/95'
        }`}
      >
        {primaryMessage}
      </span>
    </div>
  );
}
