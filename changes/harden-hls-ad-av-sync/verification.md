# Báo cáo Kiểm chứng (`harden-hls-ad-av-sync`)

| Mã Yêu Cầu | Trạng Thái | File Code | Kiểm Thử & Kết Quả |
| :--- | :---: | :--- | :--- |
| `REQ-HLS-AD-004` | ✅ PASS | `frontend/src/utils/hlsAdFilter.js` | Unit test (`hlsAdFilter.test.mjs` — `34/34` suite PASS): kiểm chứng trường hợp segment 1 dùng `AES-128`, block ad đặt `METHOD=NONE`, segment 2 không mã hóa nối ngay sau đó tự chèn lại `#EXT-X-KEY:METHOD=NONE` sau `#EXT-X-DISCONTINUITY` mà không làm mất key hay thừa tag ở pre-roll. |
| `REQ-HLS-AD-005` | ✅ PASS | `frontend/src/utils/hlsAdFilter.js` | `createAdFreeHlsConfig` trả về `pLoader` + `maxAudioFramesDrift: 1`, `maxBufferHole: 0.5`, `nudgeOffset: 0.1`, `nudgeMaxRetry: 5` cho cả `Watch.jsx` & `VideoPlayer.jsx`; `npm --prefix frontend run build` PASS. |
| Live E2E | ✅ PASS | `Watch.jsx`, `hlsAdFilter.js` | Kiểm thử phát thực tế `/watch/tham-tu-lung-danh-conan` (nguồn KKPhim HLS `24:29`, `44` HLS requests HTTP `200`, `0` console errors): chạy mượt `00:02` → `00:04`, tua 2 lần `+10s` lên `00:27/24:29` không khựng hình/lỗi. |
