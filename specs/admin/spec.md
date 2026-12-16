# Đặc tả Module Admin (Admin Module Specification)

## 1. Mục đích Module
Module Admin cung cấp công cụ kiểm duyệt và phân tích thống kê cho chủ sở hữu nền tảng. Nó xử lý việc bật/tắt bảo trì server, kiểm duyệt người dùng, quản lý Blacklist toàn cục/cá nhân, và ép đóng các phòng đang hoạt động.

## 2. Vai trò và Quyền hạn (Actors and Permissions)
*   **Admin:** Diễn viên duy nhất cho module này. Được xác thực qua một bộ thông tin độc nhất (`ADMIN_USERNAME` và `ADMIN_PASSWORD` từ `.env`), hoàn toàn tách biệt với mảng User thông thường.
*   **User:** Đối tượng bị tác động bởi Admin (có thể bị xóa, bị kick khỏi phòng, hoặc bị áp dụng blacklist cá nhân).

## 3. Tiền điều kiện (Preconditions)
*   Admin phải đăng nhập để nhận được cookie `admin_token` (loại HttpOnly).
*   Middleware `adminAuthMiddleware` phải giải mã thành công token này cho các route được bảo vệ.

## 4. Luật Nghiệp vụ (Business Rules)
*   **Luật 1 (Cách ly):** Các session của Admin được cách ly hoàn toàn khỏi session của User. Token của Admin không thể truy cập route của User, và ngược lại.
*   **Luật 2 (Bảo trì):** Khi chế độ Bảo trì đang BẬT, không user nào có thể tham gia phòng hoặc dùng REST API (bị chặn bởi `maintenanceMiddleware.ts`), nhưng API của Admin vẫn hoạt động bình thường.
*   **Luật 3 (Cache Blacklist):** Blacklist Toàn cục phải được cache trên RAM trong 5 phút để giảm tải database, và bắt buộc phải xóa cache ngay lập tức mỗi khi Admin thay đổi blacklist.
*   **Luật 4 (Ép đóng):** Khi Admin ép đóng (force-close) một phòng, tất cả user trong phòng đó phải nhận được thông báo qua Socket trước khi bị ngắt kết nối.

## 5. Yêu cầu Hệ thống (Requirements)

### Xác thực (Authentication)
*   **REQ-ADMIN-001:** GIVEN thông tin hợp lệ WHEN admin đăng nhập THEN hệ thống SHALL trả về 200 OK VÀ set một HttpOnly cookie chứa JWT.
*   **REQ-ADMIN-002:** GIVEN token bị sai hoặc không có WHEN gọi vào route admin THEN hệ thống SHALL trả về 401 Unauthorized hoặc 403 Forbidden.

### Chế độ Bảo trì (Maintenance Mode)
*   **REQ-ADMIN-003:** GIVEN admin đã xác thực WHEN họ bật chế độ bảo trì THEN hệ thống SHALL chặn các request API của user gửi lên sau đó VÀ SHALL broadcast trạng thái bảo trì cho toàn bộ các socket đang kết nối.
*   **REQ-ADMIN-004:** GIVEN admin đã xác thực WHEN họ tắt chế độ bảo trì THEN hệ thống SHALL cho phép user gửi request API VÀ SHALL broadcast trạng thái mới.

### Kiểm duyệt (Moderation)
*   **REQ-ADMIN-005:** GIVEN admin đã xác thực WHEN họ xóa một user THEN hệ thống SHALL xóa hẳn user đó khỏi database.
*   **REQ-ADMIN-006:** GIVEN admin đã xác thực WHEN họ ép đóng một phòng THEN hệ thống SHALL gửi event `room-closed` cho user trong phòng VÀ xóa phòng đó khỏi RAM.

### Danh sách chặn (Blacklisting)
*   **REQ-ADMIN-007:** GIVEN admin đã xác thực WHEN họ thêm một phim vào Blacklist toàn cục THEN hệ thống SHALL lưu vào database VÀ xóa bộ nhớ cache của public blacklist.
*   **REQ-ADMIN-008:** GIVEN admin đã xác thực WHEN họ thêm một slug vào Blacklist cá nhân của một user THEN hệ thống SHALL cập nhật trường `personalBlacklist` của user đó.

### Chủ đề Lễ hội Theo mùa (Seasonal Holiday Themes)
*   **REQ-ADMIN-009 (`REQ-THEME-001`, `REQ-THEME-002`, `REQ-THEME-006`, `REQ-THEME-008`):** GIVEN admin đã xác thực WHEN họ chuyển chế độ chủ đề lễ hội (`'auto'`, `'none'`, `'christmas'`, `'new-year'`, `'lunar-tet'`, `'valentine'`, `'vn-national'`, `'mid-autumn'`, `'halloween'`) hoặc cập nhật danh sách phim ghim theo mùa (`PUT /api/admin/theme/pins`) THEN hệ thống SHALL lưu bền vững vào collection `SystemSetting`, cập nhật RAM cache, trả về trạng thái mới kèm danh sách phim ghim VÀ phát sóng tức thời sự kiện `seasonal-theme-updated` qua Socket.IO cho mọi client đang kết nối. Khi `mode === 'auto'`, hệ thống SHALL tự động kích hoạt 7 dịp lễ vàng theo múi giờ Việt Nam (`UTC+7`): Giáng Sinh (`15/12 – 26/12`), Giao Thừa & Năm Mới (`28/12 – 03/01`), Tết Nguyên Đán (`[-7, +6]` quanh Mùng 1 Tết `2025–2036`), Valentine (`12/02 – 15/02`), Đại Lễ 30/04–01/05 & Quốc Khánh 02/09 (`28/04 – 02/05` & `31/08 – 03/09`), Tết Trung Thu (`[-3, +1]` quanh Rằm `15/08 Âm lịch` `2025–2036`), và Halloween (`25/10 – 01/11`).
