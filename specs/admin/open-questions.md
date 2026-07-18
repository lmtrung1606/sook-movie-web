# Module Admin: Câu hỏi Mở (Open Questions)

## 1. Tách biệt Xác thực (Authentication Separation)
**Vấn đề:** Hệ thống Admin sử dụng một khóa bí mật (`ADMIN_JWT_SECRET`) và hệ thống cookie (`admin_token`) tách biệt hoàn toàn với người dùng thông thường. Họ thậm chí không dùng chung model `User`.
**Câu hỏi:** Sự tách biệt vật lý này là cố ý vì lý do bảo mật, hay lẽ ra Admin chỉ nên là một user thông thường với trường `role = 'admin'` trong database?

## 2. Thiếu nhất quán của Blacklist Cá nhân (Personal Blacklist Inconsistency)
**Vấn đề:** Khi gửi request thêm vào blacklist cá nhân qua `POST /api/admin/users/:userId/blacklist`, payload chứa `{ type, slug, name, thumb_url }`. Tuy nhiên, schema `User.personalBlacklist` chỉ lưu các mảng chứa `slug`, nghĩa là dữ liệu `name` và `thumb_url` bị vứt bỏ hoàn toàn.
**Câu hỏi:** Có nên cập nhật schema `User` để lưu thành object chứa cả `name` và `thumb_url` để giao diện Admin sau này có thể hiển thị rõ người dùng đang chặn "phim gì", thay vì chỉ lưu những chuỗi `slug` khó đọc hay không?

## 3. Giới hạn Tốc độ trên API Kín (Rate Limiting on Private APIs)
**Vấn đề:** API `POST /api/admin/login` có dùng `loginLimiter`, nhưng các endpoint được bảo vệ khác thì không có bất kỳ bộ giới hạn tốc độ (rate limit) nghiêm ngặt nào.
**Câu hỏi:** Có nên thêm rate limits cho mọi endpoint của Admin để phòng hờ trường hợp token của admin bị lộ không?
