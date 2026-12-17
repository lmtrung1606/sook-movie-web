# Proposal: Gia cố Đồng bộ Tiếng–Hình & Độ ổn định khi Lọc Quảng cáo HLS (`harden-hls-ad-av-sync`)

## Mục tiêu
Đảm bảo việc lọc bỏ quảng cáo HLS trên trình duyệt (`Hls.js` `pLoader`) không gây lệch tiếng–hình (AV desync), không khựng hình tại ranh giới `#EXT-X-DISCONTINUITY`, và không làm mất `#EXT-X-KEY` giải mã của các đoạn phim thật, mà vẫn giữ **0% tải backend** và thời gian xử lý playlist `< 2ms`.
