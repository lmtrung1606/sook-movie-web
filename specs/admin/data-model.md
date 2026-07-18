# Mô hình Dữ liệu Module Admin (Admin Data Model)

## Models Cơ sở dữ liệu (MongoDB)

### 1. Collection `Blacklist`
Lưu trữ nội dung bị cấm trên toàn hệ thống (phim, danh mục, hoặc quốc gia) để chúng không xuất hiện trong danh sách phòng công khai.
*   `type` (String, enum: `['movie', 'category', 'country']`): Loại bộ lọc.
*   `slug` (String): Mã định danh duy nhất của mục bị cấm.
*   `name` (String): Tên hiển thị của mục đó.
*   `thumb_url` (String): URL ảnh poster (chỉ có data nếu `type === 'movie'`).
*   **Indexes:** Có Compound unique index (chỉ mục duy nhất tổ hợp) trên `{ type: 1, slug: 1 }` để chống trùng lặp.

### 2. `User.personalBlacklist` (Được nhúng trong Collection User)
Lưu trữ nội dung bị cấm riêng cho từng cá nhân.
*   `movieSlugs` (Mảng String)
*   `categorySlugs` (Mảng String)
*   `countrySlugs` (Mảng String)

## Cấu trúc In-Memory (Trên RAM)

### 1. Trạng thái Bảo trì (Maintenance State)
Được lưu tại `middleware/maintenanceState.ts`.
*   `enabled` (Boolean): Chế độ bảo trì có đang bật hay không.
*   `message` (String): Lời nhắn gửi đến người dùng.
*   `enabledAt` (Date): Thời điểm bật.
*   `enabledBy` (String): Username của admin đã bật.

### 2. Cache Blacklist Công khai (Public Blacklist Cache)
Được lưu tại `controllers/adminController.ts`.
*   `data`: `{ movieSlugs: [], categorySlugs: [], countrySlugs: [] }`
*   `expiry`: Timestamp (hết hạn sau 5 phút TTL).
