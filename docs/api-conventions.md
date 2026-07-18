# Quy ước API (API Conventions)

## Định dạng Phản hồi (API Response Format)
*   Các phản hồi thành công thường trả về nguyên bản chuỗi JSON objects hoặc arrays (vd: `res.json(rooms);`).
*   Không có một cấu trúc đóng gói (wrapper) chuẩn toàn cục được thực thi nghiêm ngặt (kiểu như `{ success: true, data: [...] }`).

## Định dạng Lỗi (Error Response Format)
*   Các lỗi tiêu chuẩn trả về một JSON object chứa message: `{ "message": "Mô tả dạng chuỗi" }`.
*   *Ngoại lệ:* Một số endpoint (như AI chat) trả về `{ "error": "Mô tả dạng chuỗi" }`.
*   Lỗi validate dữ liệu từ `express-validator` trả về một mảng lỗi: `{ "errors": [...] }`.

## Phân trang (Pagination)
*   **KHÔNG RÕ / ĐƯỢC SUY ĐOÁN:** Quy ước phân trang rõ ràng (vd: `?page=1&limit=10`) không được thực thi toàn cục hoặc không được tài liệu hóa ở các controller đã kiểm tra. Đa số endpoint có vẻ như trả về toàn bộ bản ghi tìm được. (Trừ API của Admin có truyền params page/limit).

## Lọc dữ liệu (Filtering)
*   Việc lọc dữ liệu và tìm kiếm thường được thực hiện qua query parameters (vd: `GET /api/rooms?search=query`).

## Headers Xác thực (Authentication Headers)
*   **XUNG ĐỘT (CONFLICT):** Middleware `authMiddleware` tiêu chuẩn dùng header `Authorization: Bearer <token>` hoặc cookie. Tuy nhiên, `roomController.ts` lại đọc trực tiếp header `req.headers['x-user-id']` để định danh người dùng nhằm tải blacklist cá nhân. Sự thiếu nhất quán này cần được chuẩn hóa.

## Quy ước Mã Trạng thái (Status-Code Conventions)
*   `200 OK`: Request thành công.
*   `400 Bad Request`: Lỗi validate dữ liệu hoặc thiếu parameters.
*   `401 Unauthorized`: Không có hoặc sai token xác thực.
*   `403 Forbidden`: Đã xác thực, nhưng không đủ quyền (vd: user thường gọi vào route admin).
*   `500 Internal Server Error`: Lỗi server chưa được catch (unhandled exception).

## Validate Dữ liệu (DTO Validation)
*   Các request gửi lên (Body, Query, Params) đều được validate thông qua các middleware của thư viện `express-validator` (vd: `loginValidation`, `registerValidation`) trước khi chạm tới tầng controller.

## Phiên bản hóa (Versioning)
*   Các API đều được gắn tiền tố `/api/`.
*   Chưa áp dụng quản lý phiên bản rõ ràng (vd: `/api/v1/`).
