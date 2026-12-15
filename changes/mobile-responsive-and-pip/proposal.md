# Đề xuất Thay đổi: Khôi phục & Nâng cấp Hình Trong Hình (PiP) + Tối ưu Responsive Toàn diện Mobile & iPhone 18 / 18 Pro Max (`mobile-responsive-and-pip`)

## 1. Phát biểu Vấn đề (Problem Statement)
1. **Thiếu nút Hình trong hình (PiP) trên Custom Netflix Controls:** Khi chuyển từ `<video controls>` mặc định sang `NetflixPlayerOverlay`, nút PiP gốc của trình duyệt không còn hiển thị. Cần khôi phục và nâng cấp nút PiP ngay trên thanh điều khiển Netflix hỗ trợ cả **Apple WebKit Presentation Mode** (iPhone / iPad Safari) lẫn **W3C Picture-in-Picture API** (Chrome / Android / Desktop), kèm tích hợp `navigator.mediaSession` cho **Dynamic Island & Màn hình khóa iPhone**.
2. **Tối ưu đặc thù dòng iPhone 18 (`~402×874`) & iPhone 18 Pro Max (`~440×956`, tỷ lệ `19.5:9`):**
   - `frontend/index.html` chưa có `viewport-fit=cover`, làm mất khả năng đọc `env(safe-area-inset-*)` để né Dynamic Island khi xoay ngang và né thanh vuốt Home Indicator ở đáy màn hình.
   - Chưa có chế độ phóng **Tràn viền (`object-cover` / Pinch-to-Zoom)** cho màn hình siêu dài `19.5:9` khi xem Fullscreen.
3. **Các điểm nghẽn Responsive Mobile trên toàn ứng dụng (`360px – 440px` & Xoay ngang):**
   - Các ô `<input>` có `font-size: 14px` (`text-sm`) tại `ChatBox.jsx`, `Navbar.jsx`, `MovieDetail.jsx`, `Lobby.jsx`, `Login.jsx`, `Register.jsx` gây lỗi iOS Safari tự phóng to (auto-zoom) lệch khung trang khi mở bàn phím ảo.
   - Khung chuyển tập `showNextEpPrompt` ở `Watch.jsx` quá cao so với khung `16:9` trên điện thoại.
   - Trang `Room.jsx` thiếu nút thoát nhanh về Trang chủ trên thanh đầu trang mobile, danh sách thành viên (icon con mắt) chỉ mở khi hover chuột (chưa hỗ trợ chạm mở trên cảm ứng), và khung chat cần đệm đáy an toàn `safe-area-inset-bottom`.
   - Hero banner của `MovieDetail.jsx`, menu mở rộng của `Navbar.jsx` khi xoay ngang, và tiêu đề `48px` cứng của `Profile.jsx` cần chuẩn hóa co giãn mượt từ `360px` đến `440px`.

## 2. Mục tiêu (Goals)
- Khôi phục 100% khả năng bật/tắt **Hình trong hình (PiP)** trên iPhone (iOS Safari/Chrome), Android và Desktop ngay trên thanh Netflix ở cả `/watch/:slug` và `/room/:roomId`, đồng bộ metadata & nút tua `±10s` với Dynamic Island.
- Tối ưu trọn vẹn hiển thị & điểm chạm (`>= 40–44px`, né Dynamic Island & Home Indicator, phóng Tràn viền `19.5:9`) cho dòng iPhone 18 / 18 Pro Max và toàn bộ thiết bị di động.
- Đảm bảo `0` tràn ngang (`scrollWidth <= innerWidth`) và `0` lỗi auto-zoom input trên mọi trang chính của ứng dụng.

## 3. Phạm vi & Phi mục tiêu (Scope & Non-Goals)
- **Trong phạm vi:** `frontend/index.html`, `frontend/src/index.css`, `frontend/src/utils/netflixPlayerCore.js`, `frontend/src/components/NetflixPlayerOverlay.jsx`, `frontend/src/components/VideoPlayer.jsx`, `frontend/src/components/Navbar.jsx`, `frontend/src/components/ChatBox.jsx`, `frontend/src/components/AIVoiceoverPanel.jsx`, `frontend/src/pages/Watch.jsx`, `frontend/src/pages/Room.jsx`, `frontend/src/pages/MovieDetail.jsx`, `frontend/src/pages/Lobby.jsx`, `frontend/src/pages/Profile.jsx`, `frontend/src/pages/Login.jsx`, `frontend/src/pages/Register.jsx`, tests & `specs/`.
- **Ngoài phạm vi:** Không thay đổi logic Backend hay thêm thư viện npm mới.
