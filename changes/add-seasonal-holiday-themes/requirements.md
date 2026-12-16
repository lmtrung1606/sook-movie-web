# Yêu cầu Nghiệp vụ & Kỹ thuật (Requirements): Seasonal Holiday Theme Engine

* **REQ-THEME-001 (Quản Trị Chủ Đề Lễ Hội Từ Admin & Lưu Trữ Bền Vững):**
  * **GIVEN** Admin đã đăng nhập hợp lệ vào Admin Dashboard
  * **WHEN** Admin gửi `PUT /api/admin/theme` với `mode` thuộc `['auto', 'none', 'christmas', 'new-year', 'lunar-tet']`
  * **THEN** hệ thống **SHALL** lưu cấu hình vào MongoDB (`SystemSetting`), cập nhật RAM Cache, phát sự kiện Socket.IO `seasonal-theme-updated` tới toàn bộ client đang kết nối, và từ chối `401/403` nếu không có phiên Admin hoặc `400` nếu `mode` không hợp lệ.

* **REQ-THEME-002 (Tự Động Kích Hoạt Theo Lịch Dương & Âm Lịch Việt Nam Khi Ở Chế Độ `auto`):**
  * **GIVEN** cấu hình hệ thống đang ở chế độ `mode = 'auto'`
  * **WHEN** xác định `effectiveTheme` theo múi giờ Việt Nam (`UTC+7`)
  * **THEN** hệ thống **SHALL** trả về:
    1. `'christmas'` từ ngày `15/12` đến hết ngày `26/12`.
    2. `'new-year'` từ ngày `28/12` đến hết ngày `03/01`.
    3. `'lunar-tet'` từ `7 ngày trước Mùng 1 Tết Âm lịch (23 tháng Chạp)` đến hết `Mùng 7 Tết Âm lịch` (`+6 ngày`).
    4. `'none'` vào các ngày còn lại trong năm.

* **REQ-THEME-003 (Bảo Vệ Hiệu Năng Phát Video `Zero Video Lag`):**
  * **GIVEN** một chủ đề lễ hội đang hoạt động (`effectiveTheme !== 'none'`)
  * **WHEN** người dùng truy cập vào trang xem phim `/watch/:slug`, phòng xem chung `/room/:roomId`, trang quản trị `/admin*`, ẩn tab trình duyệt, hoặc bật `prefers-reduced-motion`
  * **THEN** lớp hiệu ứng hạt rơi `<canvas>` **SHALL** tự động ngắt hoàn toàn (`0` vòng lặp `requestAnimationFrame`).

* **REQ-THEME-004 (Thiết Kế Thuần Vector SVG Sang Trọng & Giữ Gọn `<Navbar />`):**
  * **GIVEN** các thành phần giao diện theo mùa trên `Navbar`, `Home`, `Lobby`, `ChatBox`, và `Admin`
  * **WHEN** hiển thị cho người dùng
  * **THEN** hệ thống **SHALL** dùng 100% biểu tượng Vector SVG thiết kế riêng (không dùng emoji Unicode như `❄️ 🎄 🎁 ❤️`) VÀ **SHALL NOT** thêm nút bật/tắt hiệu ứng trên `<Navbar />`.

* **REQ-THEME-005 (Đồng Bộ Cảm Xúc Vector Theo Mùa Trong Phòng Xem Chung):**
  * **GIVEN** các thành viên đang ở trong Phòng Xem Chung (`Room.jsx` / `ChatBox.jsx`)
  * **WHEN** một thành viên bấm gửi cảm xúc (`reaction` với `kind` hợp lệ thuộc danh sách trắng `['heart', 'crystal', 'star', 'firework', 'envelope', 'blossom']`)
  * **THEN** Server **SHALL** kiểm tra giới hạn tốc độ (`5 lần/giây`), chuẩn hóa `kind` (mặc định `'heart'` nếu bỏ trống để tương thích ngược) và phát tới các thành viên trong phòng để hiển thị icon Vector SVG tương ứng bay lên.
