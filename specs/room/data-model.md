# Mô hình Dữ liệu Module Room (Room Data Model)

## Cấu trúc In-Memory (Trên RAM)

Module Room quản lý trạng thái hoàn toàn trên bộ nhớ của Node.js thông qua file `socketHandler.ts`. Dữ liệu KHÔNG được lưu xuống MongoDB.

### 1. `activeRooms`
Một object dictionary ánh xạ `roomId` (String) sang một `RoomObject`.

**Schema của RoomObject:**
*   `hostId` (String): ID socket của Host hiện tại.
*   `hostName` (String): Tên hiển thị hoặc username của Host.
*   `hostAvatar` (String): URL ảnh đại diện của Host.
*   `movieName` (String): Tên phim đang chiếu.
*   `movieSlug` (String): Slug định danh duy nhất của phim.
*   `moviePoster` (String): URL poster của phim.
*   `movieCategories` (Mảng String): Các thể loại của phim.
*   `movieCountry` (Mảng String): Quốc gia sản xuất phim.
*   `isPrivate` (Boolean): True nếu phòng yêu cầu mật khẩu.
*   `password` (String): Mật khẩu dạng text (nếu là phòng private).
*   `clients` (Mảng ClientObject): Danh sách user đang ở trong phòng. Tối đa 5.
*   `createdAt` (Date): Thời điểm phòng được tạo.
*   `currentEpIndex` (Number): Index của tập phim hiện tại.
*   `currentServerIndex` (Number): Index của server chiếu phim hiện tại.
*   `playbackState` (Object): `{ currentTime: Number, isPlaying: Boolean, updatedAt: Number }` — trạng thái phát hiện tại của phòng để đồng bộ cho người vào sau / F5.
*   `chatHistory` (Mảng ChatMessageObject): Ring-buffer lưu tối đa 50 tin nhắn gần nhất trên RAM, tự giải phóng khi phòng đóng.

**Schema của ClientObject:**
*   `id` (String): Socket ID.
*   `username` (String, optional): Username đăng ký (nếu có đăng nhập).
*   `displayName` (String): Tên hiển thị của user.
*   `avatarUrl` (String): URL ảnh đại diện.

### 2. `soloWatchers`
Một object dictionary ánh xạ `socket.id` (String) sang một `SoloWatcherObject`. Dùng chủ yếu cho Admin xem thống kê.

**Schema của SoloWatcherObject:**
*   `movieSlug` (String): Phim mà người đó đang xem một mình.

### 3. `userSocketMap`
Một object dictionary ánh xạ `username` (String) sang `socket.id` (String).
*   **Mục đích:** Bắt buộc áp dụng quy tắc 1-kèm-1 giữa tài khoản (username) và kết nối socket trên toàn hệ thống để chống đăng nhập trùng lặp nhiều tab.

## Bộ nhớ Cache (Caches)

### `publicBlacklistCache` (trong `roomController.ts`)
Bộ nhớ cache tạm thời giúp backend không phải query MongoDB mỗi khi có người refresh trang danh sách phòng.
*   `data`: Một object chứa các mảng slug (`movieSlugs`, `categorySlugs`, `countrySlugs`).
*   `expiry`: Timestamp (Number) đánh dấu lúc cache hết hạn (TTL là 5 phút).
