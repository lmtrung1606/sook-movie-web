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

### 3. Collection `SystemSetting`
Lưu trữ các cấu hình vận hành toàn cục cần bền vững qua các lần Render cold-start (ví dụ: `key = 'seasonal_theme'`).
*   `key` (String, unique, required): Khóa định danh cấu hình (`'seasonal_theme'`).
*   `value` (String, required): Giá trị cấu hình (`'auto' | 'none' | 'christmas' | 'new-year' | 'lunar-tet'`).
*   `updatedBy` (String): Username của Admin cập nhật lần cuối (hoặc `'system'`).
*   `timestamps`: `createdAt`, `updatedAt`.

## Cấu trúc In-Memory (Trên RAM)

### 1. Trạng thái Bảo trì (Maintenance State)
Được lưu tại `middleware/maintenanceState.ts`.
*   `enabled` (Boolean): Chế độ bảo trì có đang bật hay không.
*   `message` (String): Lời nhắn gửi đến người dùng.
*   `enabledAt` (Date): Thời điểm bật.
*   `enabledBy` (String): Username của admin đã bật.

### 2. Cache Blacklist Công khai (Public Blacklist Cache)
Được lưu tại `services/blacklistService.ts`.
*   `data`: `{ movieSlugs: [], categorySlugs: [], countrySlugs: [] }`
*   `expiry`: Timestamp (hết hạn sau 5 phút TTL).

### 3. Cache Chủ đề Lễ hội (Seasonal Theme State Cache)
Được lưu tại `services/seasonalThemeService.ts`.
*   `mode`: `'auto' | 'none' | 'christmas' | 'new-year' | 'lunar-tet'` (nạp 1 lần từ `SystemSetting` khi khởi chạy, cập nhật tức thời khi Admin gọi `PUT /api/admin/theme` để `GET /api/admin/theme` đạt 0 query DB ở trạng thái ổn định).
*   `updatedBy`: Username của Admin hoặc `'system'`.
*   `updatedAt`: ISO timestamp hoặc `null`.
