# Tiêu chuẩn Code (Coding Standards)

## Quy ước Đặt tên (Naming Conventions)
*   **Biến & Hàm (Variables & Functions):** `camelCase` (vd: `getPublicRooms`, `syncHistory`).
*   **Models:** `PascalCase` cho tên file và tên model (vd: `User.ts`, `Blacklist.ts`).
*   **React Components:** `PascalCase` cho tên file và tên hàm (vd: `AdminLogin.jsx`, `VideoPlayer.jsx`).
*   **API Routes:** Danh từ số nhiều, `kebab-case` nếu có nhiều từ (vd: `/api/users`, `/api/auth/login`).

## Quy ước Thư mục (Folder Conventions)
*   **Backend:** Theo mẫu Express MVC (bỏ View). Chứa `controllers`, `models`, `routes`, `middleware`, và `socket`.
*   **Frontend:** Theo chuẩn React với `src/pages` (components ở mức route) và `src/components` (các mảnh UI dùng lại).

## Trách nhiệm Kiến trúc (Architectural Responsibilities)
*   **XUNG ĐỘT (CONFLICT):** Backend hiện đang nhồi nhét logic nghiệp vụ (business logic) trực tiếp vào trong Controllers (vd: `roomController.ts` tự xử lý caching, merge blacklist, và filter array). Ứng dụng không có các tầng Service hoặc Repository riêng biệt để tách logic nghiệp vụ khỏi logic giao thức HTTP.

## Quy ước Xử lý Lỗi (Error-Handling Conventions)
*   **Controllers:** Sử dụng khối lệnh `try/catch`. Khi có lỗi, hệ thống thường log ra console và trả về JSON chuẩn như `res.status(500).json({ message: 'Lỗi server' })`.
*   **Global Error Handler:** `server.ts` có triển khai một global Express error handler giúp ngăn chặn việc rò rỉ mã lỗi stack trace trên môi trường production (OWASP A02).

## Quy ước Validate (Validation Conventions)
*   Xác thực dữ liệu đầu vào (Input validation) được thực hiện qua các middleware sử dụng `express-validator` (vd: `loginValidation`, `registerValidation` nằm trong `inputValidation.ts`).

## Quy ước Test (Testing Conventions)
*   **Backend:** `jest` và `supertest` đã được cấu hình để test (`jest.config.js` đã tồn tại). Chạy bằng `npm test`.
*   **Frontend:** Không có framework test nào (vd: Jest, Vitest, Cypress) được cấu hình trong `package.json`.

## Công cụ Format và Linting (Formatting and Linting Tools)
*   **Frontend:** Sử dụng `oxlint` để lint nhanh.
*   **Backend:** Chưa cấu hình linter (`npm run lint` ở thư mục root chỉ echo ra một placeholder text).
