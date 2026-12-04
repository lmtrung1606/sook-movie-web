# Thiết kế Kỹ thuật (Technical Design)

## 1. Kiến trúc Backend (`backend/`)
1. **Bảo vệ Socket.IO & Tiến trình (`server.ts`, `socketHandler.ts`):**
   - Cấu hình `maxHttpBufferSize: 100 * 1024` (100 KB) cho `new Server(...)` tại `server.ts`, bổ sung log bảo vệ cho `process.on('unhandledRejection')` và `process.on('uncaughtException')`.
   - Mọi handler trong `socketHandler.ts` được bọc `try/catch` và kiểm tra kiểu dữ liệu đầu vào (`data && typeof data === 'object'` cho `join-room` và `chat-message`, `typeof movieSlug === 'string'` cho `join-solo-watch`, kiểm tra kiểu `number` hữu hạn cho `play`, `seek`, `change-episode`, `change-server`).
   - Thiết lập bộ đếm cửa sổ trượt nhẹ theo từng kết nối `socketRateState` (dọn dẹp khi `disconnect`):
     - `chat-message`: tối đa 5 tin / 5000ms, cắt `text` tối đa 500 ký tự.
     - `reaction`: tối đa 5 lần / 1000ms.
     - `playback` (`play`, `pause`, `seek`, `change-episode`, `change-server`): tối đa 10 sự kiện / 1000ms.
2. **Kênh Real-time cho Sảnh chờ (`socketHandler.ts`):**
   - Hỗ trợ `socket.on('join-lobby')` -> `socket.join('lobby')` và `socket.on('leave-lobby')` -> `socket.leave('lobby')`.
   - Hàm `scheduleLobbyUpdate()` dùng `setTimeout` throttle `500ms` để phát `io.to('lobby').emit('lobby-updated')` mỗi khi phòng công khai (`!room.isPrivate`) được tạo, thay đổi số người/host, bị xóa khi hết người, hoặc bị Admin ép đóng (`forceCloseRoom`).
3. **Hợp nhất Cache Blacklist (`services/blacklistService.ts`, `controllers/adminController.ts`):**
   - Thêm hàm `invalidateGlobalBlacklistCache()` trong `blacklistService.ts`.
   - Xóa biến `publicBlacklistCache` trùng lặp trong `adminController.ts`, chuyển `getPublicBlacklist`, `addToBlacklist`, `removeFromBlacklist` sang gọi chung `getGlobalBlacklist()` và `invalidateGlobalBlacklistCache()`.
4. **Tối ưu DB Sync History & Rate Limiter (`controllers/authController.ts`, `middleware/rateLimiter.ts`):**
   - Trong `syncHistory`: dùng `User.findById(req.user.id).select('watchHistory')` thay vì tải toàn bộ các trường không liên quan.
   - Trong `rateLimiter.ts`: nâng `apiLimiter` từ `100` lên `300` requests / 15 phút trên production.

## 2. Kiến trúc Frontend (`frontend/src/`)
1. **Lobby Socket Push (`pages/Lobby.jsx`):**
   - Gỡ bỏ `setInterval(..., 5000)`.
   - Khi mount: gọi `fetchRooms()` 1 lần, gọi `socket.connect()`, emit `join-lobby` (cả khi `connect` lại), lắng nghe `lobby-updated` để gọi `fetchRooms()` nếu `!document.hidden`, và đồng bộ lại khi `visibilitychange` chuyển sang hiển thị. Thêm nút "Làm mới" thủ công. Khi unmount: `leave-lobby` và `socket.disconnect()`.
2. **Đồng bộ Lịch sử Xem Thông minh (`pages/Watch.jsx`, `context/AuthContext.jsx`):**
   - Lưu `localStorage` mỗi `10s` khi video đang chạy.
   - Đồng bộ API `POST /api/auth/history` mỗi `60s` chỉ khi `!video.paused` và `Math.abs(time - lastSyncedTimeRef.current) >= 15`.
   - Đồng bộ ngay khi `onPause` (nếu lệch `>= 5s`), khi chuyển tập/unmount, và khi `visibilitychange === 'hidden'` / `pagehide` bằng `fetch(..., { method: 'POST', credentials: 'include', keepalive: true })`.
   - `AuthContext.syncWatchHistory(movieData, { silent = false })`: khi `silent: true`, không gọi `setUser()` để tránh re-render toàn ứng dụng trong lúc xem phim.
3. **Cache Blacklist Dùng chung & Loại bỏ Request Thừa:**
   - `utils/blacklistHelper.js`: chuẩn hóa hàm `fetchBlacklistWithCache(userId)` lưu `localStorage` theo key `sook_blacklist_cache_${userId || 'guest'}` (TTL 5 phút), dùng chung cho `Home.jsx`, `Filter.jsx`, `MovieDetail.jsx`, `Watch.jsx`.
   - `MovieDetail.jsx`: xóa `apiClient.get('/api/users/profile')` (404).
   - `Home.jsx` & `SidebarLeaderboard.jsx`: truyền prop `movies={filteredHomeData.trending.slice(0, 10)}` và `externalLoading={loading}` xuống `SidebarLeaderboard`; lưu cache `sessionStorage` (TTL 3 phút) cho dữ liệu trang chủ và bộ lọc thể loại/quốc gia.
   - `VideoPlayer.jsx`: debounce `250ms` cho `socket.emit('seek', newTime)` khi nhấn giữ phím mũi tên.
   - `App.jsx` & `Admin.jsx`: tắt interval polling của `App.jsx` khi `maintenance.enabled === true` (để `Maintenance.jsx` đảm nhiệm duy nhất bộ đếm 30s); bỏ qua `fetchStats` trong `Admin.jsx` khi `document.hidden`.
