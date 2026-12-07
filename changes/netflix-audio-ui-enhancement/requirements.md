# Yêu cầu Giao diện & Trải nghiệm (Requirements): Netflix Cinema Audio UI

* **REQ-UI-NFX-001 (Bảng màu & Bề mặt Chuẩn Netflix Obsidian):**
  * **GIVEN** người dùng mở trang Xem phim (`Watch.jsx`) hoặc Phòng xem chung (`Room.jsx`)
  * **WHEN** hiển thị bảng `AI Thuyết Minh Tự Động`
  * **THEN** giao diện **SHALL** sử dụng nền tối điện ảnh (`#181818`, viền mảnh `white/10`), nút kích hoạt chính dạng chuẩn Netflix (`bg-white text-[#141414]` khi chưa có bản lồng tiếng gốc, xám khói dịu khi đã có bản gốc, và đỏ `#E50914` kèm sóng âm chuyển động khi đang bật AI).

* **REQ-UI-NFX-002 (Hệ thống Biểu tượng Vector SVG Đơn sắc):**
  * **GIVEN** toàn bộ nút bấm và nhãn trạng thái trong `AIVoiceoverPanel.jsx` và cụm `Nguồn Phát Âm Thanh`
  * **WHEN** render trên mọi hệ điều hành (Windows, macOS, Android, iOS)
  * **THEN** giao diện **SHALL** dùng icon SVG vector sắc nét đồng nhất thay vì emoji hệ điều hành.

* **REQ-UI-NFX-003 (Đồng bộ Cụm Nguồn Phát & Segmented Control Ưu Tiên Âm Thanh):**
  * **GIVEN** danh sách `Nguồn Phát Âm Thanh` và bộ chọn `Tự động ưu tiên` bên dưới trình phát video
  * **WHEN** người dùng quan sát và chuyển đổi nguồn phát
  * **THEN** bộ chọn `Tự động ưu tiên` **SHALL** hiển thị dạng thanh Segmented Control phẳng liền khối và các nút Server đồng bộ phong cách trắng/đen/đỏ thương hiệu Netflix.

* **REQ-UI-NFX-004 (Thanh Điều Hướng Dùng Chung `<Navbar />` Trên Trang Poster Phim `MovieDetail`):**
  * **GIVEN** người dùng đang đứng ở Trang Poster Phim (`/movie/:slug`) hoặc Trang Chủ (`/`)
  * **WHEN** người dùng thao tác với cụm điều hướng trên cùng (chọn Dropdown `Trang Chủ / Thể loại / Quốc gia`, bấm `Thuyết Minh`, bấm `Lọc Nâng Cao`, gõ `Tìm kiếm phim...` có gợi ý tự động lọc Blacklist, vào `Sảnh Chờ`, xem `Profile` hoặc `Đăng xuất`)
  * **THEN** toàn bộ các chức năng **SHALL** hiển thị và hoạt động đồng nhất 100% như ở Trang Chủ (kể cả khi bấm chọn lại chính mục `Trang Chủ` từ trong Dropdown trên trang `/movie/:slug`).

* **REQ-UI-NFX-005 (Giao Diện Trung Tâm Trang Sảnh Chờ `Lobby.jsx` Chuẩn Netflix Cinema):**
  * **GIVEN** người dùng truy cập Trang Sảnh Chờ Xem Chung (`/lobby`)
  * **WHEN** hiển thị thanh tiêu đề, cụm tìm kiếm phòng, trạng thái chờ tải, khung trống (chưa có phòng / không khớp tìm kiếm) hoặc lưới thẻ phòng đang mở
  * **THEN** giao diện **SHALL** đồng bộ bảng màu Netflix Obsidian (`#181818`, viền `white/10`, điểm nhấn `#E50914`, nút CTA chính `bg-white text-[#141414]`), dùng 100% Vector SVG thay cho emoji `🎬`, hỗ trợ Skeleton Shimmer khi tải và bảo toàn toàn bộ cơ chế đồng bộ Socket `lobby-updated`.
