# Đề xuất Thay đổi: Đồng bộ Phòng Xem Chung, Lịch Sử Xem Đa Thiết Bị & Phiên Tài Khoản (`sync-room-and-user-state`)

## 1. Phát biểu Vấn đề (Problem Statement)
Qua rà soát mã nguồn và kiểm thử E2E thực tế trên 2 trình duyệt độc lập, hệ thống hiện tồn tại 3 nhóm bất đồng bộ trạng thái ảnh hưởng trực tiếp tới trải nghiệm người dùng và số liệu Admin:

1. **Phòng xem chung (`/room/:roomId`):**
   - Người vào sau (Late-Joiner) hoặc F5 tải lại trang chỉ nhận được `currentEpIndex` và `currentServerIndex`, không nhận được mốc giây hiện tại (`currentTime`) và trạng thái đang phát/tạm dừng (`isPlaying`). Video của họ đứng ở `0:00`, và ngay khi bấm Play, sự kiện `play(0)` kéo lùi toàn bộ phòng đang xem dở về `0:00`.
   - Truy cập bằng link rút gọn `/room/:roomId` (thiếu `?slug=`) làm mất khung phát video và danh sách tập dù Backend đã có sẵn `movieSlug` trong RAM.
   - Bấm F5 trong phòng làm mất toàn bộ tin nhắn chat trước đó.
   - Modal tạo phòng trên UI hiển thị *"Tối đa 3 người"* lệch với giới hạn thực tế **5 người** của hệ thống.
2. **Lịch sử xem (`watchHistory`) đa thiết bị & trong phòng chiếu:**
   - Schema MongoDB (`User.watchHistory`) thiếu `duration` và `episodeName` so với `localStorage`, làm mất thanh tiến độ màu đỏ ở mục *Tiếp Tục Xem* khi đăng nhập trên thiết bị/trình duyệt khác.
   - Xóa phim khỏi *Tiếp Tục Xem* ở `Home.jsx` không cập nhật `AuthContext.user.watchHistory`, khiến phim vừa xóa xuất hiện lại khi chuyển trang nội bộ (SPA navigation).
   - Xem chung tại `/room/:roomId` chưa lưu tiến độ vào lịch sử xem cá nhân.
3. **Phiên đăng nhập đa tab, Hồ sơ JWT Cookie & Solo Watch:**
   - Cập nhật `displayName`/`avatarUrl` tại `PUT /api/users/profile` chưa cấp lại cookie `token` mới, khiến Socket giữ thông tin cũ cho tới khi đăng xuất.
   - `AuthContext` chưa đồng bộ với `HttpOnly` cookie khi `localStorage.user` trống và chưa lắng nghe sự kiện `storage` giữa nhiều tab.
   - `Solo Watch` chưa tự gửi lại `join-solo-watch` khi Socket reconnect và chưa nhả trạng thái khi xem hết phim (`ended`) hoặc để tab ẩn tạm dừng quá 15 phút.

## 2. Mục tiêu (Goals)
- Đồng bộ tức thì mốc thời gian phát, trạng thái Play/Pause, thông tin phim (kể cả link `/room/:id` ngắn), và tối đa 50 tin nhắn gần nhất trên RAM cho mọi thành viên vào phòng hoặc F5, tuyệt đối không làm giật lùi video của phòng về `0:00`.
- Chuẩn hóa dữ liệu `watchHistory` giữa Local, Context, Phòng chiếu và MongoDB (tương thích ngược 100%).
- Đồng bộ nhất quán danh tính phiên làm việc giữa UI, Cookie, các tab trình duyệt và bộ đếm `Solo Watch`.

## 3. Phạm vi & Phi mục tiêu (Scope & Non-Goals)
- **Trong phạm vi:** Backend (`socketHandler.ts`, `User.ts`, `authController.ts`, `userController.ts`), Frontend (`Room.jsx`, `VideoPlayer.jsx`, `ChatBox.jsx`, `MovieDetail.jsx`, `Watch.jsx`, `Home.jsx`, `MovieCarousel.jsx`, `AuthContext.jsx`), cập nhật `specs/`, và bộ kiểm thử tự động + E2E qua 3 Phase.
- **Ngoài phạm vi (Non-Goals):** Không thêm thư viện ngoài mới; không lưu tin nhắn chat phòng xuống MongoDB (chỉ giữ ring-buffer trên RAM theo vòng đời phòng).
