# Thiết kế Kỹ thuật (Technical Design): Smooth Seek & Zero-Drop AI Dubbing

## 1. Phân tách Kiến trúc
* **`frontend/src/utils/dubbingSchedulerCore.js`:** Chứa toàn bộ hàm thuần khiết (Pure Functions) điều khiển máy trạng thái chọn câu, kiểm tra điều kiện khung hình khả phát (`isVideoFramePlayable`), tính tốc độ đọc theo thời lượng còn lại (`computeRemainingPlaybackRate`), và chia tách gói dịch nhanh/ngầm (`partitionTranslationCandidates`).
* **`frontend/src/hooks/useAIVoiceover.js`:** Quản lý vòng đời DOM/React, `seekEpochRef`, `AbortController` cho từng request mạng, chống dội `90ms` khi kéo thanh scrub bar, theo dõi `waiting`/`playing`/`canplay`, và tự gắn lại listener khi `videoRef.current` thay đổi.
* **`backend/controllers/dubbingController.ts`:** Bổ sung `keepAliveHttpsAgent` và `inFlightTtsMap` gộp các truy vấn TTS đồng thời cho cùng một câu thoại.

## 2. Tương thích Ngược & Bảo mật
* Không thay đổi bất kỳ đường dẫn URL, tham số đầu vào hay cấu trúc JSON phản hồi nào của REST API và Socket.io.
* Không cài thêm bất kỳ dependency bên ngoài nào.
