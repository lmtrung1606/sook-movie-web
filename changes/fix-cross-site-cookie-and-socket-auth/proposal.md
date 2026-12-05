# Đề xuất Thay đổi: Khắc phục Chặn Cookie Bên thứ 3 (Incognito / Safari ITP) & Vé Xác thực Socket (`fix-cross-site-cookie-and-socket-auth`)

## 1. Vấn đề (Why)
Khi người dùng mở ứng dụng tại `https://sookk-web.vercel.app` trên **Chrome Ẩn danh (Incognito)**, **Safari trên iPhone/iPad/Mac** (mặc định bật ITP), hoặc **Brave**, dù đã đăng nhập thành công trên giao diện nhưng khi tạo hoặc vào Phòng xem chung (`/room/:roomId`) lại bị báo lỗi:
> `"Phiên đăng nhập không hợp lệ, vui lòng đăng nhập lại!"`

Nguyên nhân gốc rễ:
1. Frontend chạy trên `sookk-web.vercel.app` trong khi Backend nằm ở miền khác (`sook-movie-backend.onrender.com`). Do đó `HttpOnly` cookie `token` (và `admin_token`) bị trình duyệt coi là **Cookie bên thứ 3 (Third-Party Cookie)** và tự động chặn không lưu / không đính kèm.
2. Riêng kết nối WebSocket (`Socket.IO`) kết nối trực tiếp tới `wss://sook-movie-backend.onrender.com` nên ngay cả khi REST API chuyển sang First-Party Proxy, trình duyệt chặn Third-Party Cookie vẫn không đính kèm cookie của `sookk-web.vercel.app` sang miền `onrender.com`.

## 2. Mục tiêu (What)
- Chuyển toàn bộ giao tiếp REST API `/api/*` sang **First-Party (Same-Origin)** thông qua Vercel Rewrite (`/api/:path*` -> `https://sook-movie-backend.onrender.com/api/:path*`) và Vite Proxy ở môi trường dev (`http://127.0.0.1:5001`), giúp cookie `token` và `admin_token` trở thành **Cookie chính chủ** hoạt động 100% trên cả Chrome Ẩn danh, Safari iOS và Brave mà vẫn giữ nguyên `HttpOnly` chống XSS.
- Bổ sung endpoint bảo vệ `GET /api/auth/socket-ticket` cấp mã vé JWT siêu ngắn hạn (`60 giây`, `purpose: 'socket-ticket'`) để `socket.io-client` tự động đính kèm trong `socket.handshake.auth.ticket` khi kết nối/kết nối lại WebSocket sang `onrender.com`.
- Giữ nguyên khả năng xác thực qua cookie trực tiếp trên Socket để tương thích ngược 100%.

## 3. Không thuộc phạm vi (Non-Goals)
- Không lưu token đăng nhập dài hạn vào `localStorage` (bảo toàn tiêu chuẩn bảo mật chống XSS `REQ-SEC-002`).
- Không proxy luồng WebSocket qua Vercel.
