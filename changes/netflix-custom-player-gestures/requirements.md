# Yêu cầu Nghiệp vụ (`netflix-custom-player-gestures`)

* **REQ-PLAYER-001 (Chạm đúp Tua `±10s` & Cộng dồn Lũy kế kiểu Netflix):**
  * **GIVEN** trình phát video đang mở ở chế độ không khóa màn hình
  * **WHEN** người dùng chạm đúp vào vùng bên trái (`0%–35%`) hoặc vùng bên phải (`65%–100%`) trong vòng `300ms`, VÀ/HOẶC tiếp tục chạm đơn liên tiếp cùng phía trong cửa sổ chuỗi (`750ms`)
  * **THEN** hệ thống **SHALL** cộng dồn lũy kế `-10s, -20s, -30s...` (bên trái) hoặc `+10s, +20s, +30s...` (bên phải, giới hạn trong `[0, duration]`), hiển thị hiệu ứng sóng ripple kèm tổng giây cộng dồn tức thì, và **CHỈ** chốt thực thi gán `video.currentTime` **1 lần duy nhất** sau `350ms` kể từ cú chạm cuối cùng.

* **REQ-PLAYER-002 (Phân tách Chạm đơn Mobile vs Click Chuột Desktop):**
  * **GIVEN** trình phát video đang hoạt động
  * **WHEN** người dùng chạm đơn 1 lần bằng cảm ứng (`pointerType === 'touch'`) mà không chạm lần 2 trong `300ms`
  * **THEN** hệ thống **SHALL** chỉ chuyển đổi trạng thái **Ẩn / Hiện giao diện điều khiển** (tự ẩn sau `3000ms` khi video đang phát) mà **KHÔNG** tự động tạm dừng video; ngược lại trên Desktop (`pointerType === 'mouse'`), click đơn vào vùng khung hình **SHALL** Play/Pause và double-click **SHALL** bật/tắt Fullscreen.

* **REQ-PLAYER-003 (Nhấn giữ Phát nhanh `2x` ở Chế độ Xem lẻ):**
  * **GIVEN** trình phát có `allowSpeedControl === true` (trang Xem lẻ `/watch/:slug`) và không khóa màn hình
  * **WHEN** người dùng nhấn giữ trên vùng khung hình từ `420ms` trở lên (di chuyển `< 12px`)
  * **THEN** hệ thống **SHALL** tạm nâng `video.playbackRate = 2.0` kèm nhãn `"⚡ Tốc độ 2x"`, và ngay khi nhấc ngón tay (`pointerup` / `pointercancel`) **SHALL** khôi phục lại tốc độ phát trước đó của người dùng.

* **REQ-PLAYER-004 (Khóa Cảm ứng Màn hình `🔒`):**
  * **GIVEN** người dùng bật nút Khóa màn hình (`🔒`) trên thanh điều khiển
  * **WHEN** người dùng chạm đơn, chạm đúp hoặc nhấn giữ vào bất kỳ vùng nào trên khung hình
  * **THEN** hệ thống **SHALL** chặn toàn bộ lệnh tua, dừng phim hoặc đổi tốc độ, và chỉ hiển thị nút nổi `"🔒 Chạm để mở khóa"` (tự ẩn sau `2.5s`) cho đến khi người dùng bấm mở khóa.

* **REQ-PLAYER-005 (Thanh Điều khiển Netflix, Chống Xung đột Âm lượng AI & Fullscreen iOS/Android):**
  * **GIVEN** giao diện điều khiển tùy chỉnh đang gắn trên thẻ `<video playsInline>`
  * **WHEN** người dùng kéo thanh tiến độ đỏ `#E50914`, chỉnh âm lượng, hoặc bấm nút Fullscreen
  * **THEN** thanh âm lượng **SHALL** giữ mức `userVolume` độc lập không bị giật khi `useAIVoiceover` hạ âm nền (ducking); nút Fullscreen **SHALL** dùng Fullscreen API gốc (+ khóa xoay ngang `landscape` nếu trình duyệt hỗ trợ) và tự động fallback sang chế độ Tràn viền CSS (`fixed inset-0 z-[9999]`) trên iPhone iOS Safari.

* **REQ-PLAYER-006 (Tích hợp Trang Xem Lẻ `Watch.jsx`):**
  * **GIVEN** người dùng xem phim tại `/watch/:slug`
  * **WHEN** video phát trên Mobile hoặc Desktop
  * **THEN** trình phát **SHALL** sử dụng `NetflixPlayerOverlay` với `allowSpeedControl={true}`, hỗ trợ nút *Tập tiếp theo* (khi còn tập sau), phím tắt bàn phím (`Space`/`K`, `←`/`→`, `F`, `M`), và bảo toàn 100% tính năng lưu `watchHistory`, `Solo Watch` cùng `AIVoiceoverPanel`.

* **REQ-PLAYER-007 (Tích hợp Phòng Xem Chung `Room.jsx` / `VideoPlayer.jsx` Không Lệch Đồng bộ):**
  * **GIVEN** nhiều người dùng đang ở trong `/room/:roomId`
  * **WHEN** một thành viên sử dụng thanh điều khiển Netflix hoặc chạm đúp cộng dồn `±10s` trên Mobile
  * **THEN** `NetflixPlayerOverlay` **SHALL** đặt `allowSpeedControl={false}` (ẩn tốc độ `2x`), và chuỗi chạm đúp cộng dồn (ví dụ 3 lần = `+30s`) **SHALL** chỉ phát đúng **1 sự kiện `seek`** tới các thành viên còn lại sau khi chốt chuỗi chạm.
