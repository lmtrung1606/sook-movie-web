# Thiết kế Kỹ thuật (Technical Design): Security Hardening

## 1. Kiến trúc Các Lớp Bảo vệ Bổ sung

1. **CORS Origin Verifier (`backend/utils/securityConfig.ts` & `backend/server.ts`):**
   * Tách hàm `isAllowedCorsOrigin(origin, env)` ra module riêng để kiểm thử trực tiếp bằng Jest (`REQ-SEC-001`).
   * Whitelist chính xác:
     * `https://sookk-web.vercel.app`
     * `process.env.FRONTEND_URL`
     * Regex preview chính chủ: `/^https:\/\/(?:sookk-web|sook-movie)(?:-[a-z0-9-]+)?-lmtrung1606s-projects\.vercel\.app$/i`
     * Origin mạng nội bộ (`localhost`, `127.0.0.1`, LAN IP) **chỉ được bật khi `NODE_ENV !== 'production'`**.

2. **Socket.IO Cookie JWT Handshake (`backend/socket/socketHandler.ts`):**
   * Bổ sung hàm `parseCookies(cookieHeader)` và `verifySocketUser(socket)` giải mã `token` bằng `JWT_SECRET`.
   * Lưu `socket.authUser = decoded.user` ngay khi `io.on('connection')`.
   * Trong `join-room`: Bắt buộc `socket.authUser` tồn tại; lấy `username = socket.authUser.username` thay cho `data.username`.
   * Trong `chat-message` & `reaction`:
     * Kiểm tra cửa sổ trượt (sliding window): tối đa `5` tin nhắn / `3 giây`, tối đa `10` tim / `2 giây` trên mỗi socket.
     * Giới hạn `text` tối đa `500` ký tự; `gifUrl` phải khớp `/^https:\/\/(?:[a-z0-9-]+\.)?giphy\.com\//i`.

3. **Cross-Site Cookie Options & SHA-256 Timing-Safe Compare (`authController.ts`, `adminController.ts`):**
   * Tạo hàm dùng chung `getCookieOptions(req)` trả về `{ httpOnly: true, secure: isProd, sameSite: isProd ? 'none' : 'lax', path: '/' }` dùng đồng nhất cho cả `res.cookie(...)` lẫn `res.clearCookie(...)`.
   * Trong `adminController.ts`: `safeCompare(a, b)` băm cả `a` và `b` qua `crypto.createHash('sha256')` trước khi gọi `crypto.timingSafeEqual` (luôn cùng độ dài 32 bytes).

4. **JWT-Bound Personal Blacklist (`adminController.ts`, `roomController.ts`):**
   * Tạo helper `getOptionalUserIdFromRequest(req)` đọc `req.cookies?.token` và xác thực với `JWT_SECRET`. Bỏ hoàn toàn việc đọc header `x-user-id` chưa xác thực.

5. **Validation Profile & History (`inputValidation.ts`, `userRoutes.ts`, `authRoutes.ts`):**
   * `profileUpdateValidation`: `displayName` (optional, trim, 1–40 ký tự, không chứa `<` hoặc `>`), `avatarUrl` (optional, max 500 ký tự, phải là URL `https://` hợp lệ).
   * `historySyncValidation`: `slug` (1–200 ký tự), `name` (optional, max 300 ký tự), `thumb_url` (optional, max 500 ký tự), `episodeIndex` (`int >= 0`), `time` (`float >= 0`).

6. **Frontend HTML Sanitizer (`frontend/src/utils/sanitizeHtml.js`):**
   * Sử dụng `DOMParser` của trình duyệt duyệt cây DOM: loại bỏ hoàn toàn các thẻ nguy hiểm (`script, iframe, object, embed, svg, math, style, link, meta, form, input, button`), gỡ bỏ mọi thuộc tính bắt đầu bằng `on` hoặc chứa `javascript:` / `vbscript:` / `data:text/html`. Áp dụng cho `Watch.jsx` và `MovieDetail.jsx`, đồng thời dọn dẹp đoạn đọc `localStorage.getItem('token')` dư thừa trong `apiClient.js`.
