# Module User: Câu hỏi Mở (Open Questions)

## 1. Lưu trữ Ảnh Đại diện (Avatar Storage)
**Vấn đề:** Hệ thống hiện tại đang phụ thuộc vào API của Dicebear để tạo avatar mặc định, hoặc người dùng dán link ảnh lấy từ đâu đó trên mạng. Hoàn toàn chưa có cơ chế tải ảnh lên (upload) và lưu trữ nội bộ.
**Câu hỏi:** Backend có nên thiết lập các endpoint upload file ảnh lên Cloudinary/S3 không, hay cứ tiếp tục phụ thuộc vào các link ảnh nguồn bên ngoài?

## 2. Dữ liệu Thiu trong JWT (JWT Stale Data)
**Vấn đề:** Khi user cập nhật `displayName` hoặc `avatarUrl` thông qua `PUT /api/users/profile`, dữ liệu trong Database thay đổi. Thế nhưng, token JWT đang nằm trong cookie của họ (vốn có thể có thời hạn tới tận 30 ngày) vẫn mang theo tên/ảnh cũ.
**Câu hỏi:** Endpoint cập nhật hồ sơ có nên tự động cấp phát (issue) một token JWT MỚI để đè lên token cũ không? Điều này sẽ giúp client luôn có dữ liệu user chính xác nhất mà không cần bắt họ đăng nhập lại.
