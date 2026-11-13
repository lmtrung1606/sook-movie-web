# Thiết kế Kỹ thuật (Technical Design & Spec-Kit Plan): Thuyết Minh & Lồng Tiếng (Giai đoạn 1 + 2)

**Branch**: `main` (hoặc `feature/dubbing-voiceover`) | **Date**: 2026-11-13 | **Modules**: `Room`, `AI/Dubbing`, `Frontend Watch/Home/Filter`

---

## 1. Ngữ cảnh Kỹ thuật & Nghiên cứu (Phase 0 Research Findings)

### Quyết định 1: Khai thác Nguồn Thuyết Minh / Lồng Tiếng Gốc
* **Quyết định:** Sử dụng trực tiếp các endpoint `/v1/api/danh-sach/phim-thuyet-minh` (2,373 phim), `/v1/api/danh-sach/phim-long-tieng` (1,413 phim) và tham số lọc `sort_lang` của KKPhim (`phimapi.com`).
* **Lý do:** Cung cấp luồng `.m3u8` trực tiếp (tương thích 100% với `hls.js` và đồng bộ Socket.io trong `Room.jsx`). Nguồn phụ như NguonC chỉ trả về `iframe embed` không thể đồng bộ thời gian thực hay can thiệp âm lượng.

### Quyết định 2: Nguồn Phụ đề Tự động cho Giai đoạn 2 (AI Thuyết Minh)
* **Quyết định:** Kết hợp **OpenSubtitles v3 Public JSON API** (`https://opensubtitles-v3.strem.io/subtitles/{movie|series}/{imdbId}.json`) + **Dịch tự động cuốn chiếu EN → VI** + **Tải file `.srt`/`.vtt` từ máy khách**.
* **Lý do:**
  * Không yêu cầu API Key trả phí, trả về trực tiếp file `.srt` chuẩn mã hóa UTF-8 (`subencoding-stremio-utf8`).
  * `Watch.jsx` hiện đã lấy `omdbData.imdbID` (và `movie.imdb.id` từ KKPhim). Với phim bộ (series), định dạng chuẩn là `{imdbId}:{season}:{episode}`.
  * Cho phép upload `.srt`/`.vtt` đảm bảo **100% mọi bộ phim** (kể cả phim chiếu mạng Trung Quốc không có IMDb) đều có thể dùng AI Thuyết Minh nếu người dùng nạp file sub.

### Quyết định 3: Công nghệ Giọng đọc AI Tiếng Việt (TTS) & Zero Dependencies
* **Quyết định:** Xây dựng endpoint proxy `/api/dubbing/tts` trên Backend sử dụng luồng `audio/mpeg` tiếng Việt kết hợp **Bộ nhớ đệm LRU trên RAM** (tối đa 300 câu thoại gần nhất, ~8–12MB RAM), kèm cơ chế **Fallback tự động sang Web Speech API (`window.speechSynthesis`)** trên trình duyệt.
* **Lý do:**
  * Tuân thủ quy tắc trong `AGENTS.md`: **Không cần cài thêm bất kỳ thư viện npm mới nào** vào `backend` hay `frontend`.
  * Phát qua thẻ `HTMLAudioElement` (`audio/mpeg`) giúp giọng đọc đồng nhất trên mọi thiết bị (kể cả Smart TV / trình duyệt không cài sẵn giọng đọc tiếng Việt trong OS) và dễ dàng đo thời lượng phát để thực hiện **Audio Ducking**.

---

## 2. Kiến trúc Luồng hoạt động (Architecture & Data Flow)

```mermaid
sequenceDiagram
    participant U as Người dùng (Watch / Room)
    participant FE as Frontend (useAIVoiceover)
    participant BE as Backend (/api/dubbing)
    participant OS as OpenSubtitles v3 / Translate

    Note over U,FE: Giai đoạn 1: Nếu phim có sẵn Server Thuyết Minh / Lồng Tiếng
    U->>FE: Chọn "Thuyết Minh" (đang ở Tập E, giây T)
    FE->>FE: Match Tập E trên server mới + lưu savedTime = T
    FE-->>U: Phát tiếp mượt mà tại đúng giây T (đồng bộ cả Room)

    Note over U,OS: Giai đoạn 2: Phim chỉ có Vietsub -> Bật "AI Thuyết Minh (Beta)"
    U->>FE: Bật AI Thuyết Minh (hoặc tải file .srt)
    FE->>BE: GET /api/dubbing/subtitles?imdbId=tt...&type=series&season=1&episode=1
    BE->>OS: Fetch danh sách sub (ưu tiên VIE, fallback ENG)
    OS-->>BE: Trả về file .srt UTF-8
    BE-->>FE: Trả về mảng cues [{ start, end, text, lang }]
    loop Preload trước 2 câu thoại (currentTime + 8s)
        FE->>BE: POST /api/dubbing/translate-cues (nếu cues là ENG)
        FE->>BE: GET /api/dubbing/tts?text=...
        BE-->>FE: Audio stream (audio/mpeg - Cache RAM)
    end
    Note over U,FE: Khi video.currentTime chạm cue.start (+ offset)
    FE->>FE: Hạ volume video gốc xuống 25% (Audio Ducking)
    FE->>U: Phát giọng đọc Thuyết minh tiếng Việt
    FE->>FE: Khôi phục volume video gốc 100% khi kết thúc câu
```

---

## 3. Hợp đồng API & Socket Mới / Cập nhật (API & Socket Contracts)

### 3.1. REST API (`backend/routes/dubbingRoutes.ts`)

1. **`GET /api/dubbing/subtitles`**
   * **Query Params:**
     * `imdbId` (bắt buộc, khớp regex `/^tt\d{5,12}$/`)
     * `type`: `'movie' | 'series'` (mặc định `'movie'`)
     * `season`: số nguyên dương (mặc định `1`)
     * `episode`: số nguyên dương (mặc định `1`)
   * **Response `200 OK`:**
     ```json
     {
       "found": true,
       "lang": "vie",
       "needsTranslation": false,
       "tracks": [{ "id": "...", "lang": "vie", "url": "https://..." }],
       "cues": [
         { "index": 1, "start": 20.35, "end": 23.89, "text": "Xóm tôi gọi đó là trò chơi Mực Ống." }
       ]
     }
     ```
   * **Bảo mật:** Chỉ cho phép tải nội dung phụ đề từ whitelist domain (`subs5.strem.io`, `opensubtitles-v3.strem.io`, `dl.opensubtitles.org`). Giới hạn kích thước file phụ đề tối đa `2MB`.

2. **`GET /api/dubbing/subtitles/load`**
   * Dùng khi người dùng chọn một bản phụ đề khác trong danh sách `tracks` (nếu bản đầu tiên bị lệch nhịp). Kiểm tra chặt domain whitelist chống SSRF.

3. **`POST /api/dubbing/translate-cues`**
   * **Body:** `{ "texts": ["...", "..."] }` (tối đa 80 câu / request, mỗi câu tối đa 350 ký tự).
   * **Cơ chế chống 429:** Gửi bằng giao thức `POST` (`x-www-form-urlencoded` + `User-Agent` chuẩn) tới cổng chính `translate.googleapis.com` và tự động đảo chiều sang cổng dự phòng `clients5.google.com` nếu nghẽn; lưu LRU Cache 4,000 câu trên RAM.
   * **Response `200 OK`:** `{ "translations": ["...", "..."] }`.

4. **`GET /api/dubbing/tts`**
   * **Query Params:** `text` (bắt buộc, 1–250 ký tự).
   * **Response `200 OK`:** `Content-Type: audio/mpeg`, stream buffer âm thanh từ LRU Cache hoặc Google TTS tiếng Việt (`tl=vi`).

### 3.2. Socket.IO Events (`backend/socket/socketHandler.ts`)

1. **Cập nhật `change-server` (Tương thích ngược 100%):**
   * Chấp nhận cả `number` (cũ) hoặc `{ serverIndex: number, epIndex?: number, currentTime?: number }` (mới).
   * Cập nhật `activeRooms[roomId].currentServerIndex` và `activeRooms[roomId].currentEpIndex` (không ép reset về `0` nếu `epIndex` hợp lệ).
   * Broadcast cho các thành viên khác trong phòng để chuyển server giữ nguyên tập và thời điểm phát.

2. **Thêm mới `sync-ai-dubbing`:**
   * Payload: `{ enabled: boolean, offset: number, imdbId?: string, season?: number, episode?: number }`
   * Cho phép thành viên trong phòng đồng bộ trạng thái bật/tắt và độ lệch `offset` của AI Thuyết Minh khi xem chung.

---

## 4. Danh sách File tạo mới & Chỉnh sửa

| File | Hành động | Mô tả |
| :--- | :--- | :--- |
| `backend/controllers/dubbingController.ts` | **Tạo mới** | Xử lý lấy phụ đề OpenSubtitles, parse SRT/VTT, dịch batch EN→VI, TTS proxy + LRU RAM cache + chống SSRF. |
| `backend/routes/dubbingRoutes.ts` | **Tạo mới** | Định tuyến `/api/dubbing/*` gắn rate limiter. |
| `backend/server.ts` | **Chỉnh sửa** | Đăng ký `app.use('/api/dubbing', dubbingRoutes)`. |
| `backend/socket/socketHandler.ts` | **Chỉnh sửa** | Nâng cấp `change-server` giữ nguyên tập/giây phát và thêm `sync-ai-dubbing`. |
| `backend/tests/dubbing.test.ts` | **Tạo mới** | Kiểm thử tự động cho SRT parser, chặn SSRF, validation `/api/dubbing/*` và `change-server`. |
| `frontend/src/utils/srtParser.js` | **Tạo mới** | Bộ phân tích cú pháp `.srt` / `.vtt` dùng cho cả file tải lên từ máy khách và phụ đề hiển thị. |
| `frontend/src/hooks/useAIVoiceover.js` | **Tạo mới** | Custom hook quản lý hàng đợi câu thoại, preload TTS, Audio Ducking, điều chỉnh tốc độ đọc và `syncOffset`. |
| `frontend/src/components/AIVoiceoverPanel.jsx` | **Tạo mới** | Giao diện điều khiển AI Thuyết Minh Beta (Bật/Tắt, Chọn bản sub / Upload `.srt`, Âm lượng phim nền, Chỉnh lệch `±0.5s`, Phụ đề nổi). |
| `frontend/src/pages/Home.jsx` | **Chỉnh sửa** | Thêm hàng `Phim Thuyết Minh Mới`, `Phim Lồng Tiếng Đặc Sắc`, menu lọc nhanh & màu badge ngôn ngữ. |
| `frontend/src/pages/Filter.jsx` | **Chỉnh sửa** | Thêm bộ lọc `Ngôn ngữ âm thanh` (`sort_lang`: Vietsub / Thuyết Minh / Lồng Tiếng) + màu badge. |
| `frontend/src/components/MovieCarousel.jsx` | **Chỉnh sửa** | Làm nổi bật màu badge cho phim có `Thuyết Minh` / `Lồng Tiếng`. |
| `frontend/src/pages/Watch.jsx` | **Chỉnh sửa** | Seamless Audio Switch (giữ tập & giây phát), lưu ưu tiên âm thanh mặc định, tích hợp `AIVoiceoverPanel`. |
| `frontend/src/pages/Room.jsx` & `VideoPlayer.jsx` | **Chỉnh sửa** | Hỗ trợ chuyển server giữ tập & giây phát qua Socket, truyền `videoRef` cho `AIVoiceoverPanel` trong phòng xem chung. |
| `specs/room/spec.md` & `specs/room/api-contracts.md` | **Cập nhật** | Cập nhật tài liệu đặc tả cho sự kiện `change-server` và `sync-ai-dubbing`. |
