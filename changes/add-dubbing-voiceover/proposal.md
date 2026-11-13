# Đề xuất Thay đổi (Change Proposal): Hệ thống Thuyết Minh & Lồng Tiếng Toàn Diện (Native + AI Voiceover Beta)

## 1. Phát biểu Vấn đề (Problem Statement)
Hiện tại, người dùng trên **Sook Movie Web** có nhu cầu lớn muốn xem phim có **Thuyết Minh** hoặc **Lồng Tiếng** thay vì phải đọc phụ đề (Vietsub) liên tục. Qua khảo sát thực tế:
1. **Nguồn dữ liệu KKPhim (`phimapi.com`)** đã có sẵn **~3,786 bộ phim** có bản thu âm Thuyết Minh (~2,373 phim) và Lồng Tiếng (~1,413 phim) chất lượng phòng thu, nhưng giao diện Trang chủ (`Home.jsx`) và Lọc nâng cao (`Filter.jsx`) chưa có danh mục và bộ lọc ngôn ngữ âm thanh (`sort_lang`).
2. **Lỗi trải nghiệm khi đổi Server âm thanh:** Trong `Watch.jsx`, `Room.jsx` và `socketHandler.ts`, khi người dùng đang xem ở Tập 5 phút `28:00` (bản Vietsub) và bấm chuyển sang nguồn `Thuyết Minh`, hệ thống bị **reset cứng về Tập 1 ở giây `00:00`**, làm đứt mạch xem phim.
3. **Khoảng trống ~87% kho phim chỉ có Vietsub:** Khoảng 26,800 bộ phim còn lại trên KKPhim chỉ có luồng M3U8 gắn cứng phụ đề (*hardsub*), không có audio thuyết minh sẵn.

## 2. Mục tiêu (Objectives)
Triển khai giải pháp kết hợp **2 Giai đoạn** liền mạch, chi phí vận hành **0đ**, không thêm thư viện ngoài không cần thiết:
* **Giai đoạn 1 — Khai thác Tối đa Thuyết Minh / Lồng Tiếng Gốc (Native Studio Dubbing):**
  * Bổ sung danh mục **Phim Thuyết Minh** & **Phim Lồng Tiếng** lên Trang chủ (`Home.jsx`), thanh điều hướng và bộ lọc `Ngôn ngữ âm thanh` trong `Filter.jsx`.
  * Làm nổi bật nhãn (Badge) `Thuyết Minh` / `Lồng Tiếng` trên thẻ phim.
  * Nâng cấp chuyển đổi nguồn âm thanh mượt mà (**Seamless Audio Switch**): Giữ nguyên **Tập đang xem** và **Mốc thời gian (`currentTime`)** khi chuyển qua lại giữa `Vietsub` ↔ `Thuyết Minh` ↔ `Lồng Tiếng` trên cả Xem đơn (`Watch.jsx`) và Phòng xem chung (`Room.jsx`), kèm tùy chọn lưu ưu tiên âm thanh mặc định.
* **Giai đoạn 2 — AI Thuyết Minh Tự Động ("AI Thuyết Minh Beta") cho mọi bộ phim còn lại:**
  * Tích hợp engine đọc thuyết minh AI thời gian thực dựa trên phụ đề rời (tự động dò tìm qua `IMDb ID` từ OpenSubtitles v3 JSON API, hỗ trợ dịch tự động phụ đề Tiếng Anh sang Tiếng Việt nếu chưa có sub Việt, và cho phép người dùng tải lên file `.srt` / `.vtt` thủ công để phủ 100% mọi bộ phim).
  * Sử dụng giọng đọc tiếng Việt qua Backend TTS Proxy (có cache RAM + fallback Web Speech API trên trình duyệt), kết hợp kỹ thuật **Audio Ducking** (tự động hạ nhỏ tiếng phim gốc khi có lời thoại và tăng lại khi hết câu), **Preload trước câu thoại** (chống trễ) và nút **Căn chỉnh nhịp phụ đề (`±0.5s`)**.
  * Hỗ trợ đồng bộ cài đặt AI Thuyết Minh giữa các thành viên trong Phòng xem chung (`Room.jsx`).

## 3. Phạm vi Thay đổi (Scope)
* **Backend (`backend/`):**
  * Tạo mới `routes/dubbingRoutes.ts` & `controllers/dubbingController.ts`: Cung cấp API tìm & phân tích phụ đề `.srt`/`.vtt`, dịch batch câu thoại EN → VI, và proxy giọng đọc TTS tiếng Việt có bộ nhớ đệm LRU trên RAM + chống SSRF + Rate Limit.
  * Cập nhật `socket/socketHandler.ts`: Giữ nguyên tập hiện tại & mốc thời gian khi đổi server (`change-server`) và thêm sự kiện đồng bộ cấu hình phụ đề/AI thuyết minh trong phòng (`sync-ai-dubbing`).
  * Bổ sung unit/integration test cho module `dubbing` và `socket`.
* **Frontend (`frontend/`):**
  * Giai đoạn 1: Cập nhật `Home.jsx`, `Filter.jsx`, `MovieCarousel.jsx`, `Watch.jsx`, `Room.jsx`, `VideoPlayer.jsx`.
  * Giai đoạn 2: Tạo mới `utils/srtParser.js`, `hooks/useAIVoiceover.js`, `components/AIVoiceoverPanel.jsx` và tích hợp vào `Watch.jsx` & `Room.jsx`.

## 4. Ngoài Phạm vi (Non-Goals)
* Không tải luồng video `.m3u8` về Backend để tách âm thanh bằng mô hình Whisper STT hay render lại file video MP4/HLS mới (tránh tốn GPU, băng thông server và vi phạm CORS).
* Không xóa hoặc thay đổi hành vi mặc định của người dùng chỉ muốn xem Vietsub truyền thống.
