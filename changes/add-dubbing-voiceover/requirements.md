# Yêu cầu Nghiệp vụ & Hệ thống (Requirements): Thuyết Minh & Lồng Tiếng (Giai đoạn 1 + 2)

## Giai đoạn 1: Thuyết Minh & Lồng Tiếng Gốc (Native Dubbing)

* **REQ-DUB-001 (Hiển thị Danh mục Trang chủ):**
  * **GIVEN** người dùng truy cập Trang chủ (`Home.jsx`) ở chế độ mặc định
  * **WHEN** dữ liệu trang chủ được tải thành công
  * **THEN** hệ thống **SHALL** hiển thị các hàng phim `Phim Thuyết Minh Mới` và `Phim Lồng Tiếng Đặc Sắc` (đã lọc qua Blacklist toàn cục & cá nhân), đồng thời hỗ trợ lọc nhanh qua tham số `?type=phim-thuyet-minh` và `?type=phim-long-tieng`.

* **REQ-DUB-002 (Bộ lọc Ngôn ngữ Âm thanh):**
  * **GIVEN** người dùng đang ở trang Lọc Phim Nâng Cao (`Filter.jsx`)
  * **WHEN** người dùng chọn bộ lọc Ngôn ngữ (`Vietsub`, `Thuyết Minh`, hoặc `Lồng Tiếng`)
  * **THEN** hệ thống **SHALL** gửi tham số `sort_lang` tương ứng lên API KKPhim và cập nhật URL search params cùng danh sách kết quả.

* **REQ-DUB-003 (Nhãn nhận diện Thuyết Minh / Lồng Tiếng trên Poster):**
  * **GIVEN** một bộ phim có trường `lang` chứa `"Thuyết Minh"` hoặc `"Lồng Tiếng"`
  * **WHEN** thẻ phim được hiển thị trên `MovieCarousel.jsx`, `Home.jsx`, hoặc `Filter.jsx`
  * **THEN** hệ thống **SHALL** hiển thị badge ngôn ngữ nổi bật với màu sắc phân biệt rõ ràng so với phim chỉ có `Vietsub`.

* **REQ-DUB-004 (Chuyển đổi Server Âm thanh Giữ nguyên Tập & Thời gian - Xem Đơn):**
  * **GIVEN** người dùng đang xem phim ở Tập `E` tại thời điểm `T` giây trên `Watch.jsx`
  * **WHEN** người dùng chuyển sang một `Nguồn Phát` khác (ví dụ từ `Vietsub` sang `Thuyết Minh`)
  * **THEN** hệ thống **SHALL** tự động tìm tập tương ứng trong server mới (khớp theo `slug` hoặc `name` hoặc index `E`) VÀ khôi phục vị trí phát tại `T` giây (chỉ quay về tập đầu với thông báo rõ ràng NẾU server mới chưa cập nhật tập `E`).

* **REQ-DUB-005 (Chuyển đổi Server Âm thanh Đồng bộ Phòng Xem Chung):**
  * **GIVEN** các thành viên đang ở trong phòng xem chung (`Room.jsx`) ở Tập `E` tại thời điểm `T` giây
  * **WHEN** một thành viên đổi sang `Nguồn Phát` mới
  * **THEN** hệ thống **SHALL** phát sóng sự kiện `change-server` kèm `{ serverIndex, epIndex, currentTime }` qua Socket.io để toàn bộ thành viên trong phòng chuyển sang nguồn âm thanh mới tại đúng Tập `E` và thời điểm `T` giây (vẫn tương thích ngược nếu payload là số nguyên `serverIndex`).

* **REQ-DUB-006 (Lưu Ưu tiên Ngôn ngữ Âm thanh):**
  * **GIVEN** người dùng chọn chế độ ưu tiên âm thanh (ví dụ `Ưu tiên Thuyết Minh` hoặc `Ưu tiên Lồng Tiếng`)
  * **WHEN** người dùng mở một bộ phim mới trên `Watch.jsx` có sẵn server khớp với ưu tiên đó
  * **THEN** hệ thống **SHALL** tự động chọn server âm thanh tương ứng ngay từ đầu.

---

## Giai đoạn 2: AI Thuyết Minh Tự Động ("AI Thuyết Minh Beta")

* **REQ-DUB-007 (Tự động Tìm Phụ đề Rời theo IMDb ID):**
  * **GIVEN** người dùng bật tính năng `AI Thuyết Minh (Beta)` cho một bộ phim/tập phim có `imdbId`
  * **WHEN** Frontend gọi `GET /api/dubbing/subtitles`
  * **THEN** Backend **SHALL** truy vấn kho OpenSubtitles v3, ưu tiên trả về danh sách câu thoại (`cues`) tiếng Việt (`vie`); NẾU chỉ có tiếng Anh (`eng`), hệ thống **SHALL** trả về cờ `needsTranslation: true` cùng các câu thoại tiếng Anh để dịch cuốn chiếu sang tiếng Việt.

* **REQ-DUB-008 (Hỗ trợ Tải lên Phụ đề `.srt` / `.vtt` Thủ công cho 100% Phim):**
  * **GIVEN** một bộ phim không tìm thấy phụ đề tự động trên kho quốc tế (hoặc người dùng có sẵn file phụ đề chuẩn hơn)
  * **WHEN** người dùng chọn tải lên file `.srt` hoặc `.vtt` từ thiết bị cá nhân
  * **THEN** hệ thống **SHALL** phân tích cú pháp file ngay trên trình duyệt và kích hoạt đọc `AI Thuyết Minh` theo đúng mốc thời gian của file đó.

* **REQ-DUB-009 (Đọc Giọng AI Tiếng Việt & Audio Ducking Mượt mà):**
  * **GIVEN** chế độ `AI Thuyết Minh` đang bật và video đang phát (`playing`)
  * **WHEN** `video.currentTime` chạm mốc `[start, end]` của một câu thoại
  * **THEN** hệ thống **SHALL**:
    1. Phát âm thanh giọng đọc tiếng Việt đã được tải trước (preload từ `/api/dubbing/tts` hoặc fallback `window.speechSynthesis`).
    2. Tự động hạ âm lượng video gốc xuống mức nền (`duckVolume`, mặc định 25%) trong lúc đọc và khôi phục âm lượng gốc ngay khi đọc xong câu thoại.
    3. Tự động dừng đọc ngay lập tức khi người dùng bấm `Pause`, `Seek`, hoặc thoát trang.

* **REQ-DUB-010 (Căn chỉnh Độ trễ Phụ đề `Sync Offset`):**
  * **GIVEN** bản cắt video trên KKPhim lệch vài giây so với file phụ đề
  * **WHEN** người dùng điều chỉnh `Sync Offset` (tăng/giảm từng nấc `±0.5s`)
  * **THEN** hệ thống **SHALL** cộng/trừ trực tiếp độ lệch đó vào mốc thời gian kích hoạt đọc lời thoại theo thời gian thực.

* **REQ-DUB-011 (Bảo mật Chống SSRF & Giới hạn Tốc độ Backend Dubbing API):**
  * **GIVEN** bất kỳ request nào gửi tới `/api/dubbing/*`
  * **WHEN** URL phụ đề không thuộc danh sách tên miền cho phép (`whitelist`: `*.strem.io`, `*.opensubtitles.org`) hoặc dữ liệu đầu vào vượt quá giới hạn độ dài
  * **THEN** Backend **SHALL** từ chối với mã `400 Bad Request` để ngăn chặn lỗ hổng SSRF và bảo vệ tài nguyên bộ nhớ RAM.
