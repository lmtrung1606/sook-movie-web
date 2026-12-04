# Yêu cầu Nghiệp vụ & Kỹ thuật (Requirements): Smooth Seek & Zero-Drop AI Dubbing

* **REQ-DUB-012 (Khóa Loa Chờ Hình & Nạp Ngầm Khi Tua Tới Khúc Chưa Load):**
  * **GIVEN** chế độ `AI Thuyết Minh` đang bật và người dùng bấm tua (`seek`) tới mốc thời gian `T` mà video HLS chưa tải xong dữ liệu khung hình (`seeking`, `waiting`, hoặc `readyState < 3`)
  * **WHEN** sự kiện `seeked` kích hoạt
  * **THEN** hệ thống **SHALL**:
    1. Tải trước sẵn bản dịch (nếu cần) và file âm thanh `.mp3` của các câu thoại quanh mốc `T` vào bộ nhớ đệm RAM ngay trong lúc video đang buffering.
    2. Giữ khóa phát âm thanh cho đến khi video thực sự sẵn sàng phát hình (`!paused && !seeking && !waiting && readyState >= 3`), sau đó phát ngay câu thoại khớp mốc hiện tại.

* **REQ-DUB-013 (Hủy Tức Thì Luồng Tải Cũ Theo Phiên Tua `Abortable Seek Epoch`):**
  * **GIVEN** hệ thống đang có các request preload TTS hoặc dịch phụ đề của mốc thời gian cũ đang chạy trên mạng
  * **WHEN** người dùng bắt đầu tua mới (`seeking`), đổi tập, đổi bản phụ đề, chỉnh `Sync Offset` hoặc tắt AI
  * **THEN** hệ thống **SHALL** hủy ngay lập tức (`AbortController.abort()`) các request không còn hiệu lực để giải phóng hoàn toàn khe tải (`concurrency slots`) cho mốc thời gian mới.

* **REQ-DUB-014 (Dịch Nhanh 2 Tầng Khi Tua Trên Phụ Đề Tiếng Anh `2-Stage Fast-Seek`):**
  * **GIVEN** bộ phim đang dùng phụ đề Tiếng Anh cần dịch tự động (`needsTranslation = true`) và người dùng vừa bật AI hoặc vừa tua tới vùng chưa dịch
  * **WHEN** kích hoạt dịch ưu tiên tại mốc `T`
  * **THEN** hệ thống **SHALL** dịch trước một gói siêu nhỏ (`tối đa 4 câu` trong `25 giây` tới) để nạp TTS phát ngay câu đầu tiên, đồng thời dịch ngầm gói mở rộng (`tối đa 60 câu` trong `260 giây` tới) ở hậu trường mà không chặn luồng phát.

* **REQ-DUB-015 (Chọn Câu Chống Gối Mốc & Tốc Độ Đọc Thích Ứng Thời Gian Còn Lại):**
  * **GIVEN** danh sách câu thoại đã chuẩn hóa
  * **WHEN** bộ lập lịch đánh giá câu thoại tại `currentTime`
  * **THEN** hệ thống **SHALL**:
    1. Bỏ qua các câu đã đọc (`c.index <= lastSpokenCueIndex`) để không bỏ lỡ câu kế tiếp có mốc thời gian gối/sát nhau, và chỉ bù sớm `LEAD_TIME_SEC` khi loa AI đang rảnh.
    2. Bỏ qua phần đuôi câu sắp kết thúc (`thời gian còn lại < 0.55s` của câu dài `> 1.2s`) ngay sau khi tua để không đọc đè sang câu tiếp theo.
    3. Tính `playbackRate` dựa trên thời lượng thực tế còn lại của câu thoại trên màn hình.

* **REQ-DUB-016 (Tái Sử Dụng Kết Nối TLS Keep-Alive & Gộp Request TTS Đồng Thời Ở Backend):**
  * **GIVEN** các request gửi tới `/api/dubbing/translate-cues` và `/api/dubbing/tts`
  * **WHEN** Backend gọi dịch vụ thượng nguồn
  * **THEN** Backend **SHALL** sử dụng `https.Agent({ keepAlive: true })` để tái sử dụng kết nối TLS và chia sẻ chung Promise đang tải (`In-Flight Deduplication`) khi có nhiều request `/tts` trùng nội dung xảy ra đồng thời (ví dụ trong Phòng Xem Chung).
