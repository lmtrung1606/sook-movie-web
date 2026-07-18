# Thiết kế Kỹ thuật (Technical Design)

## 1. Phân tích nguyên nhân
Trong `authController.ts` ở hàm `login`, biến `payload.user` hiện đang đóng 2 vai trò:
1.  Là nội dung để mã hóa thành JWT Token.
2.  Là nội dung JSON trả về cho Frontend (bên cạnh token).

Do đó, khi ta truyền `favorites` vào JSON trả về, nó vô tình lọt vào trong JWT Token.

## 2. Giải pháp Đề xuất
Tách bạch biến này thành 2 object riêng biệt:
*   `tokenPayload`: Chỉ chứa dữ liệu cơ bản (id, username, displayName, avatarUrl) -> Dùng để nhét vào `jwt.sign`.
*   `responseUser`: Chứa toàn bộ dữ liệu cần thiết cho trạng thái ban đầu của Frontend (id, username, displayName, avatarUrl, favorites, watchHistory, personalBlacklist) -> Dùng để trả về qua `res.json`.

## 3. Các File bị ảnh hưởng
*   `backend/controllers/authController.ts` (Sửa hàm `login`).
*   `specs/auth/data-model.md` (Xóa `user.favorites` khỏi mục *JWT Payload*).
*   `specs/auth/open-questions.md` (Xóa bỏ câu hỏi số 1 do đã được giải quyết).

## 4. Tác động phụ (Side Effects)
*   **Backend Middleware:** `authMiddleware` giải mã JWT và gán vào `req.user`. Hiện tại, qua rà soát toàn bộ `userController.ts` và `authController.ts`, không có controller nào cố gắng đọc `req.user.favorites`. Chúng đều dùng `req.user.id` để tìm user trong DB (vd: `await User.findById(req.user.id)`). Do đó, việc xóa `favorites` khỏi `req.user` là an toàn tuyệt đối.
*   **Frontend Context:** Frontend gọi hàm `login(res.data.user, res.data.token)`. Vì `res.data.user` vẫn có `favorites` (lấy từ biến `responseUser`), frontend sẽ không bị vỡ giao diện. Dữ liệu sẽ được cache vào localStorage bình thường.
