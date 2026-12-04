# Danh sách Công việc (Tasks): Multi-Voice & Context AI Dubbing V2

- [X] TASK-MVD-01: Nâng cấp `backend/controllers/dubbingController.ts` & `dubbingRoutes.ts` bổ sung Gemini Context Translation, `inferViSpeakerGender`, Google Cloud WaveNet TTS (`male`/`female`) và endpoint `/capabilities` (`REQ-MVD-001`, `REQ-MVD-002`, `REQ-MVD-003`)
- [X] TASK-MVD-02: Cập nhật `backend/socket/socketHandler.ts` đồng bộ thêm `voiceMode` trong sự kiện `sync-ai-dubbing` và cập nhật `backend/.env.example` (`REQ-MVD-005`)
- [X] TASK-MVD-03: Tạo `frontend/src/utils/voiceAudioProcessor.js` xử lý Web Audio DSP EQ/Formant và dò giọng bản địa Nam/Nữ trên trình duyệt (`REQ-MVD-004`)
- [X] TASK-MVD-04: Nâng cấp `useAIVoiceover.js`, `AIVoiceoverPanel.jsx`, `Watch.jsx`, `Room.jsx` hỗ trợ chọn `🎭 Đối đáp Nam-Nữ | 👩 Nữ | 👨 Nam` và truyền bối cảnh phim (`REQ-MVD-001`..`REQ-MVD-005`)
- [X] TASK-MVD-05: Viết đầy đủ Auto Test cho Gemini JSON context, fallback heuristic `M`/`F`, multi-voice TTS cache và đồng bộ Socket trong `backend/tests/dubbing.test.ts` + cập nhật `specs/room/api-contracts.md`
- [X] TASK-MVD-06: Chạy kiểm thử toàn diện (`npm test` -> `42/42 PASSED`, `tsc`, `vite build`), cập nhật `verification.md` và push lên `origin/main`
