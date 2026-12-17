# Thiết kế Kỹ thuật (`harden-hls-ad-av-sync`)

1. **`frontend/src/utils/hlsAdFilter.js`:**
   - Theo dõi `lastActiveKeyLine` trước khi vào section ad và trạng thái `#EXT-X-KEY` trong section giữ lại sau ad: nếu section trước ad đang dùng khóa giải mã (`METHOD=AES-128`), section ad ghi đè `METHOD=NONE` rồi bị xóa, hoặc ngược lại, đảm bảo section phim kế tiếp không bị mất context `#EXT-X-KEY` nếu nó không tự khai báo lại.
   - Trong `createAdFreeHlsConfig(HlsClass)`, trả về:
     - `pLoader: AdFreePlaylistLoader`
     - `maxAudioFramesDrift: 1` (ép `Hls.js` căn chỉnh lại audio drift > 1 AAC frame ~21ms)
     - `maxBufferHole: 0.5` (vượt micro-gap an toàn sau điểm cắt ad)
     - `nudgeOffset: 0.1`, `nudgeMaxRetry: 5` (tự nhích qua lỗ hổng keyframe nhỏ để tránh đứng hình trong khi tiếng chạy tiếp)
2. **Tích hợp sẵn có (`Watch.jsx` & `VideoPlayer.jsx`):**
   - Cả 2 nơi đã dùng `new Hls(createAdFreeHlsConfig(Hls))`, nên không cần sửa giao diện hay thêm tải backend.
3. **Kiểm thử (`frontend/tests/hlsAdFilter.test.mjs` & Live Browser E2E):**
   - Unit test case bảo toàn `#EXT-X-KEY` + kiểm tra các tham số AV sync trong `createAdFreeHlsConfig`.
   - Live Browser E2E trên nguồn KKPhim thực tế để xác nhận video phát mượt, `0` console error, và `readyState` / `currentTime` tiến đều.
