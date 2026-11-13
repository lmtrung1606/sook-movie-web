# Đặc tả Module Room (Room Module Specification)

## 1. Mục đích Module
Module Room chịu trách nhiệm quản lý các phiên xem chung (virtual watching sessions). Nó xử lý việc tạo phòng, tiếp nhận khách tham gia, đồng bộ hóa thời gian thực các trạng thái phát video (play, pause, seek, buffer), cũng như hệ thống chat và thả tim trong phòng.

## 2. Vai trò và Quyền hạn (Actors and Permissions)
*   **Chủ phòng (Host):** Người tạo ra phòng. Nắm quyền kiểm soát chính đối với vòng đời của phòng.
*   **Khách (Guest):** Người xem trong phòng. Có thể chat, thả tim. Ở phiên bản hiện tại, bất kỳ ai (Host hay Guest) đều có thể điều khiển trình phát video (play, pause, seek, v.v.).
*   **Admin:** Có thể theo dõi danh sách các phòng đang hoạt động và ép đóng (force-close) phòng.

## 3. Tiền điều kiện (Preconditions)
*   Hệ thống KHÔNG được ở trong chế độ Bảo trì (Maintenance Mode), trừ khi người dùng là Admin.
*   Server Socket.io phải đang chạy.

## 4. Luật Nghiệp vụ (Business Rules)
*   **Luật 1 (Sức chứa):** Một phòng chỉ chứa tối đa 5 người dùng cùng lúc.
*   **Luật 2 (Độc quyền Session):** Một người dùng đã đăng ký (xác định qua username) chỉ được phép có MỘT kết nối Socket duy nhất trên toàn ứng dụng.
*   **Luật 3 (Kế vị):** Nếu Host rời phòng, hệ thống tự động thăng cấp người dùng tiếp theo trong danh sách lên làm Host.
*   **Luật 4 (Hủy diệt):** Phòng sẽ ngay lập tức bị xóa khi người dùng cuối cùng rời đi.
*   **Luật 5 (Riêng tư):** Phòng riêng tư (Private) bắt buộc phải có mật khẩu để vào. Phòng công khai thì không.
*   **Luật 6 (Hiển thị):** Các phòng đang xem một bộ phim nằm trong Blacklist Toàn cục hoặc Cá nhân sẽ KHÔNG được hiển thị trong danh sách phòng công khai.
*   **Luật 7 (Truy cập):** Hệ thống chặn dứt khoát mọi kết nối tạo phòng, tham gia phòng, hoặc xem Solo nếu bộ phim vi phạm Blacklist (cả Toàn cục lẫn Cá nhân).

## 5. Yêu cầu Hệ thống (Requirements)

### Vòng đời của Phòng (Room Lifecycle)
*   **REQ-ROOM-001:** GIVEN (Cho trước) user đang kết nối WHEN (Khi) họ gửi sự kiện `join-room` với một `roomId` mới THEN (Thì) hệ thống SHALL (Phải) tạo phòng VÀ gán user đó làm Host.
*   **REQ-ROOM-002:** GIVEN phòng đã tồn tại WHEN user gửi `join-room` vào `roomId` đó THEN hệ thống SHALL thêm user vào làm Guest NẾU (IF) phòng đang có ít hơn 5 người.
*   **REQ-ROOM-003:** GIVEN phòng riêng tư đang tồn tại WHEN user cố gắng tham gia THEN hệ thống SHALL từ chối request NẾU mật khẩu cung cấp không khớp.
*   **REQ-ROOM-004:** GIVEN phòng đang tồn tại WHEN user cuối cùng ngắt kết nối THEN hệ thống SHALL xóa phòng khỏi bộ nhớ.
*   **REQ-ROOM-005:** GIVEN phòng đang có nhiều người WHEN Host ngắt kết nối THEN hệ thống SHALL chỉ định người dùng tiếp theo trong mảng làm Host mới VÀ SHALL thông báo cho cả phòng.

### Quản lý Phiên (Session Management)
*   **REQ-ROOM-006:** GIVEN user đã đăng nhập WHEN họ kết nối một session Socket mới THEN hệ thống SHALL ép ngắt kết nối của session cũ VÀ chuyển họ sang session mới.

### Đồng bộ Hóa Video (Playback Synchronization)
*   **REQ-ROOM-007:** GIVEN mọi người đang ở trong phòng WHEN một user gửi sự kiện `play`, `pause`, hoặc `seek` THEN hệ thống SHALL phát sóng (broadcast) nguyên bản sự kiện và mốc thời gian đó cho tất cả những người còn lại.
*   **REQ-ROOM-008:** GIVEN mọi người đang ở trong phòng WHEN một user gửi `change-episode` hoặc `change-server` THEN hệ thống SHALL cập nhật trạng thái của phòng (`currentServerIndex`, `currentEpIndex`) VÀ broadcast thay đổi (bao gồm mốc `currentTime` nếu chuyển nguồn âm thanh `Vietsub` ↔ `Thuyết Minh` ↔ `Lồng Tiếng`) cho những người còn lại mà không làm mất tập phim đang xem (vẫn tương thích ngược với payload số nguyên `serverIndex`).
*   **REQ-ROOM-009:** GIVEN mọi người đang ở trong phòng WHEN một user gửi `buffering` THEN hệ thống SHALL thông báo cho những người còn lại là có người đang load video.
*   **REQ-ROOM-014 (Đồng bộ AI Thuyết Minh):** GIVEN mọi người đang ở trong phòng WHEN một thành viên bật/tắt hoặc căn chỉnh độ lệch `Sync Offset` của `AI Thuyết Minh` (`sync-ai-dubbing`) THEN hệ thống SHALL lưu trạng thái đó vào phòng VÀ broadcast cho tất cả thành viên còn lại.

### Danh sách Phòng (Room Listing)
*   **REQ-ROOM-010:** GIVEN request lấy danh sách phòng công khai WHEN phim của một phòng trùng với slug trong Blacklist Toàn cục THEN hệ thống SHALL loại bỏ phòng đó khỏi kết quả trả về.
*   **REQ-ROOM-011:** GIVEN request lấy danh sách phòng công khai từ user đã đăng nhập WHEN phim của một phòng trùng với Blacklist Cá nhân của user đó THEN hệ thống SHALL loại bỏ phòng đó khỏi kết quả trả về.
*   **REQ-ROOM-012:** GIVEN user gửi sự kiện `join-room` hoặc `join-solo-watch` WHEN phim được chọn nằm trong Blacklist Toàn cục hoặc Blacklist Cá nhân THEN hệ thống SHALL từ chối kết nối VÀ trả về thông báo lỗi.

### Giao diện Người dùng (UI/UX)
*   **REQ-ROOM-013 (Danh sách thành viên):** GIVEN user đang ở trong phòng xem chung WHEN họ di chuột (hover) vào biểu tượng "con mắt" (Eye Icon) trên giao diện THEN hệ thống SHALL hiển thị một danh sách nhỏ (popover/tooltip) chứa Tên hiển thị (DisplayName) và Avatar của những người đang có mặt trong phòng.
