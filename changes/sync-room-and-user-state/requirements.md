# Yêu cầu Nghiệp vụ (`sync-room-and-user-state`)

## Phase 1: Đồng bộ Phòng Xem Chung (Module Room)

* **REQ-ROOM-015 (Đồng bộ Trạng thái Phát cho Người vào sau & Chống Reset `0:00`):**
  * **GIVEN** phòng xem chung đang hoạt động ở tập `E`, nguồn `S`, mốc thời gian `T > 0` và trạng thái phát `isPlaying`
  * **WHEN** một thành viên mới tham gia phòng hoặc thành viên cũ tải lại trang (`join-room`)
  * **THEN** hệ thống **SHALL** trả về mốc thời gian ước lượng hiện tại (`currentTime`) cùng `isPlaying` trong callback `join-room` (và cho phép Host đồng bộ chuẩn xác qua `sync-playback-state`), trình phát của người mới **SHALL** tự tua tới mốc thời gian đó mà **KHÔNG** phát ngược sự kiện `play(0)` hoặc `seek(0)` làm giật lùi các thành viên đang xem trong phòng.

* **REQ-ROOM-016 (Khôi phục Phim từ Link Phòng Rút Gọn):**
  * **GIVEN** phòng xem chung đã tồn tại trên RAM với `movieSlug`, `movieName`, `moviePoster`
  * **WHEN** người dùng truy cập trực tiếp đường dẫn `/room/:roomId` không kèm query `?slug=`
  * **THEN** callback `join-room` **SHALL** trả về đối tượng `movie` của phòng VÀ giao diện `Room.jsx` **SHALL** tự tải danh sách tập và trình phát video của bộ phim đó.

* **REQ-ROOM-017 (Bộ đệm Lịch sử Chat trên RAM):**
  * **GIVEN** các thành viên đã gửi tin nhắn trong phòng đang hoạt động
  * **WHEN** một thành viên vào sau hoặc F5 tải lại trang
  * **THEN** hệ thống **SHALL** trả về tối đa **50 tin nhắn gần nhất** (`chatHistory`) trong callback `join-room`, hiển thị đúng phía gửi (`isMe`) theo `username`, và giải phóng toàn bộ bộ đệm này khi phòng đóng.

* **REQ-ROOM-018 (Chuẩn hóa Thông tin Sức chứa Phòng trên UI):**
  * **GIVEN** người dùng mở modal Tạo phòng xem chung tại trang chi tiết phim
  * **WHEN** modal hiển thị thông tin quy định phòng
  * **THEN** giao diện **SHALL** hiển thị chính xác *"Tối đa 5 người trong 1 phòng"* khớp với luật nghiệp vụ `specs/room/spec.md`.

---

## Phase 2: Đồng bộ Lịch sử Xem Đa Thiết Bị & Phòng Chiếu (Module Auth / Watch History)

* **REQ-AUTH-013 (Lưu `duration` & `episodeName` Đa Thiết Bị, Tương thích Ngược):**
  * **GIVEN** người dùng đã đăng nhập đồng bộ lịch sử xem qua `POST /api/auth/history`
  * **WHEN** client gửi kèm `duration` và `episodeName` (hoặc client cũ không gửi)
  * **THEN** Backend **SHALL** lưu `duration` và `episodeName` vào `User.watchHistory` (mặc định `0` và `''` nếu thiếu) VÀ mục *Tiếp Tục Xem* ở `MovieCarousel` **SHALL** hiển thị thanh tiến độ đỏ chính xác dựa trên `currentTime ?? time` và `duration` trên mọi thiết bị.

* **REQ-AUTH-014 (Đồng bộ Xóa Lịch sử Xem Toàn cục trên Client):**
  * **GIVEN** người dùng xóa một bộ phim khỏi mục *Tiếp Tục Xem* tại Trang chủ
  * **WHEN** thao tác xóa hoàn tất và người dùng điều hướng qua lại giữa các trang nội bộ (không F5)
  * **THEN** bản ghi phim đó **SHALL** bị loại bỏ đồng thời khỏi Backend DB, `localStorage` lịch sử, và `AuthContext.user.watchHistory` để không xuất hiện trở lại.

* **REQ-AUTH-015 (Lưu Lịch sử Xem trong Phòng Xem Chung):**
  * **GIVEN** người dùng đã đăng nhập đang xem phim tại `/room/:roomId` với thời lượng xem từ `10 giây` trở lên
  * **WHEN** video đang phát định kỳ, tạm dừng, ẩn tab hoặc rời phòng
  * **THEN** hệ thống **SHALL** lưu tiến độ tập và thời gian xem vào lịch sử xem cá nhân của người dùng đó (giống chế độ xem lẻ).

---

## Phase 3: Đồng bộ Phiên Đa Tab, Cookie Hồ Sơ & Solo Watch (Module User / Auth / Admin Tracking)

* **REQ-USER-006 (Cấp lại Cookie JWT khi Cập nhật Hồ sơ):**
  * **GIVEN** người dùng đã xác thực cập nhật `displayName` hoặc `avatarUrl` qua `PUT /api/users/profile`
  * **WHEN** thông tin mới được lưu vào MongoDB
  * **THEN** hệ thống **SHALL** ký lại JWT mới chứa `displayName` và `avatarUrl` vừa cập nhật và ghi đè cookie `token` để các kết nối Socket tiếp theo nhận diện đúng hồ sơ mới ngay lập tức.

* **REQ-AUTH-016 (Đồng bộ Trạng thái Phiên giữa Cookie, UI và Đa Tab):**
  * **GIVEN** người dùng mở ứng dụng trên một hoặc nhiều tab trình duyệt
  * **WHEN** ứng dụng khởi chạy (kể cả khi `localStorage.user` trống nhưng còn `HttpOnly` cookie hợp lệ) HOẶC khi một tab khác đăng nhập / cập nhật hồ sơ / đăng xuất
  * **THEN** `AuthContext` **SHALL** đối chiếu `/api/auth/me` khi khởi động và lắng nghe sự kiện `storage` để cập nhật trạng thái `user` đồng nhất trên mọi tab.

* **REQ-SOLO-001 (Bền bỉ Kết nối lại & Tự Nhả `Solo Watch` khi Kết thúc/Treo Tab):**
  * **GIVEN** người dùng đang ở trang xem lẻ `/watch/:slug`
  * **WHEN** kết nối Socket tự động kết nối lại sau sự cố mạng, HOẶC video kết thúc (`ended`), HOẶC tab bị ẩn (`document.hidden`) trong trạng thái tạm dừng liên tục quá **15 phút**
  * **THEN** hệ thống **SHALL** tự gửi lại `join-solo-watch` khi reconnect, gửi `leave-solo-watch` khi kết thúc/treo quá ngưỡng 15 phút, và tự đăng ký lại `join-solo-watch` ngay khi người dùng bấm phát tiếp.
