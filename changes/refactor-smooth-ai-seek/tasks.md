# Danh sách Công việc (Tasks): Smooth Seek & Zero-Drop AI Dubbing

- [X] TASK-SEEK-01: Tối ưu `backend/controllers/dubbingController.ts` với `https.Agent({ keepAlive: true })` và `inFlightTtsMap` gộp request đồng thời (`REQ-DUB-016`)
- [X] TASK-SEEK-02: Xây dựng `frontend/src/utils/dubbingSchedulerCore.js` chứa máy trạng thái chọn câu chống gối mốc, kiểm tra `readyState >= 3`, tốc độ đọc theo thời lượng còn lại và chia gói dịch 2 tầng (`REQ-DUB-012`, `REQ-DUB-014`, `REQ-DUB-015`)
- [X] TASK-SEEK-03: Refactor `frontend/src/hooks/useAIVoiceover.js` tích hợp `AbortController` theo `seekEpoch`, chống dội kéo tua `90ms`, nạp ngầm lúc buffering HLS và tự động gắn kết thẻ `<video>` (`REQ-DUB-012`, `REQ-DUB-013`, `REQ-DUB-014`)
- [X] TASK-SEEK-04: Viết bộ Auto Test toàn diện ở cả Frontend (`frontend/tests/dubbingScheduler.test.mjs`) và Backend (`backend/tests/dubbing.test.ts`) gắn mã `REQ-DUB-012..016`
- [X] TASK-SEEK-05: Chạy kiểm chứng 4 tầng (`5/5` Frontend Unit, `36/36` Backend Jest, Live E2E Seek Benchmark `234ms Keep-Alive / 0.161ms Frame-Ready Trigger`, Production `tsc` & `vite build`), cập nhật `verification.md` và đẩy lên `origin/main`
