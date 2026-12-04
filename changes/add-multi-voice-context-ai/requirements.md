# Yêu cầu Nghiệp vụ & Kỹ thuật (Requirements): Multi-Voice & Context AI Dubbing V2

* **REQ-MVD-001 (Dịch Ngữ Cảnh Điện Ảnh bằng Gemini & Fallback Tự Động):**
  * **GIVEN** một danh sách câu thoại (`texts`) cùng thông tin ngữ cảnh bộ phim (`title`, `genre`, `plot`, `sourceLang`) gửi lên `POST /api/dubbing/translate-cues`
  * **WHEN** Backend xử lý yêu cầu
  * **THEN**:
    1. Nếu có `GEMINI_API_KEY`, hệ thống **SHALL** dùng Gemini dịch sang Tiếng Việt với đại từ nhân xưng phù hợp thể loại phim VÀ trả kèm mảng phân vai `roles` (`'M' | 'F'`).
    2. Nếu chưa cấu hình `GEMINI_API_KEY` hoặc Gemini quá tải, hệ thống **SHALL** tự động chuyển mượt sang cổng dịch dự phòng Google GTX + thuật toán suy luận vai nói theo đại từ Tiếng Việt (`inferViSpeakerGender`) mà không làm gián đoạn việc xem phim.

* **REQ-MVD-002 (Phân Vai Nam/Nữ Cho Cả Phụ Đề Tiếng Việt Có Sẵn):**
  * **GIVEN** bộ phim đã có sẵn phụ đề Tiếng Việt (`sourceLang: 'vie'`) và người dùng chọn chế độ `🎭 Đối đáp Nam-Nữ` (`auto-duet`)
  * **WHEN** câu thoại chuẩn bị phát
  * **THEN** hệ thống **SHALL** xác định vai nói (`'M'` hoặc `'F'`) bằng ngữ cảnh Gemini (nếu bật) hoặc bộ phân tích xưng hô Tiếng Việt để giao đúng giọng Nam hoặc giọng Nữ đọc câu đó.

* **REQ-MVD-003 (Tổng Hợp Đa Giọng Đọc Phía Backend & Cache Tách Biệt):**
  * **GIVEN** request gọi `GET /api/dubbing/tts?text=...&voice=male|female`
  * **WHEN** server tổng hợp âm thanh
  * **THEN**:
    1. Nếu có `GOOGLE_TTS_API_KEY`, server **SHALL** gọi Google Cloud WaveNet (`vi-VN-Wavenet-D` cho `male`, `vi-VN-Wavenet-A` cho `female`), trả header `X-Voice-Engine: google-wavenet` và lưu LRU Cache tách biệt theo khóa `voice:text`.
    2. Nếu chưa có key, server **SHALL** trả luồng MP3 tiêu chuẩn kèm header `X-Voice-Engine: standard-dsp` để Frontend áp dụng biến đổi âm sắc hoặc giọng Native.

* **REQ-MVD-004 (Xử Lý Đa Giọng Đọc Phía Trình Duyệt — Web Audio DSP & Native Voices):**
  * **GIVEN** người dùng chọn chế độ `👨 Giọng Nam`, `👩 Giọng Nữ`, hoặc `🎭 Đối đáp Nam-Nữ` trên `AIVoiceoverPanel.jsx`
  * **WHEN** câu thoại được phát ở chế độ `standard-dsp` (không có `GOOGLE_TTS_API_KEY`)
  * **THEN** Frontend **SHALL** ưu tiên sử dụng giọng bản địa tương ứng giới tính (vd: `Microsoft NamMinh` / `HoaiMy` nếu trình duyệt có sẵn và người dùng bật ưu tiên giọng tự nhiên máy) HOẶC áp dụng bộ lọc `Web Audio API` (hạ cao độ nhẹ `preservesPitch = false` + tăng dải trầm `BiquadFilter lowshelf` cho vai Nam, giữ âm sắc trong sáng cho vai Nữ).

* **REQ-MVD-005 (Đồng Bộ Chế Độ Giọng Đọc Trong Phòng Xem Chung):**
  * **GIVEN** các thành viên đang xem chung trong `Room.jsx`
  * **WHEN** một thành viên đổi chế độ giọng đọc (`voiceMode`: `'auto-duet' | 'female' | 'male'`)
  * **THEN** hệ thống **SHALL** đồng bộ `voiceMode` qua sự kiện Socket `sync-ai-dubbing` cho toàn bộ phòng và lưu cho người vào sau.
