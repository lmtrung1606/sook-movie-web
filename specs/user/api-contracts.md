# Hợp đồng API Module User (User API Contracts)

Tất cả các endpoint trong module này đều là **Được bảo vệ (Protected)** và bắt buộc phải có token `Authorization` hợp lệ qua `authMiddleware`.

## Quản lý Hồ sơ (Profile Management)

### `PUT /api/users/profile`
Cập nhật thông tin hiển thị của người dùng.
*   **Request:** `{ "displayName": "string", "avatarUrl": "string" }` (Cả 2 trường đều không bắt buộc)
*   **Response (200):** 
    ```json
    {
      "id": "string",
      "username": "string",
      "displayName": "string",
      "avatarUrl": "string",
      "favorites": []
    }
    ```

## Quản lý Yêu thích (Favorites Management)

### `GET /api/users/favorites`
Lấy danh sách phim yêu thích của người dùng.
*   **Response (200):** `{ "favorites": [...] }`

### `POST /api/users/favorites/add`
Thêm một bộ phim vào danh sách yêu thích.
*   **Request:** `{ "slug": "string", "name": "string", "thumb_url": "string" }`
*   **Response (201):** `{ "message": "Đã thêm vào danh sách yêu thích", "favorites": [...] }`
*   **Response (409):** `{ "message": "Phim đã có trong danh sách yêu thích" }`

### `DELETE /api/users/favorites/:slug`
Xóa một bộ phim khỏi danh sách yêu thích.
*   **Response (200):** `{ "message": "Đã xóa khỏi danh sách yêu thích", "favorites": [...] }`
*   **Response (404):** `{ "message": "Phim không có trong danh sách yêu thích" }`

### `POST /api/users/favorites` (Dạng Cũ - Legacy)
Đảo ngược trạng thái (Toggle) yêu thích của một bộ phim (thêm nếu chưa có, xóa nếu đã có). Endpoint này được giữ lại vì lý do tương thích ngược (backward compatibility).
*   **Request:** `{ "slug": "string", "name": "string", "thumb_url": "string" }`
*   **Response (200):** `{ "message": "...", "favorites": [...] }`
