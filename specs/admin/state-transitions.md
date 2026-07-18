# Chuyển đổi Trạng thái Module Admin (Admin State Transitions)

## Trạng thái Chế độ Bảo trì (Maintenance Mode State)
*   **Kích hoạt (Trigger):** Admin bật bảo trì qua `POST /api/admin/maintenance`.
*   **Hành động (Action):** 
    *   Trạng thái RAM trong `maintenanceState.ts` được cập nhật (`enabled = true`).
    *   `io.broadcastMaintenance` được gọi, lập tức phát sóng trạng thái mới xuống toàn bộ client đang kết nối.
*   **Kích hoạt (Trigger):** Admin tắt chế độ bảo trì.
*   **Hành động (Action):** Trạng thái RAM được cập nhật (`enabled = false`) và phát sóng lại.

## Trạng thái Cache của Blacklist (Blacklist Cache State)
*   **Kích hoạt (Trigger):** Admin thêm hoặc xóa một mục khỏi Blacklist Toàn cục.
*   **Hành động (Action):**
    *   Cập nhật MongoDB.
    *   Biến `publicBlacklistCache` bị ép gán bằng `null` để xóa cache ngay lập tức.
*   **Kích hoạt (Trigger):** Người dùng (hoặc khách) yêu cầu lấy danh sách phòng công khai hoặc blacklist công khai, VÀ biến cache đang bằng `null` hoặc đã quá hạn 5 phút.
*   **Hành động (Action):** 
    *   Backend query danh sách mới từ MongoDB.
    *   Backend nạp danh sách đó vào cache cùng với mốc thời gian hết hạn mới (`expiry` + 5 phút).
