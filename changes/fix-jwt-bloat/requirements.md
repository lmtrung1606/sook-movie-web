# Yêu cầu Nghiệp vụ (Requirements)

*   **REQ-FIX-JWT-001:** GIVEN người dùng thực hiện đăng nhập thành công WHEN token JWT được khởi tạo THEN Payload của token đó SHALL KHÔNG bao gồm trường `favorites` hay bất kỳ mảng dữ liệu phình to nào khác.
*   **REQ-FIX-JWT-002:** GIVEN người dùng thực hiện đăng nhập thành công WHEN API `POST /api/auth/login` trả về JSON response THEN object `user` trong response đó SHALL VẪN bao gồm trường `favorites`, `watchHistory` và `personalBlacklist` để frontend có dữ liệu render ngay lập tức.
*   **REQ-FIX-JWT-003:** GIVEN bất kỳ request nào đi qua `authMiddleware` WHEN middleware decode token THEN object `req.user` SHALL có đủ thông tin định danh (như `id`) để các controller phía sau có thể query database bình thường.
