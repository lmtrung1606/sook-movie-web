# Bảng Kiểm chứng Bảo mật (Verification Matrix): Security Hardening

| Requirement ID | Mô tả Yêu cầu | File Triển khai | Kiểm chứng Tự động / Build | Trạng thái |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-SEC-001` | Chặn CORS tên miền `.vercel.app` lạ & `localhost` trên production, chỉ cho phép domain chính chủ | `backend/utils/securityHelpers.ts`, `backend/server.ts` | Jest `security.test.ts` (`[REQ-SEC-001]`) | **Verified ✅** |
| `REQ-SEC-002` | Xác thực JWT Cookie trên Socket.IO `join-room` & chống mạo danh `username` kick người thật | `backend/socket/socketHandler.ts`, `securityHelpers.ts` | Jest `security.test.ts` (`[REQ-SEC-002]`) & `dubbing.test.ts` | **Verified ✅** |
| `REQ-SEC-003` | Chống XSS qua `sanitizeMovieHtml` (`DOMParser` + fallback) khi render `movie.content` | `frontend/src/utils/sanitizeHtml.js`, `Watch.jsx`, `MovieDetail.jsx` | JSDOM XSS Sanitizer Test + Vite Build | **Verified ✅** |
| `REQ-SEC-004` | `clearCookie` đúng `SameSite=None; Secure`, `SHA-256` timing-safe & chống Username Enumeration | `authController.ts`, `adminController.ts`, `securityHelpers.ts` | Jest `security.test.ts` (`[REQ-SEC-004]`) | **Verified ✅** |
| `REQ-SEC-005` | Lấy `userId` cho `personalBlacklist` từ JWT Cookie thay vì `x-user-id` giả mạo | `adminController.ts`, `roomController.ts`, `securityHelpers.ts` | Jest `security.test.ts` (`[REQ-SEC-005]`) | **Verified ✅** |
| `REQ-SEC-006` | Giới hạn & kiểm tra URL HTTPS Profile, History, Giphy URL & chống spam Chat/Reaction Socket | `inputValidation.ts`, `userRoutes.ts`, `authRoutes.ts`, `socketHandler.ts` | Jest `security.test.ts` (`[REQ-SEC-006]`) | **Verified ✅** |
| `REQ-SEC-007` | Cập nhật bản vá bảo mật `npm audit fix` (loại bỏ 100% critical/high trên production Backend) | `backend/package-lock.json`, `frontend/package-lock.json` | `npm audit --omit=dev` (`0 vulnerabilities` trên Backend prod) | **Verified ✅** |
