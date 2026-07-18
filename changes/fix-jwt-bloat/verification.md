# Kiểm chứng (Verification)

## Đối chiếu Requirement (Traceability)
| Requirement ID | Cách kiểm chứng (Cách Test) |
| :--- | :--- |
| `REQ-FIX-JWT-001` | Đăng nhập trên UI -> Bật F12 -> Application -> Lấy giá trị cookie `token` -> Dán vào trang jwt.io để decode. Xác nhận không có mảng `favorites`. |
| `REQ-FIX-JWT-002` | Đăng nhập trên UI -> Bật F12 -> Network -> Kiểm tra response trả về của API `POST /api/auth/login`. Xác nhận object `user` vẫn chứa mảng `favorites`. |
| `REQ-FIX-JWT-003` | Sau khi đăng nhập, thực hiện bấm thêm 1 phim vào mục "Yêu thích". Nếu API gọi thành công và giao diện cập nhật, nghĩa là Backend vẫn nhận diện được user hợp lệ thông qua `req.user.id`. |

## Phương án Test
Do dự án hiện tại không có Integration Test được cấu hình sẵn cho các luồng Auth phức tạp, chúng ta sẽ thực hiện Manual Test theo đúng các bước ở bảng trên sau khi implement code.
