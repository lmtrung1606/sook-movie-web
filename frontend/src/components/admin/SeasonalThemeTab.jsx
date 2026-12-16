import { useState } from 'react';
import { toast } from 'react-hot-toast';
import apiClient from '../../utils/apiClient';
import { useSeasonalTheme } from '../../context/SeasonalThemeContext';
import {
  SEASONAL_THEME_META,
  resolveEffectiveSeasonalTheme,
} from '../../utils/seasonalThemeCore';
import {
  ReactionVectorIcon,
  SeasonalEmblemIcon,
  SookSeasonalWordmark,
} from '../seasonal/SeasonalIcons';

const MODE_CARDS = [
  {
    mode: 'auto',
    title: 'Tự động thông minh (Khuyên dùng)',
    subtitle: 'Tự kích hoạt theo Lịch Việt Nam (UTC+7)',
    description:
      'Tự động bật Giáng Sinh (15/12–26/12), Giao Thừa & Năm Mới (28/12–03/01), Tết Nguyên Đán (23 Chạp–Mùng 7 Tết) và tự về Mặc định vào ngày thường.',
    accentBorder: 'border-emerald-500/40',
    accentBadge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    iconColor: 'text-emerald-400',
  },
  {
    mode: 'christmas',
    title: 'Giáng Sinh An Lành',
    subtitle: '15/12 – 26/12 · Winter Cinema',
    description:
      'Mũ Noel Vector trên logo SOOK, tuyết bokeh & tinh thể băng 6 trục nhẹ nhàng, kệ phim Giáng Sinh ấm áp và bộ cảm xúc Tinh thể / Sao Giáng Sinh.',
    accentBorder: 'border-sky-400/40',
    accentBadge: 'bg-sky-500/15 text-sky-200 border-sky-400/30',
    iconColor: 'text-sky-300',
  },
  {
    mode: 'new-year',
    title: 'Giao Thừa & Năm Mới',
    subtitle: '28/12 – 03/01 · Champagne Gold',
    description:
      'Huy hiệu Sao Bắc Đẩu vàng kim trên SOOK, bụi sao vàng bay ngược kèm đồng hồ đếm ngược 00:00 Giao Thừa trực tiếp và bộ cảm xúc Pháo sáng.',
    accentBorder: 'border-amber-300/45',
    accentBadge: 'bg-amber-400/15 text-amber-200 border-amber-300/30',
    iconColor: 'text-amber-300',
  },
  {
    mode: 'lunar-tet',
    title: 'Tết Nguyên Đán · Xuân Sum Vầy',
    subtitle: '23 Tháng Chạp – Mùng 7 Tết Âm lịch',
    description:
      'Hoa Mai Vàng 5 cánh đính nhụy son trên SOOK, cánh hoa đào & mai lụa rơi nhẹ, tuyển tập Phim Hay Ngày Tết và bộ cảm xúc Phong bao Lộc Xuân.',
    accentBorder: 'border-yellow-400/45',
    accentBadge: 'bg-[#E50914]/20 text-yellow-200 border-yellow-400/35',
    iconColor: 'text-yellow-300',
  },
  {
    mode: 'none',
    title: 'Tắt hoàn toàn (Mặc định)',
    subtitle: 'Giao diện Sook Obsidian thuần khiết',
    description:
      'Tắt mọi điểm nhấn lễ hội và hạt khí quyển trên toàn hệ thống ngay lập tức (kể cả khi đang nằm trong ngày lễ).',
    accentBorder: 'border-neutral-600',
    accentBadge: 'bg-neutral-800 text-neutral-300 border-neutral-700',
    iconColor: 'text-neutral-400',
  },
];

export default function SeasonalThemeTab({ handleAuthError }) {
  const {
    mode,
    effectiveTheme,
    updatedBy,
    updatedAt,
    applyThemePayload,
  } = useSeasonalTheme();
  const [savingMode, setSavingMode] = useState(null);

  const autoPreviewEffective = resolveEffectiveSeasonalTheme('auto');
  const activeEffectiveMeta =
    SEASONAL_THEME_META[effectiveTheme] || SEASONAL_THEME_META.none;

  const handleSelectMode = async (nextMode) => {
    if (savingMode || nextMode === mode) return;
    setSavingMode(nextMode);
    try {
      const res = await apiClient.put('/api/admin/theme', { mode: nextMode });
      applyThemePayload(res.data, true);
      const nextLabel =
        MODE_CARDS.find((c) => c.mode === nextMode)?.title || nextMode;
      toast.success(`Đã áp dụng chủ đề: ${nextLabel}`);
    } catch (err) {
      if (handleAuthError) handleAuthError(err);
      toast.error(
        err.response?.data?.message || 'Không thể cập nhật chủ đề lễ hội.'
      );
    } finally {
      setSavingMode(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Live Status & Brand Wordmark Preview Banner */}
      <div className="bg-[#161616] border border-white/[0.08] rounded-xl p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6">
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#E50914]/15 text-[#ff6b72] border border-[#E50914]/30">
              <span className="w-1.5 h-1.5 rounded-full bg-[#46d369] animate-pulse" />
              Đang đồng bộ trực tuyến
            </span>
            <span className="text-xs text-neutral-400">
              Chế độ đã chọn:{' '}
              <strong className="text-white uppercase">{mode}</strong>
            </span>
            <span className="text-neutral-600">•</span>
            <span className="text-xs text-neutral-400">
              Hiển thị thực tế:{' '}
              <strong className="text-white">
                {activeEffectiveMeta.label}
              </strong>
            </span>
          </div>

          <h2 className="text-lg md:text-xl font-bold text-white">
            Điều khiển Không khí Lễ hội Theo mùa (Seasonal Theme Engine)
          </h2>
          <p className="text-xs md:text-sm text-neutral-400 max-w-2xl">
            Mọi thay đổi tại đây được lưu bền vững vào MongoDB và phát sóng tức
            thời qua Socket.IO tới toàn bộ người dùng đang mở web mà không cần
            tải lại trang. Hiệu ứng Canvas tự động tắt 100% trong phòng chiếu để
            bảo toàn tốc độ phát phim 60fps.
          </p>
          {updatedAt && (
            <p className="text-[11px] text-neutral-500">
              Cập nhật lần cuối bởi <span className="text-neutral-300">{updatedBy}</span>{' '}
              lúc {new Date(updatedAt).toLocaleString('vi-VN')}
            </p>
          )}
        </div>

        {/* Live Wordmark Preview Box */}
        <div className="bg-[#0f0f0f] border border-white/[0.08] rounded-xl px-5 py-4 flex flex-col items-center justify-center w-full lg:w-auto lg:min-w-[230px] shrink-0">
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-neutral-500 mb-2">
            Xem trước Logo hiện tại
          </span>
          <div className="py-1.5">
            <SookSeasonalWordmark theme={effectiveTheme} size="lg" />
          </div>
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="mt-2.5 text-xs font-semibold text-neutral-300 hover:text-white underline underline-offset-4 transition"
          >
            Mở Trang chủ kiểm tra ↗
          </a>
        </div>
      </div>

      {/* 5 Mode Selection Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {MODE_CARDS.map((card) => {
          const isSelected = mode === card.mode;
          const isBusy = savingMode === card.mode;
          const previewThemeKey =
            card.mode === 'auto' ? autoPreviewEffective : card.mode;
          const cardReactions =
            SEASONAL_THEME_META[previewThemeKey]?.reactions ||
            SEASONAL_THEME_META.none.reactions;

          return (
            <button
              key={card.mode}
              type="button"
              disabled={Boolean(savingMode)}
              onClick={() => handleSelectMode(card.mode)}
              className={`text-left rounded-xl p-5 border transition-all flex flex-col justify-between gap-4 cursor-pointer disabled:opacity-60 ${
                isSelected
                  ? `bg-[#1d1d1d] ${card.accentBorder} shadow-lg ring-1 ring-white/15`
                  : 'bg-[#151515] border-white/[0.07] hover:bg-[#1a1a1a] hover:border-white/20'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div
                    className={`w-10 h-10 rounded-lg bg-white/[0.04] border border-white/[0.08] flex items-center justify-center ${card.iconColor}`}
                  >
                    <SeasonalEmblemIcon theme={card.mode} className="w-5 h-5" />
                  </div>

                  {isSelected ? (
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${card.accentBadge}`}
                    >
                      Đang kích hoạt
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-white/[0.04] text-neutral-400 border border-white/[0.06]">
                      {isBusy ? 'Đang lưu...' : 'Chọn chế độ'}
                    </span>
                  )}
                </div>

                <h3 className="text-base font-bold text-white mb-0.5">
                  {card.title}
                </h3>
                <p className="text-xs font-medium text-neutral-400 mb-2.5">
                  {card.subtitle}
                </p>
                <p className="text-xs text-neutral-400/90 leading-relaxed">
                  {card.description}
                </p>
              </div>

              <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between">
                <span className="text-[11px] text-neutral-500">
                  {card.mode === 'auto'
                    ? `Hôm nay tự khớp: ${
                        SEASONAL_THEME_META[autoPreviewEffective]?.shortLabel ||
                        'Mặc định'
                      }`
                    : 'Cảm xúc phòng xem chung:'}
                </span>
                <div className="flex items-center gap-1.5">
                  {cardReactions.map((r) => (
                    <span
                      key={r.kind}
                      title={r.label}
                      className="w-6 h-6 rounded-full bg-black/50 border border-white/[0.08] flex items-center justify-center"
                    >
                      <ReactionVectorIcon kind={r.kind} className="w-3.5 h-3.5" />
                    </span>
                  ))}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Automatic Calendar Reference Table */}
      <div className="bg-[#151515] border border-white/[0.07] rounded-xl p-5">
        <h3 className="text-sm font-bold text-white mb-3">
          Lịch tự động kích hoạt khi chọn chế độ AUTO (Múi giờ Việt Nam UTC+7)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="bg-black/35 border border-white/[0.06] rounded-lg p-3.5">
            <div className="font-bold text-sky-300 mb-1">
              1. Mùa Giáng Sinh
            </div>
            <div className="text-neutral-300">Từ 15/12 đến hết 26/12</div>
            <div className="text-neutral-500 mt-1">
              Tự tắt sau 23:59 ngày 26/12 để nhường nhịp chuyển sang Giao Thừa.
            </div>
          </div>
          <div className="bg-black/35 border border-white/[0.06] rounded-lg p-3.5">
            <div className="font-bold text-amber-300 mb-1">
              2. Giao Thừa & Năm Mới
            </div>
            <div className="text-neutral-300">Từ 28/12 đến hết 03/01</div>
            <div className="text-neutral-500 mt-1">
              Tự bật đồng hồ đếm ngược tới 00:00 ngày 01/01 trên Trang chủ & Sảnh chờ.
            </div>
          </div>
          <div className="bg-black/35 border border-white/[0.06] rounded-lg p-3.5">
            <div className="font-bold text-yellow-300 mb-1">
              3. Tết Nguyên Đán (Âm lịch)
            </div>
            <div className="text-neutral-300">
              23 Tháng Chạp – hết Mùng 7 Tết
            </div>
            <div className="text-neutral-500 mt-1">
              Đã nạp sẵn lịch Âm 2025–2036 (Mùng 1 Tết 2026: 17/02 · 2027: 06/02 · 2028: 26/01).
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
