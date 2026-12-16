import { useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import apiClient from '../../utils/apiClient';
import { useSeasonalTheme } from '../../context/SeasonalThemeContext';
import { getMovieImageUrl } from '../../utils/imageHelper';
import {
  PINNABLE_THEMES,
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
    subtitle: 'Tự kích hoạt 7 dịp lễ theo Lịch VN (UTC+7)',
    description:
      'Tự động bật đúng 7 dịp lễ vàng quanh năm (Giáng Sinh, Giao Thừa, Tết Âm lịch, Valentine, Đại Lễ 30/4 & 2/9, Trung Thu, Halloween) và tự về Mặc định vào ngày thường.',
    accentBorder: 'border-emerald-500/45',
    accentBadge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    iconColor: 'text-emerald-400',
  },
  {
    mode: 'christmas',
    title: 'Giáng Sinh An Lành',
    subtitle: '15/12 – 26/12 · Winter Cinema',
    description:
      'Mũ Noel & Lá Holly Vector trên SOOK, đèn dây ấm áp, tuyết 3D 3 lớp và kệ phim kinh điển (Home Alone, The Grinch, Klaus...).',
    accentBorder: 'border-sky-400/45',
    accentBadge: 'bg-sky-500/15 text-sky-200 border-sky-400/30',
    iconColor: 'text-sky-300',
  },
  {
    mode: 'new-year',
    title: 'Giao Thừa & Năm Mới',
    subtitle: '28/12 – 03/01 · Champagne Gold',
    description:
      'Sao Bắc Đẩu vàng kim trên SOOK, dây sao Champagne, bụi pháo sáng bay lên kèm đồng hồ đếm ngược 00:00 Năm Mới.',
    accentBorder: 'border-amber-300/45',
    accentBadge: 'bg-amber-400/15 text-amber-200 border-amber-300/30',
    iconColor: 'text-amber-300',
  },
  {
    mode: 'lunar-tet',
    title: 'Tết Nguyên Đán · Xuân Sum Vầy',
    subtitle: '23 Tháng Chạp – Mùng 7 Tết Âm lịch',
    description:
      'Nhánh Hoa Mai Vàng trên SOOK, Đèn lồng đỏ cung đình, hoa mai/đào rơi 3D và tuyển tập Phim Việt & Hài Tết (Nhà Bà Nữ, Mai, Bố Già...).',
    accentBorder: 'border-yellow-400/45',
    accentBadge: 'bg-[#E50914]/20 text-yellow-200 border-yellow-400/35',
    iconColor: 'text-yellow-300',
  },
  {
    mode: 'valentine',
    title: 'Valentine · Lễ Tình Nhân',
    subtitle: '12/02 – 15/02 · Date Night Cinema',
    description:
      'Đôi tim Ruby đan trên SOOK, dây ngọc hồng, cánh hoa hồng nhung rơi nhẹ và kệ phim hẹn hò cặp đôi (About Time, La La Land, Your Name...).',
    accentBorder: 'border-rose-400/45',
    accentBadge: 'bg-rose-500/15 text-rose-200 border-rose-400/35',
    iconColor: 'text-rose-300',
  },
  {
    mode: 'vn-national',
    title: 'Đại Lễ Việt Nam (30/4 & 2/9)',
    subtitle: '28/04 – 02/05 & 31/08 – 03/09',
    description:
      'Huy hiệu Sao Vàng 5 cánh trang trọng trên SOOK, diềm sao vàng cờ đỏ tinh tế và tuyển tập Điện Ảnh Việt & Bom Tấn Kỳ Nghỉ Lễ.',
    accentBorder: 'border-yellow-400/45',
    accentBadge: 'bg-red-600/20 text-yellow-200 border-yellow-400/35',
    iconColor: 'text-yellow-400',
  },
  {
    mode: 'mid-autumn',
    title: 'Tết Trung Thu · Đêm Trăng Rằm',
    subtitle: '12/08 – 16/08 Âm lịch (2025–2036)',
    description:
      'Trăng Rằm thu vàng trên SOOK, Đèn Ông Sao 5 cánh đung đưa góc Navbar, đom đóm trăng thu và kệ kiệt tác Ghibli & Gia đình.',
    accentBorder: 'border-amber-400/45',
    accentBadge: 'bg-amber-500/15 text-amber-200 border-amber-400/35',
    iconColor: 'text-amber-400',
  },
  {
    mode: 'halloween',
    title: 'Halloween · Đêm Kinh Dị',
    subtitle: '25/10 – 01/11 · Gothic Horror Night',
    description:
      'Cánh Dơi Gothic trên SOOK, dây đèn hổ phách – tím khói, dơi đêm & tàn lửa huyền bí cùng kệ Kinh Dị (The Conjuring, Insidious, Quỷ Cẩu...).',
    accentBorder: 'border-orange-400/45',
    accentBadge: 'bg-orange-500/15 text-orange-200 border-orange-400/35',
    iconColor: 'text-orange-400',
  },
  {
    mode: 'none',
    title: 'Tắt hoàn toàn (Mặc định)',
    subtitle: 'Giao diện Sook Obsidian thuần khiết',
    description:
      'Tắt toàn bộ điểm nhấn lễ hội, kệ phim mùa lễ và hạt khí quyển ngay lập tức trên toàn hệ thống.',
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
    pinnedMoviesByTheme,
    applyThemePayload,
  } = useSeasonalTheme();

  const [savingMode, setSavingMode] = useState(null);
  const [pinTargetTheme, setPinTargetTheme] = useState(() =>
    effectiveTheme && effectiveTheme !== 'none' ? effectiveTheme : 'christmas'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [savingPins, setSavingPins] = useState(false);

  // Tự đồng bộ tab ghim phim sang mùa đang bật khi Admin đổi mode sang 1 mùa cụ thể
  useEffect(() => {
    if (effectiveTheme && effectiveTheme !== 'none') {
      setPinTargetTheme(effectiveTheme);
    }
  }, [effectiveTheme]);

  // Autocomplete tìm kiếm phim từ PhimAPI để ghim lên đầu kệ
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults([]);
      return undefined;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await axios.get(
          `https://phimapi.com/v1/api/tim-kiem?keyword=${encodeURIComponent(trimmed)}&limit=6`
        );
        setSearchResults(res.data?.data?.items || []);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const autoPreviewEffective = resolveEffectiveSeasonalTheme('auto');
  const activeEffectiveMeta =
    SEASONAL_THEME_META[effectiveTheme] || SEASONAL_THEME_META.none;

  const currentThemePins = Array.isArray(pinnedMoviesByTheme?.[pinTargetTheme])
    ? pinnedMoviesByTheme[pinTargetTheme]
    : [];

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

  const persistPinsForTheme = async (nextMovies, successMsg) => {
    setSavingPins(true);
    try {
      const res = await apiClient.put('/api/admin/theme/pins', {
        theme: pinTargetTheme,
        movies: nextMovies,
      });
      applyThemePayload(res.data, true);
      if (successMsg) toast.success(successMsg);
    } catch (err) {
      if (handleAuthError) handleAuthError(err);
      toast.error(
        err.response?.data?.message || 'Không thể lưu danh sách phim ghim.'
      );
    } finally {
      setSavingPins(false);
    }
  };

  const handlePinMovie = (movie) => {
    if (!movie?.slug) return;
    if (currentThemePins.some((m) => m.slug === movie.slug)) {
      toast('Phim này đã có trong danh sách ghim của mùa này.');
      return;
    }
    if (currentThemePins.length >= 12) {
      toast.error('Tối đa ghim 12 phim ưu tiên cho mỗi mùa lễ hội.');
      return;
    }

    const pinEntry = {
      slug: movie.slug,
      name: movie.name,
      origin_name: movie.origin_name || '',
      thumb_url: movie.thumb_url || '',
      year: movie.year ? String(movie.year) : '',
      lang: movie.lang || 'Vietsub',
      quality: movie.quality || 'HD',
    };

    const nextList = [pinEntry, ...currentThemePins];
    setSearchQuery('');
    setSearchResults([]);
    persistPinsForTheme(
      nextList,
      `Đã ghim "${movie.name}" lên đầu kệ ${SEASONAL_THEME_META[pinTargetTheme]?.shortLabel}!`
    );
  };

  const handleUnpinMovie = (slug, name) => {
    const nextList = currentThemePins.filter((m) => m.slug !== slug);
    persistPinsForTheme(nextList, `Đã gỡ ghim "${name}".`);
  };

  const handleMovePin = (index, direction) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= currentThemePins.length) return;
    const nextList = [...currentThemePins];
    const [moved] = nextList.splice(index, 1);
    nextList.splice(targetIdx, 0, moved);
    persistPinsForTheme(nextList, 'Đã cập nhật thứ tự ưu tiên trên kệ phim.');
  };

  return (
    <div className="space-y-6">
      {/* 1. Live Status & Brand Wordmark Preview Banner */}
      <div className="bg-[#161616] border border-white/[0.08] rounded-xl p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6">
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#E50914]/15 text-[#ff6b72] border border-[#E50914]/30">
              <span className="w-1.5 h-1.5 rounded-full bg-[#46d369] animate-pulse" />
              7 Mùa Lễ Hội Cả Năm · Đồng bộ Realtime
            </span>
            <span className="text-xs text-neutral-400">
              Chế độ:{' '}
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
            Trung Tâm Điều Khiển Chủ Đề Lễ Hội & Tuyển Chọn Phim Theo Mùa
          </h2>
          <p className="text-xs md:text-sm text-neutral-400 max-w-2xl">
            Hỗ trợ trọn vẹn 7 dịp lễ vàng trong năm tại Việt Nam (UTC+7). Mọi thay
            đổi chế độ hoặc ghim phim đều lưu bền vững vào MongoDB và đồng bộ tức
            thời qua Socket.IO tới mọi người xem mà không cần tải lại trang.
          </p>
          {updatedAt && (
            <p className="text-[11px] text-neutral-500">
              Cập nhật lần cuối bởi{' '}
              <span className="text-neutral-300">{updatedBy}</span> lúc{' '}
              {new Date(updatedAt).toLocaleString('vi-VN')}
            </p>
          )}
        </div>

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

      {/* 2. 9 Mode Selection Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {MODE_CARDS.map((card) => {
          const isSelected = mode === card.mode;
          const isBusy = savingMode === card.mode;
          const previewThemeKey =
            card.mode === 'auto' ? autoPreviewEffective : card.mode;
          const cardReactions =
            SEASONAL_THEME_META[previewThemeKey]?.reactions ||
            SEASONAL_THEME_META.none.reactions;
          const pinCount =
            card.mode !== 'auto' && card.mode !== 'none'
              ? pinnedMoviesByTheme?.[card.mode]?.length || 0
              : 0;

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

                  <div className="flex items-center gap-1.5">
                    {pinCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/[0.06] text-neutral-300 border border-white/10">
                        {pinCount} phim ghim
                      </span>
                    )}
                    {isSelected ? (
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${card.accentBadge}`}
                      >
                        Đang bật
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-white/[0.04] text-neutral-400 border border-white/[0.06]">
                        {isBusy ? 'Đang lưu...' : 'Chọn'}
                      </span>
                    )}
                  </div>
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
                    ? `Hôm nay khớp: ${
                        SEASONAL_THEME_META[autoPreviewEffective]?.shortLabel ||
                        'Mặc định'
                      }`
                    : 'Reaction phòng chiếu:'}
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

      {/* 3. Editorial Movie Pinning Studio (Ghim phim ưu tiên lên vị trí #1 Kệ Phim Lễ Hội) */}
      <div className="bg-[#161616] border border-white/[0.08] rounded-xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/[0.07] pb-4">
          <div>
            <h3 className="text-base md:text-lg font-bold text-white">
              Ghim Phim Ưu Tiên Lên Đầu Kệ Lễ Hội (Editorial Curation)
            </h3>
            <p className="text-xs text-neutral-400 mt-0.5">
              Bên cạnh Ngân hàng Phim Kinh Điển tự động (Home Alone, The Grinch,
              Nhà Bà Nữ, The Conjuring...), bạn có thể ghim tối đa 12 bộ phim bất
              kỳ để luôn xuất hiện đầu tiên trên kệ phim của từng mùa.
            </p>
          </div>

          {/* Chọn mùa lễ cần ghim phim */}
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-neutral-400 whitespace-nowrap">
              Đang chỉnh kệ:
            </span>
            <select
              value={pinTargetTheme}
              onChange={(e) => setPinTargetTheme(e.target.value)}
              className="bg-[#0f0f0f] text-white text-xs sm:text-sm font-semibold px-3 py-2 rounded-lg border border-white/15 focus:outline-none focus:border-white/40 cursor-pointer"
            >
              {PINNABLE_THEMES.map((tKey) => (
                <option key={tKey} value={tKey} className="bg-[#161616]">
                  {SEASONAL_THEME_META[tKey]?.label || tKey} (
                  {pinnedMoviesByTheme?.[tKey]?.length || 0}/12)
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Ô tìm kiếm phim từ PhimAPI */}
        <div className="relative max-w-xl">
          <div className="flex items-center bg-[#0f0f0f] border border-white/15 focus-within:border-white/45 rounded-lg px-3.5 py-2">
            <svg
              className="w-4 h-4 text-neutral-400 mr-2.5 shrink-0"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Tìm phim để ghim vào mùa ${
                SEASONAL_THEME_META[pinTargetTheme]?.shortLabel || ''
              } (VD: Ở Nhà Một Mình, Klaus, Mai...)`}
              className="w-full bg-transparent text-base sm:text-sm text-white placeholder-neutral-500 focus:outline-none min-w-0"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSearchResults([]);
                }}
                className="text-neutral-400 hover:text-white p-1 cursor-pointer"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>

          {(searching || searchResults.length > 0) && (
            <div className="mt-2 bg-[#111111] border border-white/15 rounded-lg overflow-hidden shadow-2xl divide-y divide-white/[0.06]">
              {searching ? (
                <div className="p-3.5 text-xs text-neutral-400 text-center">
                  Đang tìm trên kho PhimAPI...
                </div>
              ) : (
                searchResults.map((item) => {
                  const alreadyPinned = currentThemePins.some(
                    (p) => p.slug === item.slug
                  );
                  return (
                    <div
                      key={item._id || item.slug}
                      className="flex items-center justify-between gap-3 p-2.5 hover:bg-white/[0.05] transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={getMovieImageUrl(item.thumb_url)}
                          alt={item.name}
                          className="w-9 h-12 object-cover rounded bg-neutral-800 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-white truncate">
                            {item.name}
                          </p>
                          <p className="text-[11px] text-neutral-400 truncate">
                            {item.origin_name} ({item.year || 'N/A'})
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={alreadyPinned || savingPins}
                        onClick={() => handlePinMovie(item)}
                        className={`px-3 py-1.5 rounded-md text-xs font-bold shrink-0 transition cursor-pointer ${
                          alreadyPinned
                            ? 'bg-neutral-800 text-neutral-500 cursor-default'
                            : 'bg-[#E50914] hover:bg-[#f40612] text-white'
                        }`}
                      >
                        {alreadyPinned ? 'Đã ghim' : '+ Ghim đầu kệ'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Danh sách phim đang ghim của mùa đang chọn */}
        {currentThemePins.length === 0 ? (
          <div className="bg-black/30 border border-dashed border-white/10 rounded-lg p-5 text-center text-xs text-neutral-400">
            Chưa có phim ghim thủ công cho mùa{' '}
            <strong className="text-neutral-200">
              {SEASONAL_THEME_META[pinTargetTheme]?.label}
            </strong>
            . Hệ thống đang tự động hiển thị Ngân hàng Phim Kinh Điển (
            {SEASONAL_THEME_META[pinTargetTheme]?.apiSearchQueries
              ?.slice(0, 5)
              .join(', ')}
            ...).
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {currentThemePins.map((movie, idx) => (
              <div
                key={movie.slug}
                className="flex items-center justify-between gap-3 bg-[#111111] border border-white/[0.08] rounded-lg p-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-5 h-5 rounded-full bg-[#E50914]/20 border border-[#E50914]/40 text-[10px] font-bold text-red-300 flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <img
                    src={getMovieImageUrl(movie.thumb_url)}
                    alt={movie.name}
                    className="w-9 h-12 object-cover rounded bg-neutral-800 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">
                      {movie.name}
                    </p>
                    <p className="text-[11px] text-neutral-500 truncate">
                      {movie.origin_name || movie.slug}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0 || savingPins}
                    onClick={() => handleMovePin(idx, -1)}
                    title="Đẩy lên trước"
                    className="p-1 text-neutral-400 hover:text-white disabled:opacity-30 cursor-pointer"
                  >
                    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    disabled={idx === currentThemePins.length - 1 || savingPins}
                    onClick={() => handleMovePin(idx, 1)}
                    title="Đẩy ra sau"
                    className="p-1 text-neutral-400 hover:text-white disabled:opacity-30 cursor-pointer"
                  >
                    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    disabled={savingPins}
                    onClick={() => handleUnpinMovie(movie.slug, movie.name)}
                    title="Gỡ ghim"
                    className="p-1 text-neutral-400 hover:text-red-400 cursor-pointer"
                  >
                    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. Full-Year Automatic Calendar Reference Table */}
      <div className="bg-[#151515] border border-white/[0.07] rounded-xl p-5">
        <h3 className="text-sm font-bold text-white mb-3">
          Lịch Tự Động 7 Dịp Lễ Vàng Quanh Năm Ở Chế Độ AUTO (Múi giờ Việt Nam UTC+7)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="bg-black/35 border border-white/[0.06] rounded-lg p-3">
            <div className="font-bold text-amber-300 mb-0.5">1. Giao Thừa & Năm Mới</div>
            <div className="text-neutral-300">28/12 – 03/01 (+ Đếm ngược 00:00)</div>
          </div>
          <div className="bg-black/35 border border-white/[0.06] rounded-lg p-3">
            <div className="font-bold text-yellow-300 mb-0.5">2. Tết Nguyên Đán</div>
            <div className="text-neutral-300">23 Tháng Chạp – Mùng 7 Tết Âm lịch</div>
          </div>
          <div className="bg-black/35 border border-white/[0.06] rounded-lg p-3">
            <div className="font-bold text-rose-300 mb-0.5">3. Valentine Tình Nhân</div>
            <div className="text-neutral-300">12/02 – 15/02 hằng năm</div>
          </div>
          <div className="bg-black/35 border border-white/[0.06] rounded-lg p-3">
            <div className="font-bold text-yellow-400 mb-0.5">4. Đại Lễ 30/4 & 2/9</div>
            <div className="text-neutral-300">28/04 – 02/05 & 31/08 – 03/09</div>
          </div>
          <div className="bg-black/35 border border-white/[0.06] rounded-lg p-3">
            <div className="font-bold text-amber-400 mb-0.5">5. Tết Trung Thu</div>
            <div className="text-neutral-300">12/08 – 16/08 Âm lịch (2025–2036)</div>
          </div>
          <div className="bg-black/35 border border-white/[0.06] rounded-lg p-3">
            <div className="font-bold text-orange-400 mb-0.5">6. Halloween Kinh Dị</div>
            <div className="text-neutral-300">25/10 – 01/11 hằng năm</div>
          </div>
          <div className="bg-black/35 border border-white/[0.06] rounded-lg p-3 sm:col-span-2">
            <div className="font-bold text-sky-300 mb-0.5">7. Mùa Giáng Sinh</div>
            <div className="text-neutral-300">15/12 – 26/12 hằng năm (Home Alone, The Grinch, Klaus...)</div>
          </div>
        </div>
      </div>
    </div>
  );
}
