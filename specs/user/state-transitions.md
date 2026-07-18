# Chuyển đổi Trạng thái Module User (User State Transitions)

## Cập nhật Hồ sơ (Profile Updates)
*   **Kích hoạt (Trigger):** Người dùng gọi `PUT /api/users/profile`.
*   **Hành động (Action):** Hệ thống cập nhật trường `displayName` và/hoặc `avatarUrl` trên document `User` ở MongoDB.
*   **Trạng thái kết quả:** Hồ sơ được cập nhật. *Lưu ý:* Do thiết kế của JWT Payload, token đang lưu trong trình duyệt của người dùng có thể vẫn chứa thông tin tên hiển thị CŨ cho tới khi họ đăng nhập lại. Tuy nhiên, dưới Database thì dữ liệu đã được cập nhật thành công.

## Cập nhật Danh sách Yêu thích (Favorites Updates)
*   **Kích hoạt (Trigger):** Người dùng gọi `POST /api/users/favorites/add`.
*   **Hành động (Action):** Object của bộ phim được thêm vào cuối mảng `favorites` trong document `User`.
*   **Kích hoạt (Trigger):** Người dùng gọi `DELETE /api/users/favorites/:slug`.
*   **Hành động (Action):** Object của bộ phim bị cắt (splice) ra khỏi mảng `favorites` trong document `User` dựa theo giá trị `slug`.
