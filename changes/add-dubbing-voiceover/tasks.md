---
description: "Danh sách công việc chi tiết chia theo 7 Phase nhỏ (speckit.tasks) cho Hệ thống Thuyết Minh & Lồng Tiếng"
---

# Tasks: Hệ thống Thuyết Minh & Lồng Tiếng Toàn Diện (Native + AI Voiceover Beta)

**Input**: Tài liệu thiết kế từ `changes/add-dubbing-voiceover/` (`proposal.md`, `requirements.md`, `design.md`, `verification.md`)
**Prerequisites**: Đã hoàn tất `speckit.plan` — Không cài thêm dependency npm mới, chi phí API 0đ.
**Tests**: Bắt buộc viết và chạy pass 100% Auto Test theo quy chuẩn trong `AGENTS.md`.
**Organization**: Chia thành **7 Phase nhỏ độc lập**, có cổng kiểm tra (**Checkpoint Gate**) sau mỗi Phase để kiểm soát chất lượng chặt chẽ.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Có thể thực thi song song (khác file, không phụ thuộc task chưa xong).
- **[Story]**: Nhãn User Story (`[US1]`, `[US2]`, `[US3]`, `[US4]`).
- Kèm mã tham chiếu yêu cầu (`REQ-DUB-*`) và đường dẫn file chính xác.

---

## Phase 1: Setup & Shared Utilities (Khởi tạo Công cụ Dùng chung)

**Purpose**: Xây dựng các hàm tiện ích thuần túy (pure functions) không phụ thuộc UI hay mạng, dùng làm nền móng cho mọi Phase sau.

- [X] T001 [P] Tạo tiện ích phân loại nhãn ngôn ngữ âm thanh (`getAudioBadgeInfo`) và thuật toán khớp tập phim khi đổi server (`findMatchingEpisodeIndex`) tại `frontend/src/utils/audioHelper.js` (`REQ-DUB-003`, `REQ-DUB-004`, `REQ-DUB-006`)
- [X] T002 [P] Tạo bộ phân tích cú pháp phụ đề `.srt` và `.vtt` sang mảng JSON `{ index, start, end, text }` (lọc HTML tags, ký hiệu nhạc/khiếm thính) tại `frontend/src/utils/srtParser.js` (`REQ-DUB-008`)

**Checkpoint 1**: Các hàm xử lý chuỗi, thời gian và khớp tập phim hoạt động độc lập, sẵn sàng import vào các trang.

---

## Phase 2: Foundational Backend & Socket Infrastructure (Hạ tầng Backend, Bảo mật & Socket)

**Purpose**: Hoàn thiện toàn bộ API phụ đề/TTS, bộ nhớ đệm LRU RAM, lớp bảo mật chống SSRF và nâng cấp Socket trước khi tích hợp giao diện.

**⚠️ CRITICAL GATE**: Toàn bộ Auto Test Backend ở cuối Phase 2 phải PASS 100% trước khi chuyển sang làm giao diện người dùng.

- [X] T003 [P] Xây dựng hàm parse SRT phía server, bộ kiểm tra whitelist tên miền chống SSRF (`subs5.strem.io`, `opensubtitles-v3.strem.io`, `dl.opensubtitles.org`) và cấu trúc LRU Cache trên RAM (giới hạn dung lượng an toàn) tại `backend/controllers/dubbingController.ts` (`REQ-DUB-007`, `REQ-DUB-011`)
- [X] T004 Triển khai 4 controller handlers (`getSubtitles`, `loadSubtitleTrack`, `translateCues`, `streamTTS`) có xử lý lỗi xuống cấp mềm (graceful degradation) tại `backend/controllers/dubbingController.ts` (`REQ-DUB-007`, `REQ-DUB-009`, `REQ-DUB-011`)
- [X] T005 Khai báo router `/api/dubbing/*` gắn middleware `apiLimiter` tại `backend/routes/dubbingRoutes.ts` và đăng ký route vào `backend/server.ts` (`REQ-DUB-011`)
- [X] T006 [P] Nâng cấp sự kiện Socket `change-server` (chấp nhận cả `number` lẫn `{ serverIndex, epIndex, currentTime }` để giữ nguyên tập & giây phát) và thêm sự kiện `sync-ai-dubbing` tại `backend/socket/socketHandler.ts` (`REQ-DUB-005`)
- [X] T007 Viết bộ Auto Test kiểm tra SRT parser, chặn SSRF (`400 Bad Request` với domain lạ), validation độ dài text TTS/Translate và hành vi API + Socket tại `backend/tests/dubbing.test.ts` (`REQ-DUB-005`, `REQ-DUB-007`, `REQ-DUB-011`)

**Checkpoint 2**: Chạy `cd backend && npm test` — đảm bảo cả `security.test.ts` và `dubbing.test.ts` mới đều PASS 100% (28/28 tests).

---

## Phase 3: User Story 1 - Khám phá & Lọc Phim Thuyết Minh / Lồng Tiếng Gốc (Priority: P1) 🎯 MVP-1

**Goal**: Đưa kho ~3,800 bộ phim có sẵn Thuyết Minh & Lồng Tiếng chuẩn phòng thu của KKPhim lên Trang chủ, Thanh điều hướng và Trang lọc nâng cao kèm nhãn màu trực quan.

**Independent Test**: Mở Trang chủ (`/`) thấy hiển thị 2 hàng phim `Phim Thuyết Minh Mới` & `Phim Lồng Tiếng Đặc Sắc` đã lọc Blacklist; nhãn `Thuyết Minh` (màu xanh ngọc) và `Lồng Tiếng` (màu vàng hổ phách) hiển thị rõ trên thẻ phim; vào `/filter` chọn ngôn ngữ `Thuyết Minh` trả về đúng danh sách phim.

- [X] T008 [P] [US1] Áp dụng `getAudioBadgeInfo` để tô màu nổi bật cho badge `Thuyết Minh` / `Lồng Tiếng` trên từng thẻ phim trong `frontend/src/components/MovieCarousel.jsx` (`REQ-DUB-003`)
- [X] T009 [US1] Bổ sung fetch song song 2 danh sách `phim-thuyet-minh` & `phim-long-tieng` (lưu cache `sessionStorage`, lọc Blacklist), thêm mục lọc nhanh trên Navbar và đồng bộ badge Grid View tại `frontend/src/pages/Home.jsx` (`REQ-DUB-001`, `REQ-DUB-003`)
- [X] T010 [P] [US1] Thêm dropdown lọc `Ngôn ngữ / Âm thanh` (`sort_lang`: Tất cả, Vietsub, Thuyết Minh, Lồng Tiếng) vào thanh công cụ lọc và đồng bộ badge thẻ phim tại `frontend/src/pages/Filter.jsx` (`REQ-DUB-002`, `REQ-DUB-003`)

**Checkpoint 3**: Người dùng đã có thể duyệt, tìm kiếm và lọc toàn bộ phim Thuyết Minh / Lồng Tiếng trên web một cách độc lập.

---

## Phase 4: User Story 2 - Chuyển đổi Âm thanh Mượt mà & Lưu Ưu tiên khi Xem Đơn (Priority: P1) 🎯 MVP-2

**Goal**: Sửa triệt để lỗi bị văng về Tập 1 giây `00:00` khi đổi qua lại giữa `Vietsub` ↔ `Thuyết Minh` ↔ `Lồng Tiếng` trên trang Xem đơn (`Watch.jsx`), đồng thời ghi nhớ chế độ ưu tiên âm thanh yêu thích của người dùng.

**Independent Test**: Mở 1 phim bộ có cả Vietsub & Thuyết Minh tại `/watch/:slug`, chọn Tập 3, tua đến phút `15:20`, bấm chuyển sang nguồn `Thuyết Minh` → trình phát tự nạp Tập 3 của nguồn Thuyết Minh và phát tiếp đúng phút `15:20`; chọn `Ưu tiên Thuyết Minh` rồi mở phim khác → tự chọn sẵn nguồn Thuyết Minh.

- [X] T011 [US2] Nâng cấp `handleChangeServer` sử dụng `findMatchingEpisodeIndex` và lưu `videoRef.current.currentTime` vào `savedTimeRef.current` để khôi phục đúng giây đang phát sau khi HLS nạp xong tại `frontend/src/pages/Watch.jsx` (`REQ-DUB-004`)
- [X] T012 [US2] Thêm thanh tùy chọn lưu chế độ ưu tiên âm thanh mặc định (`sook_preferred_audio` trong `localStorage`) và tự động chọn server phù hợp khi mở phim tại `frontend/src/pages/Watch.jsx` (`REQ-DUB-006`)

**Checkpoint 4**: Trải nghiệm chuyển đổi âm thanh phòng thu trên trang Xem đơn (`Watch.jsx`) đạt độ mượt tương đương Netflix.

---

## Phase 5: User Story 3 - Đồng bộ Đổi Server Âm thanh trong Phòng Xem Chung (Priority: P2)

**Goal**: Khi xem chung cùng bạn bè trong `Room.jsx`, việc đổi từ `Vietsub` sang `Thuyết Minh` giữ nguyên đúng Tập phim và đúng mốc thời gian đang xem cho toàn bộ thành viên trong phòng.

**Independent Test**: Mở 2 trình duyệt vào cùng phòng `/room/:roomId` ở Tập 2 phút `10:00`, bấm đổi sang nguồn `Thuyết Minh` → cả 2 trình duyệt chuyển sang nguồn Thuyết Minh ở Tập 2 và phát tiếp từ phút `10:00`.

- [X] T013 [US3] Cập nhật `frontend/src/components/VideoPlayer.jsx` hỗ trợ prop `pendingSeekTimeRef` và `externalVideoRef` truy cập thẻ `<video>` để khôi phục thời gian phát ngay khi đổi URL `.m3u8` (`REQ-DUB-005`)
- [X] T014 [US3] Nâng cấp `handleChangeServer` và socket listener `onChangeServer` gửi/nhận `{ serverIndex, epIndex, currentTime }` đồng bộ toàn phòng tại `frontend/src/pages/Room.jsx` (`REQ-DUB-005`)

**Checkpoint 5 (Hoàn tất Giai đoạn 1)**: Toàn bộ tính năng Thuyết Minh / Lồng Tiếng gốc hoạt động hoàn chỉnh ở cả Trang chủ, Lọc phim, Xem đơn và Phòng xem chung.

---

## Phase 6: User Story 4 - Engine & Giao diện "AI Thuyết Minh Tự Động (Beta)" (Priority: P2)

**Goal**: Cho phép bật thuyết minh tiếng Việt bằng giọng đọc AI cho tất cả các bộ phim còn lại (chỉ có Vietsub) thông qua tự động tìm phụ đề OpenSubtitles v3 (kèm dịch tự động EN→VI) hoặc tải file `.srt`/`.vtt` từ máy tính, tích hợp tự động hạ nhỏ tiếng phim gốc (*Audio Ducking*) và nút căn chỉnh lệch nhịp `±0.5s`.

**Independent Test**: Mở một phim lẻ hoặc phim bộ chỉ có Vietsub, bật `🎙️ AI Thuyết Minh (Beta)` → tự động tải phụ đề (hoặc nạp file `.srt` từ máy), âm lượng phim gốc tự giảm còn 25% mỗi khi giọng AI đọc câu thoại và tăng lại 100% khi hết câu; bấm Pause hoặc tua phim thì giọng đọc ngắt/cập nhật ngay lập tức.

- [X] T015 [US4] Xây dựng hook `frontend/src/hooks/useAIVoiceover.js` xử lý: gọi `/api/dubbing/subtitles`, dịch cuốn chiếu cụm 30 câu thoại nếu phụ đề là tiếng Anh, preload trước 2 audio TTS (`currentTime + 8s`), fallback `window.speechSynthesis`, **Audio Ducking** mượt mà và cộng/trừ `syncOffset` (`REQ-DUB-007`, `REQ-DUB-008`, `REQ-DUB-009`, `REQ-DUB-010`)
- [X] T016 [P] [US4] Xây dựng bảng điều khiển `frontend/src/components/AIVoiceoverPanel.jsx` gồm: nút Bật/Tắt AI Thuyết Minh, chọn track phụ đề, nút `📂 Nạp .SRT/.VTT`, thanh trượt âm lượng nền (`10%–60%`), nút chỉnh lệch `-0.5s / +0.5s` và dòng hiển thị lời thoại hiện tại (`REQ-DUB-008`, `REQ-DUB-009`, `REQ-DUB-010`)
- [X] T017 [US4] Tích hợp `AIVoiceoverPanel` vào `frontend/src/pages/Watch.jsx` (truyền `videoRef`, `imdbId` từ KKPhim/OMDB, số mùa `season` và số tập hiện tại) (`REQ-DUB-007`, `REQ-DUB-009`)
- [X] T018 [US4] Tích hợp `AIVoiceoverPanel` kèm đồng bộ Socket `sync-ai-dubbing` vào trang Phòng xem chung `frontend/src/pages/Room.jsx` (`REQ-DUB-009`, `REQ-DUB-010`)

**Checkpoint 6 (Hoàn tất Giai đoạn 2)**: Tính năng AI Thuyết Minh Beta hoạt động trơn tru trên cả Xem đơn và Phòng xem chung, phủ 100% kho phim (kể cả phim nạp `.srt` thủ công).

---

## Phase 7: Polish, Regression Verification & Spec Sync (Kiểm định Toàn diện & Đồng bộ Đặc tả)

**Purpose**: Kiểm tra hồi quy toàn bộ hệ thống, đối soát chéo Spec-to-Code và hoàn thiện tài liệu theo tiêu chí hoàn thành của `AGENTS.md`.

- [X] T019 [P] Cập nhật tài liệu đặc tả `specs/room/spec.md` và `specs/room/api-contracts.md` phản ánh payload mở rộng của `change-server` và sự kiện `sync-ai-dubbing`
- [X] T020 Chạy toàn bộ test suite Backend (`npm test` & `tsc`) và kiểm tra build production Frontend (`npm run build`) xác nhận pass 100% không lỗi
- [X] T021 Thực hiện đối soát chéo Spec-to-Code cho toàn bộ 11 yêu cầu (`REQ-DUB-001` → `REQ-DUB-011`) và cập nhật kết quả vào `changes/add-dubbing-voiceover/verification.md`
