# Danh sách Công việc (`harden-hls-ad-av-sync`)

- [x] **TASK-01 (`REQ-HLS-AD-004`):** Bổ sung bảo toàn `#EXT-X-KEY` qua các đoạn cắt quảng cáo trong `stripHlsAds` (`frontend/src/utils/hlsAdFilter.js`).
- [x] **TASK-02 (`REQ-HLS-AD-005`):** Thêm các tham số `Hls.js` chống lệch tiếng–hình & vượt micro-gap (`maxAudioFramesDrift`, `maxBufferHole`, `nudgeOffset`, `nudgeMaxRetry`) vào `createAdFreeHlsConfig`.
- [x] **TASK-03 (Tests & Live Verification):** Bổ sung unit test trong `frontend/tests/hlsAdFilter.test.mjs`, chạy `npm --prefix frontend test` + `vite build`, và kiểm thử Live Browser E2E phát video thực tế.
