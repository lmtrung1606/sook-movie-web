# Hợp đồng API Module Auth (Auth API Contracts)

## Endpoints Công khai (Public Endpoints)

### `POST /api/auth/register`
*   **Request:** `{ "username": "...", "password": "..." }`
*   **Response (201):** `{ "message": "Đăng ký thành công!" }`
*   **Response (400):** `{ "message": "Tài khoản đã tồn tại" }`

### `POST /api/auth/login`
*   **Request:** `{ "username": "...", "password": "...", "rememberMe": boolean }`
*   **Response (200):** `{ "user": { ... }, "token": "jwt_string" }` (Đồng thời set cookie `token` dạng HttpOnly).

### `POST /api/auth/logout`
*   **Response (200):** `{ "message": "Đăng xuất thành công" }` (Xóa cookie `token`).

## Endpoints Được bảo vệ (Protected Endpoints)
(Yêu cầu header `Authorization` hợp lệ hoặc cookie `token`).

### `GET /api/auth/me`
*   **Response (200):**
    ```json
    {
      "id": "string",
      "username": "string",
      "displayName": "string",
      "avatarUrl": "string",
      "favorites": [],
      "watchHistory": [],
      "personalBlacklist": {
        "movieSlugs": [],
        "categorySlugs": [],
        "countrySlugs": []
      }
    }
    ```

### `GET /api/auth/socket-ticket`
Cấp vé JWT ngắn hạn (`60 giây`, `purpose: 'socket-ticket'`) để xác thực kết nối WebSocket trực tiếp khi trình duyệt chặn Third-Party Cookies (Chrome Incognito, Safari ITP, Brave).
*   **Response (200):** `{ "ticket": "jwt_short_lived_60s" }`

### `POST /api/auth/history`
Đồng bộ lịch sử xem phim của người dùng (giới hạn tối đa 50 mục).
*   **Request:**
    ```json
    {
      "slug": "string",
      "name": "string",
      "thumb_url": "string",
      "episodeIndex": 0,
      "episodeName": "Tập 01",
      "time": 120,
      "duration": 2644
    }
    ```
    *(Lưu ý: `episodeName` và `duration` là tùy chọn để bảo toàn tương thích ngược).*
*   **Response (200):** `{ "message": "History synced", "watchHistory": [...] }`

### `DELETE /api/auth/history/:slug`
Xoá một bộ phim khỏi lịch sử xem của người dùng.
*   **Request Params:** `slug` (Slug của bộ phim cần xoá)
*   **Response (200):** `{ "message": "History removed", "watchHistory": [...] }`
*   **Response (404):** `{ "message": "User not found" }`
