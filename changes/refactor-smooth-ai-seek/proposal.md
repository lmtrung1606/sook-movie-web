# Đề xuất Thay đổi (Change Proposal): Refactor Luồng AI Thuyết Minh Mượt Mà Khi Tua Phim (Smooth Seek & Zero-Drop Sync)

## 1. Phát biểu Vấn đề (Problem Statement)
Qua kiểm tra thực nghiệm luồng AI Thuyết Minh V1 hiện hành, khi người dùng tua phim (`seek`), đặc biệt là tua tới phân đoạn xa mà trình phát HLS `.m3u8` chưa tải tới (`unbuffered segment`), có 5 điểm nghẽn làm giảm độ mượt:
1. Thẻ `<video>` bắn `seeked` ngay nhưng hình ảnh còn đứng xoay `buffering` (`readyState < 3`) mất 1–4 giây; AI đọc luôn trong lúc hình đứng yên nên khi hình chạy thật thì mất tiếng câu đó.
2. Các HTTP request preload MP3 ở đoạn cũ không có `AbortController`, chiếm hết slot tải trước của đoạn vừa tua tới.
3. Phim dịch tự động từ Tiếng Anh phải chờ dịch xong cả cụm 50 câu (~850–990ms) mới bắt đầu tải TTS cho câu đầu tiên.
4. `cues.findIndex` bỏ sót câu thoại gối thời gian và không co giãn tốc độ đọc theo phần thời gian còn lại khi tua vào giữa câu.
5. Backend chưa bật `https.Agent({ keepAlive: true })` và chưa gộp request TTS trùng lặp đồng thời cho Phòng Xem Chung.

## 2. Mục tiêu (Objectives)
* Đạt độ trễ phát tiếng **`< 15ms`** ngay khoảnh khắc khung hình video tại điểm tua tải xong và bắt đầu chuyển động (`readyState >= 3`).
* Tuyệt đối không đọc trước khi hình ảnh còn đang xoay `buffering`, không văng tiếng câu cũ khi kéo thanh tua liên tục.
* Giữ nguyên 100% cấu trúc API công khai, không thêm bất kỳ thư viện `npm` mới nào (`AGENTS.md`).
