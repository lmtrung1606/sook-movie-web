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
*   **REQ-ROOM-015 (Đồng bộ Trạng thái cho Người vào sau & Chống giật lùi `0:00`):** GIVEN phòng xem chung đang ở mốc thời gian `T` và trạng thái `isPlaying` WHEN một thành viên vào sau hoặc F5 tải lại trang (`join-room`) THEN hệ thống SHALL trả về `currentTime` ước lượng hiện tại cùng `isPlaying` (và cho phép Host chốt chuẩn xác qua `sync-playback-state`), trình phát của người mới SHALL tự nhảy tới `T` mà KHÔNG phát ngược `play(0)` kéo lùi phòng.
*   **REQ-ROOM-016 (Khôi phục Phim từ Link Rút Gọn `/room/:roomId`):** GIVEN phòng đang tồn tại trên RAM WHEN người dùng mở trực tiếp `/room/:roomId` không kèm `?slug=` THEN callback `join-room` SHALL trả về `movie` (`slug`, `name`, `poster`) để giao diện tự tải phim và danh sách tập.
*   **REQ-ROOM-017 (Bộ đệm Lịch sử Chat trên RAM):** GIVEN phòng đang hoạt động WHEN thành viên gửi tin nhắn chat THEN hệ thống SHALL lưu tối đa 50 tin nhắn gần nhất trên RAM (`chatHistory`), trả lại khi `join-room`, và giải phóng hoàn toàn khi phòng đóng.
*   **REQ-ROOM-018 (Chuẩn hóa UI Sức chứa Phòng):** Modal tạo phòng xem chung SHALL hiển thị chính xác giới hạn *"Tối đa 5 người trong 1 phòng"*.
*   **REQ-SOLO-001 (Bền bỉ Reconnect & Tự Nhả `Solo Watch`):** Trang xem lẻ `/watch/:slug` SHALL tự đăng ký lại `join-solo-watch` khi Socket reconnect, gửi `leave-solo-watch` khi hết tập cuối (`ended`) hoặc khi tab ẩn + tạm dừng liên tục 15 phút, và tự nối lại ngay khi phát tiếp.

### Danh sách Phòng (Room Listing)
*   **REQ-ROOM-010:** GIVEN request lấy danh sách phòng công khai WHEN phim của một phòng trùng với slug trong Blacklist Toàn cục THEN hệ thống SHALL loại bỏ phòng đó khỏi kết quả trả về.
*   **REQ-ROOM-011:** GIVEN request lấy danh sách phòng công khai từ user đã đăng nhập WHEN phim của một phòng trùng với Blacklist Cá nhân của user đó THEN hệ thống SHALL loại bỏ phòng đó khỏi kết quả trả về.
*   **REQ-ROOM-012:** GIVEN user gửi sự kiện `join-room` hoặc `join-solo-watch` WHEN phim được chọn nằm trong Blacklist Toàn cục hoặc Blacklist Cá nhân THEN hệ thống SHALL từ chối kết nối VÀ trả về thông báo lỗi.

### Giao diện Người dùng (UI/UX)
*   **REQ-ROOM-013 (Danh sách thành viên):** GIVEN user đang ở trong phòng xem chung WHEN họ di chuột (hover) hoặc chạm (tap trên thiết bị cảm ứng Mobile qua `room-members-toggle`) vào biểu tượng "con mắt" (Eye Icon) trên giao diện THEN hệ thống SHALL hiển thị/ẩn một danh sách nhỏ (popover/tooltip) chứa Tên hiển thị (DisplayName) và Avatar của những người đang có mặt trong phòng.
*   **REQ-PLAYER-001..007 (Custom Netflix Player & Cử chỉ Cảm ứng Mobile):** Trình phát video tại cả trang Xem lẻ (`/watch/:slug`) và Phòng xem chung (`/room/:roomId`) SHALL sử dụng giao diện điều khiển tùy chỉnh chuẩn Netflix (`NetflixPlayerOverlay` gắn trên `<video playsInline>`):
    *   Hỗ trợ chạm đúp vùng Trái (`0%–35%`) / Phải (`65%–100%`) để tua `±10s`, chạm đơn nối tiếp trong `750ms` để cộng dồn lũy kế (`±10s → ±20s → ±30s...`) kèm sóng ripple và chỉ chốt 1 lệnh tua duy nhất sau `350ms`.
    *   Trên cảm ứng Mobile, chạm đơn 1 lần chỉ ẩn/hiện giao diện điều khiển (tự ẩn sau `3s`), không dừng phim nhầm; hỗ trợ nút Khóa cảm ứng màn hình `🔒` và Fullscreen đa nền tảng (Fullscreen API + Landscape trên Android/Desktop; CSS Pseudo-Fullscreen tràn viền trên iPhone iOS và tự fallback sang Pseudo-Fullscreen khi WebView lặng lẽ bỏ qua `requestFullscreen()`).
    *   Tính năng Nhấn giữ phát nhanh `2x` và Menu chọn tốc độ (`0.75x–2x`) CHỈ bật tại trang Xem lẻ (`allowSpeedControl=true`) và TẮT tại Phòng xem chung (`allowSpeedControl=false`) để bảo toàn đồng bộ thời gian thực giữa các thành viên.
*   **REQ-PIP-001..003 (Hình Trong Hình Dual-Engine & Dynamic Island MediaSession):**
    *   Trình phát tại `/watch/:slug` và `/room/:roomId` SHALL hỗ trợ Hình trong hình (Picture-in-Picture) qua cả 2 chuẩn W3C (`requestPictureInPicture`) và Apple WebKit iOS (`webkitSupportsPresentationMode('picture-in-picture')` / `webkitSetPresentationMode`), kèm nút PiP trên thanh điều khiển, phím tắt `P`, và khung trạng thái *"Đang phát ở chế độ Hình trong hình"* + nút *"Thu về khung phát"* không bị che khuất.
    *   Trình phát SHALL đồng bộ `navigator.mediaSession.metadata` (Tên phim, Tập phim, Poster) và các action handlers (`play`, `pause`, `seekbackward`, `seekforward`, `nexttrack` khi hợp lệ) cho Dynamic Island & Lock Screen.
*   **REQ-IOS18-001..004 (Tối ưu iPhone 18 / 18 Pro Max & Màn `19.5:9`):**
    *   Ứng dụng SHALL khai báo `viewport-fit=cover` và áp dụng vùng đệm an toàn `env(safe-area-inset-*)` để không bị Dynamic Island hoặc Home Indicator che khuất, chặn menu kính lúp mặc định của iOS Safari (`-webkit-touch-callout: none`), và giữ toàn bộ cụm nút điều khiển nằm gọn trên 1 hàng kể cả ở màn `360px`.
    *   Khi ở Fullscreen hoặc Pseudo-Fullscreen, trình phát SHALL hỗ trợ chuyển đổi tỷ lệ khung hình `Vừa khung` (`object-contain`) ↔ `Tràn viền` (`object-cover`) qua nút bấm hoặc cử chỉ Pinch-to-Zoom 2 ngón tay cho màn hình `19.5:9` (`956×440`).
    *   Khi đang ở Pseudo-Fullscreen trên iOS Safari / Chrome iOS (`webkitEnterFullscreen` được hỗ trợ), trình phát SHALL cung cấp nút **"Ẩn thanh web"** (`nfx-ios-native-fs`) để mở trình phát toàn màn hình gốc của iOS, ẩn hoàn toàn thanh địa chỉ và thanh công cụ trình duyệt, đồng thời tự thoát Pseudo-Fullscreen sạch sẽ qua sự kiện `webkitendfullscreen`.
*   **REQ-MOB-001..006 (Chuẩn Responsive Toàn Trang Mobile `360px–440px`):**
    *   Mọi ô `<input>` / `<select>` trên Mobile SHALL có cỡ chữ tối thiểu `16px` (`text-base md:text-sm` / `text-base sm:text-sm`) để ngăn iOS Safari tự động phóng to trang.
    *   Giao diện Mobile của `Watch`, `Room`, `ChatBox`, `Navbar`, `MovieDetail`, `Lobby`, `Profile`, `Filter`, `Login`, `Register` SHALL không tràn ngang (`scrollWidth <= innerWidth`), có nút quay về trang chủ trên header Phòng xem chung, hộp gợi ý chuyển tập nằm gọn trong khung `16:9`, và menu Mobile cuộn mượt khi xoay ngang.
*   **REQ-EP-001..004 (Phân cụm & Tìm nhanh Danh sách Tập phim Dài tập):**
    *   Cả trang Xem lẻ (`/watch/:slug`) và Phòng xem chung (`/room/:roomId`) SHALL dùng chung `EpisodeSelector` dạng lưới responsive (thay thế hàng vuốt ngang dài trên Mobile ở `Room.jsx`).
    *   Khi phim có `> 50` tập, danh sách SHALL tự động phân thành các cụm `50` tập (`1–50`, `51–100`, ...) và tự mở đúng cụm chứa tập đang phát (`currentEpIndex`).
    *   Khi phim có `> 24` tập, SHALL hiển thị ô tìm nhanh tập (`text-base md:text-sm` chống auto-zoom iOS) lọc toàn bộ danh sách và nút đảo chiều `Cũ nhất` ↔ `Mới nhất`.
*   **REQ-HLS-AD-001..005 (Lọc Quảng cáo HLS & Đồng bộ Tiếng–Hình):** Trình phát `Hls.js` tại `/watch/:slug` và `/room/:roomId` SHALL lọc sạch segment quảng cáo KKPhim qua `createAdFreeHlsConfig`, giữ lại đúng 1 thẻ `#EXT-X-DISCONTINUITY` và bảo toàn trạng thái `#EXT-X-KEY` tại điểm nối giữa các đoạn phim thật (không chèn thừa sau pre-roll), đồng thời áp dụng tham số AV sync (`maxAudioFramesDrift: 1`, `maxBufferHole: 0.5`, `nudgeOffset: 0.1`, `nudgeMaxRetry: 5`).
