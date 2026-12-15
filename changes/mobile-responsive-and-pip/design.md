# Thiết kế Kỹ thuật (`mobile-responsive-and-pip`)

## 1. Dual-Engine Picture-in-Picture & MediaSession (`netflixPlayerCore.js` & `NetflixPlayerOverlay.jsx`)
- **`isPipSupported(videoEl, doc = document)`**:
  - Trả về `true` nếu:
    1. Chuẩn W3C: `Boolean(doc?.pictureInPictureEnabled && videoEl && !videoEl.disablePictureInPicture && typeof videoEl.requestPictureInPicture === 'function')`, HOẶC
    2. Chuẩn Apple WebKit (iPhone / iPad Safari): `Boolean(videoEl && typeof videoEl.webkitSupportsPresentationMode === 'function' && videoEl.webkitSupportsPresentationMode('picture-in-picture') && typeof videoEl.webkitSetPresentationMode === 'function')`.
- **`isVideoInPip(videoEl, doc = document)`**:
  - `Boolean((doc?.pictureInPictureElement && doc.pictureInPictureElement === videoEl) || videoEl?.webkitPresentationMode === 'picture-in-picture')`.
- **`toggleVideoPip(videoEl, doc = document)`**:
  - Nếu đang ở trong PiP:
    - Nếu `doc?.pictureInPictureElement === videoEl && typeof doc.exitPictureInPicture === 'function'` → `await doc.exitPictureInPicture()`.
    - Ngược lại nếu `videoEl?.webkitPresentationMode === 'picture-in-picture'` → `videoEl.webkitSetPresentationMode('inline')`.
    - Trả về `{ active: false }`.
  - Nếu chưa ở trong PiP:
    - Yêu cầu `videoEl.readyState >= 1` (nếu chưa có metadata, trả về `{ active: false, reason: 'not-ready' }`).
    - Ưu tiên `videoEl.requestPictureInPicture()` nếu `doc?.pictureInPictureEnabled && typeof videoEl.requestPictureInPicture === 'function'`; nếu không có hoặc ném lỗi trên WebKit iOS thì fallback sang `videoEl.webkitSetPresentationMode('picture-in-picture')`.
    - Trả về `{ active: true }`.
- **Sự kiện đồng bộ PiP trên `<video>`**:
  - Lắng nghe cả `enterpictureinpicture`, `leavepictureinpicture`, và `webkitpresentationmodechanged` để cập nhật `isPipActive`.
- **`navigator.mediaSession`**:
  - Cập nhật `MediaMetadata` với `title`, `artist: subtitle ? `${subtitle} • Sook Movie` : 'Sook Movie'`, và `artwork` từ `poster` (nếu có URL hợp lệ).
  - Gắn handlers an toàn trong `try/catch` cho `play`, `pause`, `seekbackward` (`-10s`), `seekforward` (`+10s`), và `nexttrack` (khi `hasNextEpisode && typeof onNextEpisode === 'function'`).

## 2. Safe-Area Dynamic Island / Home Indicator & Zoom-to-Fill `19.5:9`
- **`frontend/index.html`**:
  - `<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />`
  - `<meta name="theme-color" content="#141414" />`
  - `<meta name="apple-mobile-web-app-capable" content="yes" />`
  - `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />`
- **`frontend/src/index.css`**:
  - Class `.nfx-touch-guard`: `-webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; user-select: none; -webkit-user-select: none;`
  - Class `.nfx-fs-safe-pad`: khi ở chế độ Fullscreen / Pseudo-Fullscreen, đệm trái/phải `max(0.85rem, env(safe-area-inset-left))` / `max(0.85rem, env(safe-area-inset-right))`, đệm đỉnh `max(0.75rem, env(safe-area-inset-top))`, và đệm đáy `max(0.75rem, calc(env(safe-area-inset-bottom) + 0.35rem))`.
- **Zoom-to-Fill (`videoFitMode`: `'contain' | 'cover'`)**:
  - Đồng bộ class trên thẻ `<video>` thông qua `videoRef.current.style.objectFit = videoFitMode` (tự reset về `'contain'` khi thoát Fullscreen để ở khung `16:9` thường không bao giờ bị cắt hình!).
  - Trong Fullscreen (`anyFullscreen === true`), hiển thị nút chuyển nhanh `Vừa khung` ↔ `Tràn viền` (`data-testid="nfx-fit-toggle"`) VÀ hỗ trợ cử chỉ 2 ngón tay `TouchEvent` (`onTouchStart` / `onTouchMove` tính khoảng cách Euclid giữa 2 điểm chạm: kéo giãn `> 1.18x` → `'cover'`, thu hẹp `< 0.84x` → `'contain'`).

## 3. Tối ưu Responsive Toàn Trang Mobile (`360px – 440px` & Xoay ngang)
- **Inputs `>= 16px` trên Mobile:** Dùng `text-base md:text-sm` trên các `<input>` / `<select>` tại `Navbar.jsx`, `ChatBox.jsx`, `MovieDetail.jsx`, `Room.jsx` (ô mật khẩu), `Lobby.jsx`, `Login.jsx`, `Register.jsx`.
- **`Room.jsx` & `ChatBox.jsx`:**
  - Thêm nút `←` / link `SOOK` gọn đẹp ở thanh tiêu đề `Room.jsx`.
  - Thêm state `showMembersList` bật/tắt khi chạm vào nút con mắt `👁` (kèm đóng khi chạm ra ngoài), vẫn giữ `group-hover` trên PC.
  - Sửa popup GIF ở `ChatBox.jsx` thành `w-[min(17rem,calc(100vw-2rem))]` và thêm `pb-[max(0.35rem,env(safe-area-inset-bottom))]` cho thanh nhập chat.
- **`Watch.jsx`, `MovieDetail.jsx`, `Navbar.jsx`, `Profile.jsx`, `AIVoiceoverPanel.jsx`:**
  - Tinh chỉnh kích thước chữ, padding và flex-wrap để hiển thị cân đối, không tràn ngang trên toàn dải `360px`, `375px`, `402px` (iPhone 18), `440px` (iPhone 18 Pro Max) và xoay ngang `956×440`.
