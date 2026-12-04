# Ma trận Đối soát Spec-to-Code (Verification Matrix): Smooth Seek & Zero-Drop AI Dubbing

| Requirement ID | Mô tả Yêu cầu | File Triển khai | Kiểm chứng | Trạng thái |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-DUB-012` | Khóa loa khi video HLS đang buffering (`readyState < 3` / `waiting`) & nạp sẵn tiếng ngầm | `dubbingSchedulerCore.js`, `useAIVoiceover.js` | `dubbingScheduler.test.mjs` (`PASS`) & Live E2E (`0.161ms` trigger delay khi có hình) | Verified ✅ |
| `REQ-DUB-013` | Hủy tức thì request preload/dịch cũ qua `AbortController` & `seekEpoch` khi tua | `useAIVoiceover.js` | `dubbingScheduler.test.mjs` (`PASS`) | Verified ✅ |
| `REQ-DUB-014` | Dịch nhanh 2 tầng khi tua (`4 câu fast-batch` + `60 câu background-batch`) | `dubbingSchedulerCore.js`, `useAIVoiceover.js` | `dubbingScheduler.test.mjs` (`PASS`) | Verified ✅ |
| `REQ-DUB-015` | Chọn câu chống gối mốc, bỏ đuôi câu ngắn sau tua & co giãn tốc độ theo thời gian còn lại | `dubbingSchedulerCore.js` | `dubbingScheduler.test.mjs` (`PASS`) | Verified ✅ |
| `REQ-DUB-016` | Backend TLS `keepAlive` Agent & gộp chung request TTS đồng thời (`In-Flight Dedup`) | `dubbingController.ts` | Jest `dubbing.test.ts` (`36/36 PASS`) & Live Benchmark (`526ms -> 234ms`) | Verified ✅ |
