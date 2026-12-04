# Đề xuất Thay đổi: Tối ưu Tần suất API & Chống Sập Server (`optimize-api-and-stability`)

## 1. Vấn đề (Why)
Qua rà soát mã nguồn và lưu lượng thực tế trên môi trường triển khai (Vercel + Render + MongoDB Atlas), hệ thống đang tồn tại 3 nhóm vấn đề lớn:
1. **Nguy cơ sập Server tức thì (Socket.IO Crash & Spam):** Các sự kiện Socket (`join-room`, `chat-message`, `play`, `seek`...) chưa được bọc `try/catch` và chưa kiểm tra kiểu dữ liệu đầu vào; chỉ cần một gói tin thiếu payload hoặc `null` sẽ gây `TypeError` (Unhandled Rejection / Uncaught Exception) làm tắt toàn bộ tiến trình Node.js và mất sạch các phòng trên RAM. Ngoài ra, chưa có giới hạn tần suất (throttle) cho các sự kiện spam (`reaction`, `chat-message`, `seek`) và kích thước gói tin.
2. **Polling dày & Đồng bộ DB quá mức gây nghẽn và chạm ngưỡng Rate Limit (`429`):**
   - `/lobby` gọi `GET /api/rooms` mỗi `5s` kể cả khi không có phòng nào được tạo/đóng (180 requests / 15 phút, vượt ngưỡng `apiLimiter` 100 req/15m).
   - `/watch/:slug` gọi `POST /api/auth/history` mỗi `10s` (kể cả khi đang `Pause`), tải toàn bộ document `User` lên RAM và re-render toàn cây `AuthContext`.
   - Khi bật Bảo trì, `App.jsx` và `Maintenance.jsx` chạy song song 2 bộ đếm `30s` gây nhân đôi lượng request; trang Admin vẫn gọi `/api/admin/stats` mỗi `15s` ngay cả khi tab bị ẩn.
3. **API thừa / Lỗi `404` ngầm & Lệch Cache Blacklist:**
   - `MovieDetail.jsx` gọi `GET /api/users/profile` không tồn tại trên Backend (luôn trả về `404`).
   - Backend tồn tại 2 biến `publicBlacklistCache` rời rạc ở `adminController.ts` và `blacklistService.ts`, khiến thay đổi Blacklist của Admin không xóa hết cache ngay lập tức.
   - Frontend gọi lặp `/api/admin/blacklist/public` mỗi lần chuyển trang thay vì tận dụng cache 5 phút, và `SidebarLeaderboard` gọi trùng API `phimapi.com` đã có sẵn ở `Home.jsx`.

## 2. Mục tiêu (What)
- Đảm bảo tiến trình Backend không bao giờ bị crash bởi payload Socket lỗi hoặc rỗng, đồng thời chống spam sự kiện real-time và giới hạn kích thước gói tin Socket (`100 KB`).
- Đưa số lượng request thừa ở `/lobby` về `0` khi không có biến động phòng thông qua cơ chế Socket Push (`join-lobby` / `lobby-updated`).
- Giảm trên 80% lượng ghi MongoDB khi xem phim bằng mô hình Local-First (`localStorage` 10s) + Đồng bộ API thông minh (`60s` khi có tiến triển + lưu ngay khi `Pause` / chuyển tập / ẩn tab với `keepalive: true`).
- Hợp nhất Cache Blacklist về 1 nguồn duy nhất trên Backend và 1 helper dùng chung trên Frontend; gỡ bỏ API lỗi `404`; xóa polling trùng lặp và nâng `apiLimiter` lên `300 req / 15 phút / IP` cho môi trường gia đình/Wi-Fi chung.

## 3. Không thuộc phạm vi (Non-Goals)
- Không thay đổi cấu trúc JSON Request/Response của bất kỳ Public REST API hiện có nào (đảm bảo tương thích ngược 100%).
- Không thêm thư viện bên ngoài (dependencies) mới như Redis.
- Không thay đổi giao diện hay tính năng xem phim/phòng xem chung hiện hành.
