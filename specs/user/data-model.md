# Mô hình Dữ liệu Module User (User Data Model)

## Models Cơ sở dữ liệu (MongoDB)

### 1. Collection `User` (Ngữ cảnh Hồ sơ)
Lưu trữ các thiết lập cá nhân và thông tin hiển thị của người dùng.
*   `displayName` (String): Tên hiển thị trong phòng xem chung và kênh chat.
*   `avatarUrl` (String): URL dẫn đến ảnh đại diện của người dùng.
*   `favorites` (Mảng Object): Danh sách các bộ phim yêu thích của người dùng.
    *   `slug` (String): Mã định danh duy nhất của phim.
    *   `name` (String): Tên hiển thị của phim.
    *   `thumb_url` (String): URL ảnh poster của phim.
    *   `addedAt` (Date): Ngày giờ thêm vào danh sách.
