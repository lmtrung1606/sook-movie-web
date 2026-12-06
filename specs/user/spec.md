# Đặc tả Module User (User Module Specification)

## 1. Mục đích Module
Module User quản lý các tính năng cá nhân hóa, cụ thể là thông tin hồ sơ hiển thị (profile) của người dùng và bộ sưu tập phim yêu thích của họ.

## 2. Vai trò và Quyền hạn (Actors and Permissions)
*   **Người dùng đã đăng ký:** Có thể tự cập nhật hồ sơ cá nhân và quản lý danh sách yêu thích của mình.
*   **Admin:** Không thể trực tiếp sửa danh sách yêu thích hay profile của một người dùng thông qua các API tiêu chuẩn, nhưng có quyền xóa hoàn toàn tài khoản đó qua Module Admin.

## 3. Tiền điều kiện (Preconditions)
*   Người dùng phải được xác thực thông qua một token JWT hợp lệ.

## 4. Luật Nghiệp vụ (Business Rules)
*   **Luật 1 (Tính toàn vẹn Dữ liệu):** Khi thêm một phim vào danh sách yêu thích, hệ thống phải đảm bảo bộ phim đó chưa từng tồn tại trong danh sách (tính lũy đẳng - idempotency).
*   **Luật 2 (Độc lập Hồ sơ):** Tên hiển thị (`displayName`) chỉ dùng cho mục đích giao diện UI (ví dụ: hiển thị trong chat, tên trong phòng) và hoàn toàn độc lập với tên đăng nhập (`username`).

## 5. Yêu cầu Hệ thống (Requirements)

### Quản lý Hồ sơ (Profile Management)
*   **REQ-USER-001:** GIVEN một user đã xác thực WHEN họ gửi dữ liệu hồ sơ mới lên THEN hệ thống SHALL cập nhật `displayName` và/hoặc `avatarUrl` trong database VÀ trả về thông tin hồ sơ mới.
*   **REQ-USER-006 (Làm mới Cookie JWT khi Cập nhật Hồ sơ):** GIVEN một user đã xác thực cập nhật hồ sơ thành công qua `PUT /api/users/profile` WHEN dữ liệu mới đã được lưu THEN hệ thống SHALL cấp lại cookie `token` JWT chứa `displayName` và `avatarUrl` mới (bảo toàn thời hạn `rememberMe` hiện có) để các phiên Socket tiếp theo nhận diện ngay lập tức.

### Quản lý Yêu thích (Favorites Management)
*   **REQ-USER-002:** GIVEN một user đã xác thực WHEN họ thêm phim mới vào mục yêu thích THEN hệ thống SHALL nhét nó vào đuôi mảng `favorites`.
*   **REQ-USER-003:** GIVEN một user đã xác thực WHEN họ cố gắng thêm một phim ĐÃ CÓ trong danh sách THEN hệ thống SHALL trả về lỗi 409 Conflict.
*   **REQ-USER-004:** GIVEN một user đã xác thực WHEN họ xóa một phim khỏi danh sách yêu thích bằng slug THEN hệ thống SHALL loại bỏ object tương ứng khỏi mảng.
*   **REQ-USER-005:** GIVEN một user đã xác thực WHEN họ cố gắng xóa một phim KHÔNG TỒN TẠI trong danh sách THEN hệ thống SHALL trả về lỗi 404 Not Found.
