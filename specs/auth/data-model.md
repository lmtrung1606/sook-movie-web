# Mô hình Dữ liệu Module Auth (Auth Data Model)

## Models Cơ sở dữ liệu (MongoDB)

### 1. Collection `User` (Ngữ cảnh Xác thực)
Lưu trữ thông tin đăng nhập và thông tin liên quan đến phiên làm việc.
*   `username` (String): Mã định danh duy nhất. Độ dài tối thiểu: 3.
*   `password` (String): Mật khẩu đã được băm (hash) bằng Bcrypt. Độ dài tối thiểu (trước khi băm): 6.
*   `displayName` (String): Tên hiển thị (mặc định lấy theo username khi đăng ký).
*   `avatarUrl` (String): URL ảnh đại diện (mặc định là ảnh Dicebear).
*   `timestamps`: `createdAt` và `updatedAt`.

## Cấu trúc In-Memory (Trên RAM)

### 1. JWT Payload
*   `user.id`: ObjectId của người dùng (từ MongoDB).
*   `user.username`: Tên đăng nhập.
*   `user.displayName`: Tên hiển thị.
*   `user.avatarUrl`: URL ảnh đại diện.
