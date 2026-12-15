# Đề xuất Thay đổi: Custom Netflix Video Player & Cử chỉ Cảm ứng Mobile (`netflix-custom-player-gestures`)

## 1. Phát biểu Vấn đề (Problem Statement)
Hiện tại cả trang Xem lẻ (`Watch.jsx`) và Phòng xem chung (`VideoPlayer.jsx` / `Room.jsx`) đều sử dụng thanh điều khiển mặc định `<video controls>` của trình duyệt và thiếu thuộc tính `playsInline`. Điều này gây ra 3 hạn chế lớn trên thiết bị di động và giao diện tổng thể:
1. Không có các thao tác cảm ứng quen thuộc kiểu Netflix: chạm đúp bên trái/phải để tua `±10s`, chạm liên tiếp cộng dồn lũy kế (`+10s → +20s → +30s...`), nhấn giữ phát nhanh `2x`, và khóa màn hình cảm ứng `🔒` khi nằm xem trên điện thoại.
2. Trên iPhone (iOS Safari), thiếu `playsInline` và dùng nút Fullscreen gốc của thẻ `<video>` khiến iOS chuyển sang trình phát hệ thống của Apple, che khuất toàn bộ lớp giao diện web (thông báo đồng bộ phòng chiếu, hiệu ứng tua, nút tập tiếp theo).
3. Giao diện thanh điều khiển xám mặc định của trình duyệt chưa đồng bộ với ngôn ngữ thiết kế Netflix Đỏ (`#E50914`) – Đen của Sook Movie, đồng thời `Watch.jsx` thiếu hệ thống phím tắt bàn phím chuẩn.

## 2. Mục tiêu (Goals)
- Xây dựng hệ thống điều khiển và cử chỉ cảm ứng chuẩn Netflix (`netflixPlayerCore.js` + `NetflixPlayerOverlay.jsx`) dùng chung cho cả **Xem lẻ (`/watch/:slug`)** và **Phòng xem chung (`/room/:roomId`)** mà không cần cài thêm thư viện ngoài.
- Hỗ trợ đầy đủ: Chạm đúp trái/phải tua `±10s` cộng dồn lũy kế chỉ chốt 1 lệnh tua duy nhất sau 350ms; chạm đơn ẩn/hiện controls trên mobile (không dừng phim nhầm); nhấn giữ phát nhanh `2x` & chọn tốc độ ở Xem lẻ (tự tắt ở Phòng xem chung để giữ đồng bộ); khóa cảm ứng màn hình `🔒`; thanh kéo tiến độ đỏ `#E50914` kèm buffer & xem trước mốc giờ; Fullscreen đa nền tảng (Native Fullscreen + Landscape trên Android/Desktop, CSS Pseudo-Fullscreen tràn viền trên iPhone iOS).
- Tương thích tuyệt đối với **AI Thuyết Minh (`useAIVoiceover`)** (không bị giật thanh âm lượng khi AI ducking) và **Socket Sync** của Phòng xem chung.

## 3. Phạm vi & Phi mục tiêu (Scope & Non-Goals)
- **Trong phạm vi:** `frontend/src/utils/netflixPlayerCore.js`, `frontend/src/components/NetflixPlayerOverlay.jsx`, `frontend/src/index.css`, `frontend/src/pages/Watch.jsx`, `frontend/src/components/VideoPlayer.jsx`, `frontend/src/pages/Room.jsx`, `frontend/tests/netflixPlayer.test.mjs`, cập nhật `specs/room/spec.md`.
- **Ngoài phạm vi (Non-Goals):** Không can thiệp độ sáng phần cứng hoặc âm lượng vật lý cấp hệ điều hành của thiết bị di động; không thay đổi hợp đồng API Backend hay thêm package npm mới.
