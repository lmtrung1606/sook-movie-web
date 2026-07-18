# Chuyển đổi Trạng thái Module Auth (Auth State Transitions)

## Đăng ký (Registration)
*   **Kích hoạt (Trigger):** Người dùng gọi `POST /api/auth/register`.
*   **Hành động (Action):** 
    *   Mật khẩu được mã hóa một chiều bằng bcrypt.
    *   Một document `User` mới được tạo ra trong MongoDB.
*   **Trạng thái kết quả:** Người dùng có thể đăng nhập ngay sau đó.

## Đăng nhập (Login)
*   **Kích hoạt (Trigger):** Người dùng gọi `POST /api/auth/login`.
*   **Hành động (Action):** 
    *   Xác minh mật khẩu.
    *   Tạo ra chuỗi JWT (hết hạn sau 1 ngày, hoặc 30 ngày nếu cờ `rememberMe` bật).
    *   Set cookie HttpOnly có tên `token`.
*   **Trạng thái kết quả:** Người dùng đã được xác thực cho các request tiếp theo.

## Đồng bộ Lịch sử (History Sync)
*   **Kích hoạt (Trigger):** Người dùng gọi `POST /api/auth/history`.
*   **Hành động (Action):** 
    *   Nếu `slug` phim đã tồn tại trong mảng `watchHistory`, hệ thống sẽ cập nhật `episodeIndex`, `time`, và `updatedAt`.
    *   Nếu `slug` phim chưa tồn tại, hệ thống thêm một object mới vào cuối mảng `watchHistory`.
    *   Nếu chiều dài mảng `watchHistory` lớn hơn 50, hệ thống sẽ sắp xếp mảng theo `updatedAt` giảm dần và cắt bớt (splice) để chỉ giữ lại 50 mục gần nhất.
*   **Trạng thái kết quả:** Trường `User.watchHistory` trong database được cập nhật.

## Xoá Lịch sử (History Removal)
*   **Kích hoạt (Trigger):** Người dùng gọi `DELETE /api/auth/history/:slug`.
*   **Hành động (Action):** Sử dụng `findByIdAndUpdate` với toán tử `$pull` của MongoDB để gỡ bỏ trực tiếp bộ phim có `slug` tương ứng ra khỏi mảng `watchHistory` (nhằm tránh lỗi TypeScript với kiểu `DocumentArray` của Mongoose).
*   **Trạng thái kết quả:** Trường `User.watchHistory` trong database được cập nhật (mất đi bộ phim đó).
