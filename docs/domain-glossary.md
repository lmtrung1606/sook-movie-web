# Từ điển Thuật ngữ (Domain Glossary)

| Thuật ngữ | Ý nghĩa | Module / Khái niệm liên quan | Sự nhập nhằng / Lưu ý (Ambiguity) |
| :--- | :--- | :--- | :--- |
| **Phòng (Room)** | Một không gian ảo nơi nhiều người dùng xem chung một luồng video đồng bộ. | Room Module, `socketHandler.ts` | Các phòng chỉ tồn tại trên RAM (`activeRooms`). Nếu server khởi động lại, toàn bộ phòng sẽ biến mất. |
| **Chủ phòng (Host)** | Người tạo ra phòng, nắm quyền kiểm soát chính đối với trạng thái phát video và cài đặt phòng. | Room Module | Khi Host rời đi, hệ thống sẽ tự động gán quyền Host cho người tham gia kế tiếp. |
| **Khách (Guest)** | Người dùng tham gia vào một phòng đã có sẵn. | Room Module | |
| **Xem cá nhân (Solo Watch)** | Xem phim một mình mà không tạo phòng đồng bộ chung. | Socket / User Module | Được theo dõi trên RAM (`soloWatchers` trong `socketHandler.ts`) chủ yếu phục vụ thống kê cho Admin (xem ai đang online). |
| **Blacklist Toàn cục (Global Blacklist)** | Bộ lọc hệ thống áp dụng cho phim, danh mục, hoặc quốc gia để ẩn chúng khỏi danh sách phòng công khai. | Admin Module, Room Controller | Được quản lý bởi Admin. Cache 5 phút (`BLACKLIST_CACHE_TTL_MS`). |
| **Blacklist Cá nhân (Personal Blacklist)** | Bộ lọc riêng biệt áp dụng thêm lên Blacklist toàn cục khi người dùng xem danh sách phòng công khai. | Admin Module, User Model | Được quản lý bởi Admin (chứ không phải người dùng tự thêm). |
| **Chế độ Bảo trì (Maintenance Mode)** | Trạng thái máy chủ do Admin bật, chặn các request REST API mới (trừ API Admin) và ngăn người dùng tham gia các phòng Socket.io. | `maintenanceMiddleware.ts`, Admin Module | |
