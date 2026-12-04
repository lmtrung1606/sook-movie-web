# Bảng Đối Soát & Kiểm Chứng Spec-to-Code (Verification Matrix): Thuyết Minh & Lồng Tiếng

## 1. Ma trận Đối soát Yêu cầu (Spec-to-Code Traceability)

| Requirement ID | Mô tả Yêu cầu | File Triển khai Thực tế | Phương thức Kiểm chứng (Test / Build / Smoke) | Trạng thái |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-DUB-001` | Hàng phim Thuyết Minh & Lồng Tiếng trên Trang chủ + lọc nhanh `?type=phim-thuyet-minh` / `phim-long-tieng` + lọc qua Blacklist | `frontend/src/pages/Home.jsx` | Vite Production Build (`0 errors`) + Kiểm tra fetch song song & lọc `isMovieAllowed` | **Verified ✅** |
| `REQ-DUB-002` | Bộ lọc Ngôn ngữ / Âm thanh (`sort_lang`: Vietsub / Thuyết Minh / Lồng Tiếng) trên trang Lọc nâng cao | `frontend/src/pages/Filter.jsx` | Vite Production Build (`0 errors`) + Kiểm tra tham số query `sort_lang` | **Verified ✅** |
| `REQ-DUB-003` | Badge nhận diện màu nổi bật (Xanh ngọc cho Thuyết Minh, Vàng hổ phách cho Lồng Tiếng) trên thẻ phim | `frontend/src/utils/audioHelper.js`, `MovieCarousel.jsx`, `Home.jsx`, `Filter.jsx` | Smoke test `getAudioBadgeInfo` + Vite Production Build | **Verified ✅** |
| `REQ-DUB-004` | Chuyển đổi server giữ nguyên Tập (`findMatchingEpisodeIndex`) & `currentTime` (`savedTimeRef`) trên trang Xem đơn | `frontend/src/utils/audioHelper.js`, `frontend/src/pages/Watch.jsx` | Smoke test `findMatchingEpisodeIndex` + Vite Production Build | **Verified ✅** |
| `REQ-DUB-005` | Chuyển đổi server giữ nguyên Tập & `currentTime` đồng bộ toàn Phòng xem chung (tương thích ngược payload số nguyên) | `backend/socket/socketHandler.ts`, `frontend/src/components/VideoPlayer.jsx`, `frontend/src/pages/Room.jsx` | Jest Auto Test (`dubbing.test.ts` — `[REQ-DUB-005 & REQ-DUB-010]`) + Vite Build | **Verified ✅** |
| `REQ-DUB-006` | Lưu chế độ ưu tiên âm thanh mặc định (`sook_preferred_audio`) và tự chọn server khớp khi mở phim | `frontend/src/utils/audioHelper.js`, `frontend/src/pages/Watch.jsx` | Smoke test `findPreferredServerIndex` + Vite Production Build | **Verified ✅** |
| `REQ-DUB-007` | Tự động tìm phụ đề `.srt` qua IMDb ID (OpenSubtitles v3), xếp hạng ưu tiên `WEB-DL > WEBRip > BluRay` (loại trừ `HDTS/CAM` cho phim FHD), dịch cuốn chiếu EN→VI | `backend/controllers/dubbingController.ts`, `frontend/src/hooks/useAIVoiceover.js` | Jest Auto Test (`dubbing.test.ts` — `30/30 passed`) + Live E2E test (`tt37287335` chọn đúng `WEB-DL`) | **Verified ✅** |
| `REQ-DUB-008` | Upload & phân tích cú pháp file `.srt` / `.vtt` thủ công trên trình duyệt cho 100% phim (kể cả tự dịch nếu file tiếng Anh) | `frontend/src/utils/srtParser.js`, `frontend/src/hooks/useAIVoiceover.js`, `frontend/src/components/AIVoiceoverPanel.jsx` | Jest Unit Test (`parseSrtContent`) + Node Smoke Test (`parseSubtitleText`) | **Verified ✅** |
| `REQ-DUB-009` | Phát giọng đọc AI tiếng Việt (`/api/dubbing/tts` MP3 + LRU Cache + fallback `speechSynthesis`) + Preload + **Audio Ducking** mượt | `backend/controllers/dubbingController.ts`, `frontend/src/hooks/useAIVoiceover.js` | Jest Auto Test + Live E2E test (`/api/dubbing/tts` `200 audio/mpeg`, CORP `cross-origin`) | **Verified ✅** |
| `REQ-DUB-010` | Điều chỉnh độ lệch phụ đề (`Sync Offset ±0.5s`) theo thời gian thực và đồng bộ qua `sync-ai-dubbing` trong Phòng xem chung | `frontend/src/hooks/useAIVoiceover.js`, `frontend/src/components/AIVoiceoverPanel.jsx`, `backend/socket/socketHandler.ts` | Jest Auto Test (`sync-ai-dubbing` broadcast & late-joiner sync) + Vite Build | **Verified ✅** |
| `REQ-DUB-011` | Chống tấn công SSRF (whitelist HTTPS host nghiêm ngặt), Rate Limiting `apiLimiter` & Validation độ dài đầu vào `/api/dubbing/*` | `backend/controllers/dubbingController.ts`, `backend/routes/dubbingRoutes.ts` | Jest Auto Test (`dubbing.test.ts` — chặn `127.0.0.1`, `169.254.169.254`, HTTP, domain lạ với `400`) | **Verified ✅** |

---

## 2. Kết quả Kiểm thử Tự động & Build Hồi quy (Regression Summary)

* **Backend Auto Tests (`npm test`):** `2 passed` (`tests/dubbing.test.ts` + `tests/security.test.ts`), **`29/29 passed (100%)`** (bao gồm test tự động chuyển cổng dự phòng khi gặp `429`).
* **Backend TypeScript Compilation (`npm run build` / `tsc`):** Exit code `0` (không lỗi kiểu dữ liệu).
* **Frontend Production Build (`npm run build` / `vite build`):** Exit code `0` (`287 modules transformed`, `0 errors`).
* **Kiểm tra Tuân thủ `AGENTS.md`:**
  * Không cài thêm bất kỳ package npm mới nào (`backend/package.json` và `frontend/package.json` giữ nguyên 100%).
  * Bảo toàn 100% tương thích ngược cho sự kiện Socket `change-server` và trình phát Vietsub hiện có.
  * Đã cập nhật đồng bộ đặc tả `specs/room/spec.md` và `specs/room/api-contracts.md`.
