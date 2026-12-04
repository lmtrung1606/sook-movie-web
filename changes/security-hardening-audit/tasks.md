# Danh sách Công việc (Tasks): Security Hardening

- [X] TASK-SEC-01: Tạo `backend/utils/securityHelpers.ts` chứa `isAllowedCorsOrigin`, `getSessionCookieOptions`, `constantTimeCompare`, `extractOptionalUserId` và tích hợp vào `backend/server.ts` (`REQ-SEC-001`, `REQ-SEC-004`, `REQ-SEC-005`)
- [X] TASK-SEC-02: Cập nhật `authController.ts` và `adminController.ts` sửa lỗi `clearCookie` cross-site, chống timing leak độ dài mật khẩu và chống Username Enumeration (`REQ-SEC-004`)
- [X] TASK-SEC-03: Nâng cấp `socketHandler.ts` xác thực JWT từ HttpOnly Cookie trong handshake, chặn mạo danh `username`, lọc `gifUrl` Giphy và thêm rate-limit chống spam chat/tim (`REQ-SEC-002`, `REQ-SEC-006`)
- [X] TASK-SEC-04: Bổ sung xác thực chính chủ `personalBlacklist` qua JWT cookie tại `adminController.ts` & `roomController.ts`, và thêm validation cho Profile/History tại `inputValidation.ts`, `userRoutes.ts`, `authRoutes.ts` (`REQ-SEC-005`, `REQ-SEC-006`)
- [X] TASK-SEC-05: Tạo `frontend/src/utils/sanitizeHtml.js`, tích hợp chống XSS vào `Watch.jsx` & `MovieDetail.jsx`, dọn dẹp `localStorage` token thừa và chạy `npm audit fix` an toàn (`REQ-SEC-003`, `REQ-SEC-007`)
- [X] TASK-SEC-06: Viết đầy đủ Auto Test bảo mật mới trong `backend/tests/security.test.ts` (cập nhật cookie cho `dubbing.test.ts`), cập nhật tài liệu `specs/`, chạy kiểm chứng 100% và push lên `main` (`REQ-SEC-001`..`REQ-SEC-007`)
