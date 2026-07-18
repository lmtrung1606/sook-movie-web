# Đề xuất Thay đổi: Sửa lỗi Phình to JWT Payload (Fix JWT Bloat)

## 1. Vấn đề (Why)
Hiện tại, khi người dùng đăng nhập (`POST /api/auth/login`), toàn bộ mảng `favorites` (chứa các bộ phim yêu thích) của họ được đưa thẳng vào trong JWT Payload. 
Vì danh sách yêu thích có thể chứa hàng trăm phim (kèm theo `slug`, `name`, `thumb_url`), kích thước của chuỗi JWT có thể tăng lên rất lớn (vài chục Kilobytes).
Hậu quả:
- **Vượt quá kích thước Cookie:** Các trình duyệt thường giới hạn kích thước cookie ở mức 4KB. Nếu JWT lớn hơn mức này, quá trình đăng nhập sẽ lỗi hoàn toàn.
- **Tốn băng thông vô ích:** Cookie JWT được tự động gửi kèm trong MỌI request lên server (cả REST API lẫn websocket). Việc cõng theo một payload khổng lồ sẽ làm lãng phí băng thông mạng nghiêm trọng.

## 2. Mục tiêu (What)
- Loại bỏ hoàn toàn mảng `favorites` ra khỏi Payload của JWT.
- Giữ JWT nhỏ gọn (chỉ chứa `id`, `username`, `displayName`, `avatarUrl`).
- Đảm bảo Frontend không bị lỗi (vẫn nhận được danh sách `favorites` khi vừa gọi API login xong).

## 3. Không thuộc phạm vi (Non-Goals)
- Không tái cấu trúc (refactor) lại toàn bộ hệ thống auth (không đổi sang dùng Refresh Token / Access Token).
- Không thêm tính năng Blacklist Token cho JWT trong bản thay đổi này (để lại cho PR sau nếu cần).
