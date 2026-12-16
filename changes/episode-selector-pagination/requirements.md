# Yêu cầu Nghiệp vụ (`episode-selector-pagination`)

* **REQ-EP-001 (Phân cụm Dải 50 Tập & Tự động Mở Cụm Đang Xem):**
  * **GIVEN** phim có tổng số tập `> 50`
  * **WHEN** hiển thị `EpisodeSelector` hoặc khi `currentEpIndex` / server thay đổi
  * **THEN** hệ thống **SHALL** chia danh sách thành các cụm 50 tập (`1–50`, `51–100`, ...), chỉ render các tập thuộc cụm đang chọn (tối đa 50 nút/lần), và tự động chọn đúng cụm chứa `currentEpIndex`.
* **REQ-EP-002 (Giữ Giao diện Tối giản với Phim Ngắn):**
  * **GIVEN** phim có `<= 50` tập (và `<= 24` tập)
  * **WHEN** hiển thị `EpisodeSelector`
  * **THEN** hệ thống **SHALL** ẩn thanh tab dải tập (và ẩn thanh tìm kiếm nếu `<= 24` tập) để giữ giao diện gọn gàng.
* **REQ-EP-003 (Tìm Nhanh Tập & Đảo Thứ Tự Mới nhất ↔ Cũ nhất):**
  * **GIVEN** phim có `> 24` tập
  * **WHEN** người dùng nhập từ khóa/số tập vào ô tìm kiếm hoặc bấm nút đảo chiều sắp xếp (`Cũ nhất` / `Mới nhất`)
  * **THEN** ô tìm kiếm **SHALL** dùng cỡ chữ tối thiểu `16px` (`text-base md:text-sm`) chống auto-zoom iOS, lọc tức thì trên toàn bộ các cụm theo `name`, `slug` hoặc số thứ tự tập; nút đảo chiều **SHALL** đảo thứ tự tập/cụm tương ứng và vẫn gọi `onSelectEpisode(originalIndex)` chính xác theo index gốc của server.
* **REQ-EP-004 (Dùng chung & Responsive cho cả Watch và Room):**
  * **GIVEN** trang Xem lẻ (`/watch/:slug`) hoặc Phòng xem chung (`/room/:roomId`)
  * **WHEN** hiển thị trên Mobile (`360px–440px`) hoặc Desktop
  * **THEN** cả hai trang **SHALL** dùng chung `EpisodeSelector` dạng lưới responsive (`grid-cols-5` trên Mobile trở lên), không còn hàng vuốt ngang dài vô tận trên Mobile ở `Room.jsx`.
