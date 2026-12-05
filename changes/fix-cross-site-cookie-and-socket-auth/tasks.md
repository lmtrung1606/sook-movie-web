# Danh sách Công việc (Tasks)

*   **TASK-01 (`REQ-AUTH-011`, `REQ-AUTH-012`):** Bổ sung `issueSocketAuthTicket` & `verifySocketAuthTicket` vào `securityHelpers.ts`, thêm `GET /api/auth/socket-ticket` vào `authController.ts` / `authRoutes.ts`, và cập nhật xác thực kép trong `socketHandler.ts`.
*   **TASK-02 (`REQ-AUTH-010`, `REQ-AUTH-012`):** Cấu hình First-Party rewrite trong `frontend/vercel.json`, cập nhật `vite.config.js`, chuyển `apiClient.js` & `Watch.jsx` sang relative `/api`, và gắn dynamic `auth` callback lấy vé Socket trong `frontend/src/services/socket.js` + cải thiện xử lý phiên hết hạn ở `AuthContext.jsx` / `Room.jsx`.
*   **TASK-03 (`REQ-AUTH-010` .. `REQ-AUTH-012`):** Cập nhật `specs/auth/api-contracts.md` & `specs/room/api-contracts.md`, viết Auto Test kiểm chứng vé Socket 60s (cho cả trình duyệt chặn cookie bên thứ 3), chạy full test + build, lập `verification.md` và deploy lên `main`.
