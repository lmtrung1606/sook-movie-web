# Yêu cầu Nghiệp vụ (`harden-hls-ad-av-sync`)

* **REQ-HLS-AD-004 (Bảo toàn `#EXT-X-KEY` & Timeline qua điểm cắt Quảng cáo):**
  * **GIVEN** playlist `.m3u8` có chứa khối quảng cáo xen giữa các đoạn phim thật (hoặc ở đầu phim)
  * **WHEN** `stripHlsAds` loại bỏ khối quảng cáo
  * **THEN** hệ thống **SHALL** giữ lại đúng 1 thẻ `#EXT-X-DISCONTINUITY` ở ranh giới nối giữa 2 đoạn phim thật, không chèn `#EXT-X-DISCONTINUITY` thừa sau header nếu chỉ xóa pre-roll, và bảo toàn trạng thái `#EXT-X-KEY` hợp lệ cho đoạn phim theo sau.
* **REQ-HLS-AD-005 (Tinh chỉnh Cấu hình `Hls.js` Chống Lệch Tiếng–Hình & Micro-Gap):**
  * **GIVEN** `createAdFreeHlsConfig(Hls)` khởi tạo cấu hình cho `Watch.jsx` và `VideoPlayer.jsx`
  * **WHEN** trình phát đi qua ranh giới `#EXT-X-DISCONTINUITY` vừa được nối lại sau khi bỏ quảng cáo
  * **THEN** cấu hình `Hls.js` **SHALL** bật các tham số xử lý lệch khung hình & gap chuẩn xác (`maxAudioFramesDrift: 1`, `maxBufferHole: 0.5`, `nudgeOffset: 0.1`, `nudgeMaxRetry: 5`) mà vẫn giữ nguyên `pLoader` nhẹ nhàng và tương thích `ManagedMediaSource` (iOS 17.1+).
