# Yêu cầu Hệ thống & Bảo mật (Requirements): Security Hardening

* **REQ-SEC-001 (Giới hạn chặt CORS Origin):**
  * **GIVEN** một request cross-origin gửi tới Backend có kèm `Origin` header
  * **WHEN** hệ thống kiểm tra quyền truy cập CORS
  * **THEN** Backend **SHALL** chỉ cho phép chính xác `https://sook-movie-web.vercel.app`, `FRONTEND_URL`, các preview URL thuộc đúng project `sook-movie-web` của chủ sở hữu (`lmtrung1606s-projects.vercel.app`), hoặc mạng nội bộ khi không ở môi trường `production`; VÀ **SHALL** từ chối mọi tên miền `.vercel.app` lạ khác.

* **REQ-SEC-002 (Xác thực JWT Cookie trên Socket.IO & Chống Mạo danh):**
  * **GIVEN** một kết nối Socket.IO gửi sự kiện `join-room` hoặc `chat-message`
  * **WHEN** server xử lý danh tính người tham gia phòng xem chung
  * **THEN** hệ thống **SHALL** giải mã và xác thực JWT từ cookie `token` trong `socket.handshake.headers.cookie`, từ chối mọi yêu cầu `join-room` không có JWT hợp lệ, VÀ gắn cứng `username` theo JWT thay vì dữ liệu `data.username` từ phía client.

* **REQ-SEC-003 (Chống XSS trên Nội dung Mô tả Phim):**
  * **GIVEN** dữ liệu `movie.content` trả về từ nguồn API bên ngoài chứa thẻ HTML
  * **WHEN** Frontend hiển thị mô tả phim trên `Watch.jsx` hoặc `MovieDetail.jsx`
  * **THEN** hệ thống **SHALL** lọc bỏ toàn bộ thẻ nguy hiểm (`<script>`, `<iframe>`, `<object>`, `<svg>`, `<style>`) cũng như mọi thuộc tính sự kiện `on*` và giao thức `javascript:` / `data:` trước khi đưa vào DOM.

* **REQ-SEC-004 (Xóa Cookie Chuẩn Cross-Site khi Logout & Chống Timing/Enumeration):**
  * **GIVEN** người dùng hoặc Admin đang đăng nhập trên môi trường HTTPS Cross-Site (`SameSite=None; Secure`)
  * **WHEN** gọi `POST /api/auth/logout` hoặc `POST /api/admin/logout`
  * **THEN** Backend **SHALL** gọi `res.clearCookie` với đầy đủ thuộc tính `{ httpOnly: true, secure: true, sameSite: 'none' }` tương ứng; đồng thời so sánh mật khẩu Admin qua băm `SHA-256` cố định 32 bytes và trả thông báo đăng nhập thất bại thống nhất để chống dò tài khoản.

* **REQ-SEC-005 (Xác thực Chính chủ cho Blacklist Cá nhân):**
  * **GIVEN** request gọi tới `/api/admin/blacklist/public` hoặc `/api/rooms`
  * **WHEN** hệ thống hợp nhất danh sách chặn cá nhân (`personalBlacklist`)
  * **THEN** hệ thống **SHALL** tự trích xuất `userId` từ JWT cookie `token` hợp lệ (nếu có) và **SHALL NOT** cho phép đọc ké `personalBlacklist` của người khác thông qua header `x-user-id` giả mạo.

* **REQ-SEC-006 (Kiểm tra Đầu vào Hồ sơ, Lịch sử & Chống Spam Chat/Reaction Socket):**
  * **GIVEN** người dùng cập nhật hồ sơ (`PUT /api/users/profile`), đồng bộ lịch sử (`POST /api/auth/history`) hoặc gửi `chat-message` / `reaction` trong phòng
  * **WHEN** dữ liệu vượt giới hạn độ dài, chứa URL giao thức độc hại (`javascript:`), `gifUrl` ngoài `*.giphy.com`, hoặc gửi vượt ngưỡng tần suất cho phép
  * **THEN** hệ thống **SHALL** từ chối (`400 Bad Request`) hoặc cắt/bỏ qua sự kiện spam để bảo vệ cơ sở dữ liệu và trình duyệt thành viên trong phòng.

* **REQ-SEC-007 (Cập nhật Bản vá Bảo mật Thư viện Phụ thuộc):**
  * **GIVEN** cây phụ thuộc `npm` của `backend` và `frontend`
  * **WHEN** thực hiện `npm audit fix` (không phá vỡ major version)
  * **THEN** các gói phụ thuộc có bản vá tương thích **SHALL** được nâng cấp an toàn và vẫn vượt qua 100% bộ kiểm thử + build production.
