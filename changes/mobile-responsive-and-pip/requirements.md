# Yêu cầu Nghiệp vụ (`mobile-responsive-and-pip`)

## Phase 1: Hình Trong Hình (Picture-in-Picture) & Dynamic Island MediaSession
* **REQ-PIP-001 (Dual-Engine PiP cho iOS WebKit & W3C):**
  * **GIVEN** thẻ `<video>` đang phát hoặc đã nạp metadata
  * **WHEN** kiểm tra hỗ trợ và kích hoạt Hình trong hình (`toggleVideoPip`)
  * **THEN** hệ thống **SHALL** hỗ trợ đồng thời chuẩn W3C (`document.pictureInPictureEnabled` / `video.requestPictureInPicture`) VÀ chuẩn Apple WebKit (`video.webkitSupportsPresentationMode('picture-in-picture')` / `video.webkitSetPresentationMode`).
* **REQ-PIP-002 (Nút PiP trên Thanh Netflix, Phím tắt `P` & Trạng thái Nổi):**
  * **GIVEN** trình duyệt hỗ trợ một trong hai chuẩn PiP
  * **WHEN** người dùng bấm nút PiP trên thanh điều khiển (hoặc phím `P` trên bàn phím)
  * **THEN** video **SHALL** chuyển sang cửa sổ nổi Hình trong hình (tự thu gọn Pseudo-Fullscreen nếu đang bật), hiển thị khung trạng thái *"Đang phát ở chế độ Hình trong hình"* kèm nút *"Thu về khung phát"* trong khung chính.
* **REQ-PIP-003 (Tích hợp `navigator.mediaSession` cho Dynamic Island & Lock Screen):**
  * **GIVEN** người dùng đang xem phim tại `/watch/:slug` hoặc `/room/:roomId`
  * **WHEN** thông tin phim và tập phim đã tải xong
  * **THEN** trình phát **SHALL** cập nhật `navigator.mediaSession.metadata` (Tên phim, Tập phim, Poster) và các action handlers (`play`, `pause`, `seekbackward`, `seekforward`, `nexttrack` khi hợp lệ).

## Phase 2: Tối ưu Khung Player cho iPhone 18 / 18 Pro Max & Mobile
* **REQ-IOS18-001 (`viewport-fit=cover` & Safe-Area Dynamic Island / Home Indicator):**
  * **GIVEN** người dùng mở web trên dòng iPhone có Dynamic Island và thanh Home Indicator
  * **WHEN** xoay dọc hoặc xoay ngang ở chế độ Fullscreen / Pseudo-Fullscreen
  * **THEN** trang **SHALL** khai báo `viewport-fit=cover` và tự đệm `env(safe-area-inset-*)` để thanh kéo đỏ cùng các nút điều khiển không bị che bởi Dynamic Island hay trùng vùng vuốt Home Indicator.
* **REQ-IOS18-002 (Phóng Tràn Viền Màn `19.5:9` & Pinch-to-Zoom trong Fullscreen):**
  * **GIVEN** người dùng đang xem ở chế độ Fullscreen hoặc Pseudo-Fullscreen
  * **WHEN** người dùng bấm nút chuyển tỷ lệ khung hình (`Vừa khung` ↔ `Tràn viền`) hoặc chụm/tách 2 ngón tay trên màn hình cảm ứng
  * **THEN** khung video **SHALL** chuyển đổi mượt giữa `object-contain` (giữ nguyên khung gốc) và `object-cover` (lấp đầy toàn màn `19.5:9`).
* **REQ-IOS18-003 (Chống Kính Lúp Safari & Vùng Chạm Chuẩn Mobile):**
  * **GIVEN** người dùng thao tác cảm ứng trên trình phát ở màn hình `360px – 440px`
  * **WHEN** nhấn giữ `2x` hoặc bấm các nút điều khiển
  * **THEN** khung Player **SHALL** chặn menu callout/highlight mặc định của iOS Safari và bố trí hàng nút điều khiển gọn gàng, không tràn hay chồng lấp.
* **REQ-IOS18-004 (Nút Toàn màn hình gốc iOS ẩn thanh địa chỉ Chrome/Safari):**
  * **GIVEN** người dùng đang ở chế độ Pseudo-Fullscreen trên iOS Safari hoặc Chrome iOS (`webkitEnterFullscreen` khả dụng)
  * **WHEN** bấm nút **"Ẩn thanh web"** (`nfx-ios-native-fs`)
  * **THEN** hệ thống **SHALL** gọi `video.webkitEnterFullscreen()` để ẩn 100% thanh URL/toolbar của trình duyệt iOS và tự dọn Pseudo-Fullscreen qua `webkitendfullscreen`.

## Phase 3: Tối ưu Responsive Toàn Diện Các Trang Mobile (`360px – 440px` & Landscape)
* **REQ-MOB-001 (Chống iOS Safari Auto-Zoom trên Ô Nhập Liệu):** Tất cả các ô `<input>` và `<select>` tương tác trên Mobile (`Navbar`, `ChatBox`, `MovieDetail`, `Room`, `Lobby`, `Login`, `Register`) **SHALL** có cỡ chữ tối thiểu `16px` (`text-base md:text-sm`) trên viewport di động để ngăn iOS Safari tự phóng to trang.
* **REQ-MOB-002 (Khung Chuyển Tập Tiếp Theo Vừa Khít Khung `16:9` Mobile):** Khung `showNextEpPrompt` tại `Watch.jsx` **SHALL** co giãn chữ và khoảng cách phù hợp để nằm gọn trong khung `aspect-video` trên màn hình `360px–440px`.
* **REQ-MOB-003 (Tối ưu Phòng Xem Chung Mobile):** `Room.jsx` & `ChatBox.jsx` **SHALL** có nút quay về Trang chủ trên thanh tiêu đề, cho phép chạm mở/đóng danh sách thành viên (icon con mắt) trên cảm ứng, hộp chọn GIF không tràn ngang, và đệm `safe-area-inset-bottom` cho ô nhập chat.
* **REQ-MOB-004..006 (Tối ưu `MovieDetail`, `Navbar`, `Profile`, `AIVoiceoverPanel`):** Đảm bảo không tràn ngang (`scrollWidth <= innerWidth`), menu Mobile cuộn được khi xoay ngang, chọn gợi ý tìm kiếm bằng `onPointerDown` mượt trên iOS, và nút bấm/tiêu đề trang Hồ sơ cân đối trên mọi kích thước điện thoại.
