# Thiết kế Kỹ thuật (Technical Design)

## 1. Backend (`backend/`)
1. **`utils/securityHelpers.ts`:**
   - `issueSocketAuthTicket(user)`: Ký JWT với `process.env.JWT_SECRET`, payload `{ purpose: 'socket-ticket', user: { id, username, displayName, avatarUrl } }`, `expiresIn: '60s'`.
   - `verifySocketAuthTicket(ticket)`: Giải mã và xác minh `decoded?.purpose === 'socket-ticket'` kèm đầy đủ `id` và `username`; từ chối các JWT thông thường không mang `purpose: 'socket-ticket'` để tách biệt mục đích sử dụng.
2. **`controllers/authController.ts` & `routes/authRoutes.ts`:**
   - Thêm route `GET /api/auth/socket-ticket` bảo vệ bởi `authMiddleware`.
   - Truy vấn `User.findById(req.user.id).select('username displayName avatarUrl').lean()` để đảm bảo tài khoản còn tồn tại và lấy tên hiển thị/avatar mới nhất trước khi cấp vé.
3. **`socket/socketHandler.ts`:**
   - Khi `io.on('connection')`: `socket.authUser = verifySocketJwtCookie(socket.handshake?.headers?.cookie) || verifySocketAuthTicket(socket.handshake?.auth?.ticket);`.

## 2. Frontend (`frontend/`)
1. **`vercel.json` & `vite.config.js`:**
   - Thêm rewrite `"/api/:path*" -> "https://sook-movie-backend.onrender.com/api/:path*"` đứng trước `"/(.*)"` trong `frontend/vercel.json`.
   - Cập nhật cổng mặc định của proxy `/api` và `/socket.io` trong `frontend/vite.config.js` sang `http://127.0.0.1:5001` khớp với `backend/.env`.
2. **`utils/apiClient.js` & `pages/Watch.jsx`:**
   - Đặt `baseURL = ''` trong `apiClient.js` và dùng đường dẫn tương đối `/api/auth/history` trong `Watch.jsx` để mọi lệnh REST API luôn đi qua First-Party Origin.
3. **`services/socket.js` & `pages/Room.jsx` & `context/AuthContext.jsx`:**
   - `socket.js` giữ `SOCKET_URL = import.meta.env.VITE_API_URL || ''` để nối thẳng WebSocket tới Render, và cấu hình hàm động `auth: async (cb) => { ... }`: nếu có `localStorage.getItem('user')`, gọi `apiClient.get('/api/auth/socket-ticket')` lấy vé 60s truyền vào `cb({ ticket })`; nếu là khách chưa đăng nhập thì `cb({})` (0 request thừa).
   - Trong `AuthContext.jsx`: chỉ xóa phiên `localStorage` khi `/api/auth/me` trả lỗi xác thực (`401` / `404`), không đăng xuất nhầm khi mạng tạm thời chập chờn; nếu lỗi `401` trên `Room.jsx` thì hiện nút dẫn người dùng tới trang Đăng nhập rõ ràng.
