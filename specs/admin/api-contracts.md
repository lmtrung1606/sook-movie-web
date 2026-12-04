# Hợp đồng API Module Admin (Admin API Contracts)

## Endpoints Công khai (Không cần Auth)

### `POST /api/admin/login`
Xác thực admin và set HttpOnly cookie.
*   **Request:** `{ "username": "...", "password": "..." }`
*   **Response (200):** `{ "username": "...", "expiresIn": "2 giờ" }` (Set cookie `admin_token`)

### `POST /api/admin/logout`
Xóa cookie `admin_token`.

### `GET /api/admin/maintenance`
Lấy trạng thái bảo trì hiện tại.
*   **Response (200):** `{ "enabled": boolean, "message": string, "enabledAt": Date }`

### `GET /api/admin/blacklist/public`
Lấy blacklist toàn cục (đã được trộn thêm blacklist cá nhân nếu người dùng có phiên đăng nhập hợp lệ qua JWT Cookie `token`).
*   **Cookies:** `token` (optional, HttpOnly JWT — xác thực chính chủ để trộn `personalBlacklist`)
*   **Response (200):** `{ "movieSlugs": [], "categorySlugs": [], "countrySlugs": [] }`

## Endpoints Được bảo vệ (Cần cookie `admin_token`)

### `GET /api/admin/verify`
Xác minh xem phiên (session) hiện tại có phải là phiên admin hợp lệ hay không.

### `GET /api/admin/stats`
Lấy số liệu phân tích hệ thống cho dashboard.
*   **Response (200):** `{ totalUsers, totalActiveRooms, totalOnlineUsers, soloWatchers, soloMovies, publicRooms, registrationChart, recentUsers }`

### `GET /api/admin/users`
Lấy danh sách người dùng có phân trang.
*   **Query Params:** `page` (mặc định 1), `limit` (mặc định 10), `search` (từ khóa)
*   **Response (200):** `{ users: [...], total: number, page: number, totalPages: number }`

### `DELETE /api/admin/users/:id`
Xóa hoàn toàn tài khoản của một người dùng.

### `GET /api/admin/rooms`
Lấy danh sách tất cả các phòng đang hoạt động (kể cả phòng private), bỏ qua sự kiểm duyệt của blacklist.

### `DELETE /api/admin/rooms/:roomId`
Ép đóng một phòng đang hoạt động, kick toàn bộ người dùng ra ngoài.

### `POST /api/admin/maintenance`
Bật chế độ bảo trì và phát sóng (broadcast) trạng thái này cho tất cả socket đang kết nối.
*   **Request:** `{ "message": "string" }`

### `DELETE /api/admin/maintenance`
Tắt chế độ bảo trì và phát sóng lại cho socket.

### Các Endpoints cho Blacklist Toàn cục
*   `GET /api/admin/blacklist?type=...`: Lấy danh sách blacklist.
*   `POST /api/admin/blacklist`: Upsert (Thêm hoặc Cập nhật) một mục `{ type, slug, name, thumb_url }`.
*   `DELETE /api/admin/blacklist/:id`: Xóa mục.

### Các Endpoints cho Blacklist Cá nhân
*   `GET /api/admin/users/:userId/blacklist`: Trả về thông tin user kèm blacklist cá nhân của họ.
*   `POST /api/admin/users/:userId/blacklist`: Thêm một slug `{ type, slug, name, thumb_url }`.
*   `DELETE /api/admin/users/:userId/blacklist`: Bỏ một slug `{ type, slug }`.

### `GET /api/admin/movies/search?keyword=...`
Bắc cầu (Proxy) yêu cầu tìm kiếm sang API `ophim1.com` để làm gợi ý tự động (autocomplete).
