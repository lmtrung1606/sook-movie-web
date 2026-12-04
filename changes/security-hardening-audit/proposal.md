# Đề xuất Thay đổi (Change Proposal): Gia cố Bảo mật Toàn diện (Full-Stack Security Hardening)

## 1. Phát biểu Vấn đề (Problem Statement)
Qua đợt kiểm toán bảo mật (Security Audit) sau khi triển khai Production trên **Vercel** & **Render**, hệ thống phát hiện các lỗ hổng tiềm ẩn từ mức Nghiêm trọng (Critical) đến Thấp (Low):
1. **CORS quá rộng (`*.vercel.app` + `credentials: true`):** Cho phép bất kỳ trang web lạ nào trên Vercel gửi request kèm cookie đăng nhập của người dùng.
2. **Socket.IO thiếu xác thực JWT Cookie:** Tin tưởng `username` từ client gửi lên trong `join-room` & `chat-message`, tạo kẽ hở mạo danh và ép ngắt kết nối (kick) người dùng thật ra khỏi phòng.
3. **Nguy cơ XSS qua `dangerouslySetInnerHTML`:** Hiển thị trực tiếp HTML `movie.content` từ API bên thứ 3 mà chưa lọc thẻ/thuộc tính độc hại.
4. **Lỗi không xóa được Cookie khi Logout trên Production:** `res.clearCookie` thiếu `{ sameSite: 'none', secure: true }` khiến trình duyệt giữ nguyên phiên đăng nhập sau khi bấm Đăng xuất.
5. **Giả mạo/Bỏ qua Blacklist cá nhân qua Header `x-user-id` thô**, rò rỉ độ dài mật khẩu Admin qua `timingSafeEqual`, phân biệt lỗi Username Enumeration và thiếu giới hạn đầu vào ở Profile / Chat Socket.

## 2. Mục tiêu (Objectives)
* Khắc phục triệt để toàn bộ các lỗ hổng bảo mật ứng dụng đã phát hiện mà **không làm thay đổi trải nghiệm hợp lệ** của người dùng hay cấu trúc Public API hiện có.
* Không cài thêm thư viện ngoài không cần thiết; cập nhật bản vá bảo mật không phá vỡ tương thích (`npm audit fix`) cho cây phụ thuộc.
* Bổ sung đầy đủ Auto Test bảo mật gắn mã `REQ-SEC-*` và đạt tỷ lệ pass **100%**.

## 3. Phạm vi Thay đổi (Scope)
* **Backend:** `server.ts`, `controllers/authController.ts`, `controllers/adminController.ts`, `controllers/roomController.ts`, `controllers/userController.ts`, `middleware/inputValidation.ts`, `routes/userRoutes.ts`, `routes/authRoutes.ts`, `socket/socketHandler.ts`, `tests/security.test.ts`, `tests/dubbing.test.ts`.
* **Frontend:** `src/utils/sanitizeHtml.js` (mới), `src/utils/apiClient.js`, `src/pages/Watch.jsx`, `src/pages/MovieDetail.jsx`.
* **Tài liệu Đặc tả:** Đồng bộ `specs/auth/`, `specs/admin/`, `specs/room/`, `specs/user/`.

## 4. Ngoài Phạm vi (Non-Goals)
* Chưa thay đổi kiến trúc lưu trữ Admin từ biến môi trường sang bảng Database riêng trong đợt vá nóng này (nhằm bảo toàn 100% đặc tả `specs/admin/spec.md` hiện hành).
