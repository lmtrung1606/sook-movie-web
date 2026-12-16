import React, { useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_EPISODE_CHUNK_SIZE,
  EPISODE_RANGE_THRESHOLD,
  EPISODE_SEARCH_THRESHOLD,
  buildEpisodeRanges,
  filterAndSortEpisodes,
  findRangeIdForEpisode,
} from '../utils/episodeSelectorCore';

/**
 * Bộ chọn Tập phim Tối ưu cho Phim Ngắn & Phim Bộ Dài Tập (100 - 1.000+ tập).
 * Dùng chung cho cả Watch.jsx (/watch/:slug) và Room.jsx (/room/:roomId).
 * Refs: REQ-EP-001..004
 */
const EpisodeSelector = ({
  episodes = [],
  currentEpIndex = 0,
  onSelectEpisode,
  title = 'Danh sách tập',
  variant = 'watch',
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState('asc'); // 'asc' | 'desc'
  const [activeRangeId, setActiveRangeId] = useState(null);

  const totalEpisodes = Array.isArray(episodes) ? episodes.length : 0;
  const showTools = totalEpisodes > EPISODE_SEARCH_THRESHOLD;
  const showRangeTabs = totalEpisodes > EPISODE_RANGE_THRESHOLD;

  const ranges = useMemo(() => {
    if (!showRangeTabs) return [];
    return buildEpisodeRanges(totalEpisodes, DEFAULT_EPISODE_CHUNK_SIZE, sortOrder);
  }, [showRangeTabs, totalEpisodes, sortOrder]);

  // Tự động nhảy tới cụm chứa tập đang phát khi đổi tập hoặc đổi server/phim (không ghi đè khi đổi sortOrder)
  useEffect(() => {
    if (!showRangeTabs) {
      setActiveRangeId(null);
      return;
    }
    const baseRanges = buildEpisodeRanges(totalEpisodes, DEFAULT_EPISODE_CHUNK_SIZE, 'asc');
    if (baseRanges.length === 0) {
      setActiveRangeId(null);
      return;
    }
    setActiveRangeId(findRangeIdForEpisode(baseRanges, currentEpIndex));
  }, [currentEpIndex, totalEpisodes, showRangeTabs]);

  // Reset bộ lọc khi đổi sang phim/server khác số tập
  useEffect(() => {
    setSearchQuery('');
  }, [totalEpisodes]);

  const activeRange = useMemo(() => {
    if (!showRangeTabs || ranges.length === 0) return null;
    return ranges.find((r) => r.id === activeRangeId) || ranges[0];
  }, [showRangeTabs, ranges, activeRangeId]);

  const displayedEntries = useMemo(
    () =>
      filterAndSortEpisodes(episodes, {
        query: searchQuery,
        sortOrder,
        activeRange: showRangeTabs ? activeRange : null,
      }),
    [episodes, searchQuery, sortOrder, showRangeTabs, activeRange]
  );

  if (totalEpisodes <= 1) return null;

  const handleToggleSortOrder = () => {
    const nextOrder = sortOrder === 'asc' ? 'desc' : 'asc';
    setSortOrder(nextOrder);
    if (showRangeTabs) {
      const nextRanges = buildEpisodeRanges(totalEpisodes, DEFAULT_EPISODE_CHUNK_SIZE, nextOrder);
      if (nextRanges.length > 0 && !searchQuery.trim()) {
        // Khi chuyển sang Mới nhất -> mở ngay cụm đầu (chứa tập cuối cùng), khi về Cũ nhất -> mở cụm chứa tập đang xem
        setActiveRangeId(
          nextOrder === 'desc'
            ? nextRanges[0].id
            : findRangeIdForEpisode(nextRanges, currentEpIndex)
        );
      }
    }
  };

  const isRoom = variant === 'room';
  const containerClass = isRoom
    ? 'bg-black/50 rounded-none md:rounded-xl border-y md:border border-gray-800 p-3 sm:p-4 md:p-5 shadow-2xl'
    : 'border-t border-gray-800 pt-6';

  const currentEpLabel = episodes[currentEpIndex]?.name;

  return (
    <div className={containerClass} data-testid="episode-selector">
      {/* Header: Tiêu đề + Tổng số tập + Công cụ Tìm nhanh & Đảo thứ tự */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3 md:mb-4">
        <div className="flex items-center gap-2.5 flex-wrap">
          {isRoom ? (
            <h3 className="text-sm md:text-xl font-bold text-white flex items-center gap-2">
              <span className="w-1 h-4 md:h-6 bg-[#E50914] rounded-full" />
              <span>{title}</span>
            </h3>
          ) : (
            <h3 className="text-white font-semibold text-base md:text-lg">{title}</h3>
          )}

          <span className="text-xs font-semibold text-gray-400 bg-white/5 border border-white/10 px-2 py-0.5 rounded-full">
            {totalEpisodes} tập
          </span>

          {currentEpLabel && showRangeTabs && (
            <span className="text-xs font-medium text-[#E50914] bg-[#E50914]/10 border border-[#E50914]/30 px-2 py-0.5 rounded-full">
              Đang xem: {currentEpLabel}
            </span>
          )}
        </div>

        {showTools && (
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-44 md:w-48">
              <svg
                className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-4.35-4.35M17 11A6 6 0 115 11a6 6 0 0112 0z"
                />
              </svg>
              <input
                type="text"
                inputMode="search"
                data-testid="episode-search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tập (VD: 120)..."
                aria-label="Tìm nhanh tập phim"
                className="w-full bg-[#1a1a1a] text-white placeholder-gray-500 text-base md:text-sm pl-9 pr-8 py-1.5 min-h-[38px] rounded-lg border border-white/15 focus:outline-none focus:border-[#E50914] transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  data-testid="episode-search-clear"
                  onClick={() => setSearchQuery('')}
                  aria-label="Xóa tìm kiếm tập"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white p-1"
                >
                  ✕
                </button>
              )}
            </div>

            <button
              type="button"
              data-testid="episode-sort-toggle"
              onClick={handleToggleSortOrder}
              title={sortOrder === 'asc' ? 'Đang xếp Cũ → Mới' : 'Đang xếp Mới → Cũ'}
              className="shrink-0 bg-[#1a1a1a] hover:bg-[#2a2a2a] text-gray-200 border border-white/15 px-3 py-1.5 min-h-[38px] rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
            >
              <svg className="w-3.5 h-3.5 text-[#E50914]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4"
                />
              </svg>
              <span>{sortOrder === 'desc' ? 'Mới nhất' : 'Cũ nhất'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Thanh chọn Cụm 50 Tập (1-50, 51-100, ...) — chỉ hiện khi > 50 tập và không đang tìm kiếm */}
      {showRangeTabs && !searchQuery.trim() && (
        <div
          data-testid="episode-range-tabs"
          className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-2.5 mb-2.5 border-b border-white/10"
        >
          {ranges.map((range) => {
            const isSelected = activeRange?.id === range.id;
            const containsCurrent =
              currentEpIndex >= range.startIndex && currentEpIndex <= range.endIndex;
            return (
              <button
                key={range.id}
                type="button"
                data-testid={`episode-range-tab-${range.id}`}
                onClick={() => setActiveRangeId(range.id)}
                className={`flex-none px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-[#E50914] text-white shadow-md shadow-red-900/40'
                    : containsCurrent
                    ? 'bg-white/15 text-white border border-[#E50914]/60 hover:bg-white/25'
                    : 'bg-[#1a1a1a] text-gray-400 border border-white/10 hover:bg-[#2a2a2a] hover:text-white'
                }`}
              >
                <span>{range.label}</span>
                {containsCurrent && !isSelected && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#E50914]" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Lưới Nút Chọn Tập Responsive */}
      {displayedEntries.length === 0 ? (
        <div
          data-testid="episode-search-empty"
          className="py-6 text-center text-sm text-gray-400 bg-white/[0.02] rounded-lg border border-white/5"
        >
          Không tìm thấy tập phù hợp với &ldquo;{searchQuery}&rdquo;
        </div>
      ) : (
        <div
          data-testid="episode-grid"
          className={`grid gap-2 max-h-[300px] sm:max-h-[360px] overflow-y-auto pr-0.5 ${
            isRoom
              ? 'grid-cols-5 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10'
              : 'grid-cols-5 sm:grid-cols-8 md:grid-cols-10 lg:grid-cols-12'
          }`}
        >
          {displayedEntries.map(({ ep, originalIndex }) => {
            const isActive = currentEpIndex === originalIndex;
            return (
              <button
                key={originalIndex}
                type="button"
                data-testid={`episode-btn-${originalIndex}`}
                onClick={() => onSelectEpisode(originalIndex)}
                className={`py-2 px-1 rounded text-xs sm:text-sm font-semibold transition-all truncate cursor-pointer ${
                  isActive
                    ? isRoom
                      ? 'bg-[#E50914] text-white shadow-lg shadow-red-900/50'
                      : 'bg-[#E50914] text-white'
                    : isRoom
                    ? 'bg-gray-800 text-gray-300 hover:bg-gray-600 hover:text-white'
                    : 'bg-[#1a1a1a] text-gray-400 hover:bg-[#333] hover:text-white'
                }`}
              >
                {ep.name}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default EpisodeSelector;
