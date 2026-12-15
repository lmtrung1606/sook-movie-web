# Thiết kế Kỹ thuật (`netflix-custom-player-gestures`)

## 1. State Machine Cử chỉ Cộng dồn (`frontend/src/utils/netflixPlayerCore.js`)
Tách toàn bộ thuật toán phân vùng chạm, cửa sổ thời gian chạm đúp, cộng dồn lũy kế và định dạng thời gian thành pure JS module để kiểm thử đơn vị độc lập 100%:

- **`classifyTapZone(clientX, rectLeft, rectWidth)`**:
  - Tính tỷ lệ ngang `ratio = (clientX - rectLeft) / rectWidth`.
  - `ratio < 0.35` → `'left'`; `ratio > 0.65` → `'right'`; còn lại → `'center'`.
- **`clampSeekTime(baseTime, deltaSec, duration)`**:
  - Nếu `Number.isFinite(duration) && duration > 0`, kẹp trong `[0, Math.max(0, duration - 0.25)]`, ngược lại `Math.max(0, baseTime + deltaSec)`.
- **`createCumulativeSeekController(options)`**:
  - Tham số: `stepSec = 10`, `doubleTapWindowMs = 300`, `streakWindowMs = 750`, `commitDelayMs = 350`, `getCurrentTime`, `getDuration`, `onSingleTap`, `onStreakUpdate`, `onCommitSeek`, `onStreakEnd`.
  - Trạng thái nội bộ:
    - `pendingTap`: `{ side, timestamp, timerId } | null` — cú chạm thứ nhất đang chờ xem có cú chạm thứ hai trong `300ms` không.
    - `activeStreak`: `{ side: 'left' | 'right', baseTime: number, totalDeltaSec: number, targetTime: number, tapCount: number, pulseSeq: number, lastTapAt: number, commitTimerId, hideTimerId } | null`.
  - Luồng chuyển trạng thái khi `registerTap(side, now = Date.now())`:
    1. Nếu `activeStreak` đang tồn tại VÀ `activeStreak.side === side` VÀ `(now - activeStreak.lastTapAt) <= streakWindowMs`:
       - **Cộng dồn ngay từ cú chạm đơn tiếp theo:** `totalDeltaSec += (side === 'left' ? -stepSec : stepSec)`.
       - Tính `targetTime = clampSeekTime(activeStreak.baseTime, totalDeltaSec, getDuration())`.
       - Tăng `tapCount += 1`, `pulseSeq += 1`, cập nhật `lastTapAt = now`.
       - Reset `commitTimerId` (`350ms`) và `hideTimerId` (`750ms`).
       - Gọi `onStreakUpdate({ ... })`.
    2. Nếu `activeStreak` đang tồn tại nhưng người dùng chạm **đổi sang bên đối diện** (`side !== activeStreak.side` và `side !== 'center'`):
       - Chốt (`flushCommit()`) chuỗi bên cũ ngay lập tức, sau đó ghi nhận cú chạm mới làm `pendingTap` cho bên mới.
    3. Nếu `side === 'center'`:
       - Nếu có `activeStreak`, chốt `flushCommit()`.
       - Chạm vùng giữa trên touch gọi `onSingleTap('center')` ngay (hoặc sau cửa sổ ngắn) để ẩn/hiện controls tức thì không trễ!
    4. Nếu chưa có `activeStreak` và `side` là `'left'` hoặc `'right'`:
       - Nếu `pendingTap` cùng `side` và `(now - pendingTap.timestamp) <= doubleTapWindowMs`:
         - Hủy `pendingTap.timerId` → **Khởi tạo `activeStreak`** với `baseTime = getCurrentTime()`, `totalDeltaSec = side === 'left' ? -stepSec : stepSec`, `tapCount = 1`, `pulseSeq = 1`.
         - Gọi `onStreakUpdate(...)`, đặt `commitTimerId` (`350ms`) và `hideTimerId` (`750ms`).
       - Ngược lại: xóa `pendingTap` cũ (nếu khác bên, gọi `onSingleTap`), tạo `pendingTap` mới với timer `300ms` → hết `300ms` không có chạm thứ 2 thì gọi `onSingleTap(side)`.

## 2. Giao diện `NetflixPlayerOverlay.jsx`
- **Cấu trúc lớp (Z-Index Layering):**
  1. `z-0`: Thẻ `<video playsInline webkit-playsinline="true" className="w-full h-full object-contain bg-black" />` (không dùng `controls` mặc định).
  2. `z-10`: Vùng bắt cử chỉ `GestureSurface` (`touch-action: manipulation` để chặn browser double-tap zoom trên Safari/Chrome mobile nhưng vẫn cho phép cuộn trang dọc khi chạm kéo ngoài thao tác tua).
  3. `z-20`: Hiệu ứng **Netflix Cumulative Ripple** bán nguyệt 2 cánh trái/phải (`pointer-events-none`), hiển thị icon mũi tên kép phát sáng + chữ `-10s` / `+20s` / `+30s` + mốc giờ đích `14:20`.
  4. `z-25`: Nhãn nổi trên đỉnh `"⚡ Tốc độ 2x"` khi đang nhấn giữ (`isHoldSpeedActive`).
  5. `z-30`: Lớp Controls Overlay của Netflix (Gradient mờ trên & dưới, cụm 3 nút lớn giữa màn hình `↺ 10` – `Play/Pause` – `10 ↻`, thanh Scrub Bar đỏ `#E50914` với chấm tròn phóng to khi chạm/kéo + tooltip thời gian, cụm nút đáy: Play/Pause, `±10s`, Loa & thanh Âm lượng, Đồng hồ `Current / Duration`, Tập tiếp theo, Tốc độ `0.75x–2x` nếu `allowSpeedControl`, Khóa màn hình `🔒`, Toàn màn hình `⛶`).
  6. `z-40+`: Các lớp đặc thù của Phòng xem chung (`autoplayBlocked` nút `"🔊 Nhấn để phát đồng bộ cùng phòng"` và `bufferingMsg` `"Bạn kia đang load video..."`) luôn nổi cao nhất để không bị che.

## 3. Chiến lược Fullscreen Đa Nền Tảng (Desktop + Android + iPhone iOS)
- Hàm `toggleFullscreen()`:
  1. Nếu đang ở `isPseudoFullscreen === true` → tắt `setIsPseudoFullscreen(false)` + mở khóa cuộn `document.body.style.overflow = ''`.
  2. Nếu `document.fullscreenElement || document.webkitFullscreenElement` đang bật → gọi `exitFullscreen()` + `screen.orientation?.unlock?.()`.
  3. Khi bật Fullscreen:
     - Ưu tiên `containerEl.requestFullscreen()` (hoặc `containerEl.webkitRequestFullscreen()` trên iPad/Desktop Safari), kèm `screen.orientation?.lock?.('landscape').catch(() => {})` cho Android.
     - Nếu trình duyệt không hỗ trợ `requestFullscreen` trên `div` (đặc trưng của **iPhone Safari / Chrome iOS**) hoặc Promise bị reject → bật `setIsPseudoFullscreen(true)`: container tự chuyển sang `fixed inset-0 z-[9999] w-screen h-[100dvh] bg-black rounded-none border-none`, khóa cuộn `body`, giữ nguyên 100% lớp cảm ứng chạm đúp `±10s` cộng dồn và thông báo phòng chiếu!
