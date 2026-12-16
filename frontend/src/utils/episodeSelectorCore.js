/**
 * Core logic cho Bộ chọn Tập phim Dài tập (Range Chunking + Quick Search + Sort Order).
 * Refs: REQ-EP-001, REQ-EP-002, REQ-EP-003
 */

export const DEFAULT_EPISODE_CHUNK_SIZE = 50;
export const EPISODE_SEARCH_THRESHOLD = 24;
export const EPISODE_RANGE_THRESHOLD = 50;

const normalizeText = (value) => {
  if (value === null || value === undefined) return '';
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
};

/**
 * Chia danh sách tập thành các cụm (mặc định 50 tập/cụm).
 */
export const buildEpisodeRanges = (
  totalEpisodes,
  chunkSize = DEFAULT_EPISODE_CHUNK_SIZE,
  sortOrder = 'asc'
) => {
  const total = Number.isFinite(totalEpisodes) && totalEpisodes > 0 ? Math.floor(totalEpisodes) : 0;
  const size = Number.isFinite(chunkSize) && chunkSize > 0 ? Math.floor(chunkSize) : DEFAULT_EPISODE_CHUNK_SIZE;
  if (total === 0) return [];

  const ranges = [];
  for (let start = 0; start < total; start += size) {
    const end = Math.min(total - 1, start + size - 1);
    ranges.push({
      id: `${start}-${end}`,
      startIndex: start,
      endIndex: end,
      label: `${start + 1}–${end + 1}`,
    });
  }

  return sortOrder === 'desc' ? ranges.reverse() : ranges;
};

/**
 * Tìm range.id chứa tập phim tại epIndex.
 */
export const findRangeIdForEpisode = (ranges, epIndex) => {
  if (!Array.isArray(ranges) || ranges.length === 0) return null;
  const idx = Number.isFinite(epIndex) ? Math.floor(epIndex) : 0;
  const matched = ranges.find((r) => idx >= r.startIndex && idx <= r.endIndex);
  return matched ? matched.id : ranges[0].id;
};

/**
 * Lọc theo từ khóa tìm kiếm (trên toàn bộ tập) hoặc lấy theo cụm đang chọn, sau đó sắp xếp asc/desc.
 * Luôn trả về { ep, originalIndex } để đảm bảo click chọn đúng tập gốc trên server.
 */
export const filterAndSortEpisodes = (
  episodes,
  { query = '', sortOrder = 'asc', activeRange = null } = {}
) => {
  if (!Array.isArray(episodes) || episodes.length === 0) return [];

  const normalizedQuery = normalizeText(query);
  let entries;

  if (normalizedQuery) {
    entries = [];
    for (let i = 0; i < episodes.length; i += 1) {
      const ep = episodes[i];
      const epName = normalizeText(ep?.name);
      const epSlug = normalizeText(ep?.slug);
      const orderNum = String(i + 1);
      if (
        epName.includes(normalizedQuery) ||
        epSlug.includes(normalizedQuery) ||
        orderNum === normalizedQuery ||
        orderNum.includes(normalizedQuery)
      ) {
        entries.push({ ep, originalIndex: i });
      }
    }
  } else if (activeRange && Number.isFinite(activeRange.startIndex) && Number.isFinite(activeRange.endIndex)) {
    const start = Math.max(0, activeRange.startIndex);
    const end = Math.min(episodes.length - 1, activeRange.endIndex);
    entries = [];
    for (let i = start; i <= end; i += 1) {
      entries.push({ ep: episodes[i], originalIndex: i });
    }
  } else {
    entries = episodes.map((ep, idx) => ({ ep, originalIndex: idx }));
  }

  if (sortOrder === 'desc') {
    return entries.slice().reverse();
  }
  return entries;
};
