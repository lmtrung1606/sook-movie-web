# Thiết kế Kỹ thuật (`sync-room-and-user-state`)

## 1. Thiết kế Phase 1 — Đồng bộ Phòng Xem Chung

### 1.1. Mô hình `RoomObject` trên RAM (`backend/socket/socketHandler.ts`)
Mở rộng cấu trúc mỗi phòng trong `activeRooms[roomId]`:
- `playbackState`: `{ currentTime: number, isPlaying: boolean, updatedAt: number }`
  - Khởi tạo: `{ currentTime: 0, isPlaying: false, updatedAt: Date.now() }`.
  - Khi nhận `play(time)`: `{ currentTime: time, isPlaying: true, updatedAt: Date.now() }`.
  - Khi nhận `pause`: nếu trước đó `isPlaying === true`, cộng dồn `currentTime += Math.max(0, (Date.now() - updatedAt) / 1000)`, đặt `isPlaying = false`, `updatedAt = Date.now()`.
  - Khi nhận `seek(time)`: cập nhật `currentTime = time`, `updatedAt = Date.now()` (giữ nguyên `isPlaying`).
  - Khi nhận `change-episode`: reset `{ currentTime: 0, isPlaying: false, updatedAt: Date.now() }`.
  - Khi nhận `change-server`: nếu payload object có `currentTime` hợp lệ thì gán `currentTime`, ngược lại reset `0`; đặt `isPlaying = false`, `updatedAt = Date.now()`.
- `chatHistory`: mảng tối đa `50` phần tử `{ id: string, senderUsername: string, senderId: string, avatarUrl: string, text: string, gifUrl: string | null, timestamp: Date }`. Khi `chatHistory.length > 50` thì `chatHistory.shift()`.
- Mở rộng Callback của `join-room` (giữ nguyên toàn bộ trường cũ):
  ```json
  {
    "success": true,
    "isHost": false,
    "message": "Tham gia phòng thành công!",
    "currentEpIndex": 0,
    "currentServerIndex": 0,
    "currentTime": 716.4,
    "isPlaying": true,
    "aiDubbing": null,
    "movie": {
      "slug": "luu-thuy-dieu-dieu",
      "name": "Lưu Thủy Điều Điều",
      "poster": "https://...",
      "categories": [],
      "country": []
    },
    "chatHistory": []
  }
  ```
- Sự kiện đồng bộ chính xác từ Host:
  - Khi Guest mới join (`user-joined` gửi `newSocketId` tới phòng), Host hiện tại đọc trực tiếp `roomVideoRef.current` (nếu sẵn sàng) và gửi `sync-playback-state` `{ targetSocketId, currentTime, isPlaying }`.
  - Server kiểm tra người gửi đúng là `room.hostId` (hoặc thành viên hợp lệ trong cùng phòng), cập nhật lại `room.playbackState` chuẩn xác và chuyển tiếp `sync-playback-state` riêng cho `targetSocketId` (`io.to(targetSocketId).emit('sync-playback-state', ...)`).

### 1.2. Frontend `Room.jsx`, `VideoPlayer.jsx` & `ChatBox.jsx`
- `Room.jsx`:
  - Lưu `effectiveSlug = slug || roomMovieMeta?.slug || ''` để tự động fetch phim từ `phimapi.com` ngay cả khi mở URL ngắn `/room/:roomId`.
  - Nhận `response.currentTime`, `response.isPlaying`, `response.chatHistory` từ `join-room` và lắng nghe thêm `sync-playback-state` để cập nhật `pendingSeekTimeRef` + `initialSyncEvent`.
- `VideoPlayer.jsx`:
  - Nhận prop `remoteSyncState` (`{ currentTime, isPlaying, seq }`).
  - Khi khôi phục trạng thái ban đầu (trong `applyPendingSeek` hoặc khi nhận `remoteSyncState`), đặt cờ bảo vệ `suppressOutboundSyncUntilRef` (trong lúc gán `video.currentTime` và `video.play()`) để các sự kiện native `onSeeked`/`onPlay`/`onPause` sinh ra do đồng bộ tự động **không emit ngược lên socket**.
  - Nếu trình duyệt chặn Autoplay có tiếng (`NotAllowedError` khi gọi `video.play()`), video vẫn nằm đúng ở `targetTime` (ví dụ `11:56`) và hiển thị nút Play cho người dùng bấm — khi người dùng bấm Play lúc này, `video.currentTime` đã là `11:56` nên không bao giờ kéo phòng về `0:00`.
- `ChatBox.jsx`:
  - Nhận prop `initialMessages` từ `Room.jsx`, map `isMe = msg.senderUsername ? msg.senderUsername === user?.username : Boolean(msg.isMe)`.

---

## 2. Thiết kế Phase 2 — Đồng bộ `watchHistory` Đa Thiết Bị & Phòng Chiếu
- **DB Schema (`backend/models/User.ts`):** Bổ sung `episodeName: { type: String, default: '' }` và `duration: { type: Number, default: 0 }` vào `watchHistory`.
- **Controller (`backend/controllers/authController.ts`):** Trong `syncHistory`, nhận thêm `duration` và `episodeName` (validate `Number.isFinite(Number(duration)) && Number(duration) >= 0 ? Math.floor(Number(duration)) : 0`, `typeof episodeName === 'string' ? episodeName.trim().slice(0, 120) : ''`). Nếu client cũ không gửi `duration`, giữ nguyên giá trị `duration` cũ nếu cùng tập hoặc mặc định `0`.
- **Frontend (`AuthContext.jsx`, `Watch.jsx`, `Room.jsx`, `Home.jsx`, `MovieCarousel.jsx`):**
  - Thêm helper dùng chung `frontend/src/utils/watchHistoryHelper.js` để chuẩn hóa đọc/ghi local + merge DB (`normalizeHistoryItem` đảm bảo luôn có cả `time` và `currentTime`, `duration`, `episodeName`) và tránh lặp code giữa `Watch.jsx` và `Room.jsx`.
  - Thêm `removeWatchHistoryItem(slug)` vào `AuthContext.jsx` cập nhật đồng thời `user.watchHistory`, `localStorage.user`, `localStorage.watchHistory_<username>` và gọi `DELETE /api/auth/history/:slug`.

---

## 3. Thiết kế Phase 3 — Đồng bộ Phiên Đa Tab, Hồ Sơ Cookie & `Solo Watch`
- **`backend/controllers/userController.ts` (`updateProfile`):**
  - Sanitize `displayName` (loại bỏ `< >`, giới hạn 40 ký tự) và kiểm tra `avatarUrl` hợp lệ (`https://` hoặc dữ liệu hợp lệ).
  - Sau `await user.save()`, ký lại JWT `7d` với `{ user: { id: user.id, username: user.username, displayName: user.displayName, avatarUrl: user.avatarUrl } }` và gắn lại cookie `res.cookie('token', token, getSessionCookieOptions(req))`.
- **`frontend/src/context/AuthContext.jsx` & `frontend/src/services/socket.js`:**
  - Khi mount `AuthProvider`: luôn gọi `apiClient.get('/api/auth/me')` một lần để đồng bộ phiên thực tế từ `HttpOnly` cookie (nếu 200 OK thì cập nhật `user` và `localStorage.user`; nếu 401/404 thì xóa `localStorage.user` và `setUser(null)`).
  - Lắng nghe `window.addEventListener('storage', handleStorageChange)`: khi key `'user'` thay đổi ở tab khác, cập nhật `setUser` tương ứng; nếu bị xóa (đăng xuất ở tab khác) và socket đang kết nối thì ngắt kết nối socket cũ để không giữ phiên ma.
- **`Solo Watch` (`backend/socket/socketHandler.ts` & `frontend/src/pages/Watch.jsx`):**
  - Thêm listener `socket.on('leave-solo-watch', ...)` trên Backend để xóa `soloWatchers[socket.id]` chủ động khi được gọi.
  - Trên `Watch.jsx`: gửi `join-solo-watch` trong cả lúc mount (nếu đã connected) VÀ mỗi lần `socket.on('connect')`; gửi `leave-solo-watch` khi video bắn `ended` hoặc khi tab `document.hidden && video.paused` kéo dài đủ `15 phút` (`SOLO_IDLE_TIMEOUT_MS = 15 * 60 * 1000`), và tự `join-solo-watch` lại khi `onPlay` nếu trước đó đã nhả.
