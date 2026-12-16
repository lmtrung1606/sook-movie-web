# Danh sách Công việc (Tasks): Tách AI Thuyết Minh Sang `feature/ai-voiceover` & Gỡ Khỏi `main`

- [X] TASK-ISO-01: Ghi nhận đặc tả SDD `changes/remove-ai-voiceover-from-main/`
- [X] TASK-ISO-02: Gỡ `AIVoiceoverPanel`, `useAIVoiceover`, `dubbingSchedulerCore`, `srtParser` khỏi Frontend (`Watch.jsx`, `Room.jsx`) giữ nguyên Native Audio & Custom Netflix Player (`REQ-ISO-001`, `REQ-ISO-002`)
- [X] TASK-ISO-03: Gỡ `/api/dubbing`, `dubbingController`, `dubbingRoutes`, `dubbingLimiter`, `sync-ai-dubbing` khỏi Backend và cập nhật `specs/room/*` & `README.md` (`REQ-ISO-001`)
- [X] TASK-ISO-04: Chạy toàn bộ test Backend (`jest`) + Frontend (`node --test`) + `tsc` + `vite build` chứng minh 0% ảnh hưởng đến mọi tính năng khác (`REQ-ISO-002`)
- [X] TASK-ISO-05: Tạo nhánh `feature/ai-voiceover` chứa 1 commit độc lập gói trọn code AI Thuyết Minh mới nhất và push cả 2 nhánh (`REQ-ISO-003`)
