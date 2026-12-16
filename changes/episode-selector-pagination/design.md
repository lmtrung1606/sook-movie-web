# Thiết kế Kỹ thuật (`episode-selector-pagination`)

## Kiến trúc
1. `frontend/src/utils/episodeSelectorCore.js`:
   - `DEFAULT_EPISODE_CHUNK_SIZE = 50`
   - `EPISODE_SEARCH_THRESHOLD = 24`
   - `EPISODE_RANGE_THRESHOLD = 50`
   - `buildEpisodeRanges(totalEpisodes, chunkSize = 50, sortOrder = 'asc')`: trả về mảng `{ id, startIndex, endIndex, label }` (`1–50`, `51–100`...).
   - `findRangeIdForEpisode(ranges, epIndex)`: tìm `range.id` chứa `epIndex`.
   - `filterAndSortEpisodes(episodes, { query, sortOrder, activeRange })`: trả về mảng `{ ep, originalIndex }`.
     - Khi `query.trim()` có nội dung: lọc trên toàn bộ `episodes` (match `ep.name`, `ep.slug`, hoặc `String(originalIndex + 1)`), sắp xếp theo `sortOrder`.
     - Khi `query.trim()` rỗng: nếu có `activeRange`, chỉ lấy slice `[startIndex..endIndex]` và đảo ngược nếu `sortOrder === 'desc'`.
2. `frontend/src/components/EpisodeSelector.jsx`:
   - Props: `{ episodes, currentEpIndex, onSelectEpisode, title = 'Danh sách tập', variant = 'watch' }`.
   - Khi `episodes.length <= 1` return `null`.
   - Lưu `activeRangeId` trong state, tự sync `activeRangeId` theo `currentEpIndex` mỗi khi `currentEpIndex` hoặc `episodes` đổi.
   - Khi bấm nút đảo thứ tự (`asc` ↔ `desc`): chuyển `sortOrder`, nếu chưa tìm kiếm thì tự chọn cụm đầu danh sách đã đảo (ví dụ cụm mới nhất khi chuyển sang `desc`).
