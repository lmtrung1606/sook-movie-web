# Bảng Kiểm chứng Spec-to-Code (Verification Matrix): Multi-Voice & Context AI V2

| Requirement ID | Mô tả Yêu cầu | File Triển khai | Kiểm chứng | Trạng thái |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-MVD-001` | Dịch ngữ cảnh điện ảnh bằng Gemini + fallback tự động Google GTX | `dubbingController.ts`, `useAIVoiceover.js`, `Watch.jsx`, `Room.jsx` | Jest `dubbing.test.ts` (`42/42 PASSED`) | Verified ✅ |
| `REQ-MVD-002` | Phân vai `M`/`F` cho cả sub Anh dịch sang lẫn sub Việt có sẵn | `dubbingController.ts`, `useAIVoiceover.js` | Jest `dubbing.test.ts` (`inferViSpeakerGender`, `sourceLang=vie`) | Verified ✅ |
| `REQ-MVD-003` | Multi-voice TTS (`male`/`female`) với Google WaveNet + fallback DSP | `dubbingController.ts`, `dubbingRoutes.ts` | Jest `dubbing.test.ts` (`X-Voice-Engine: google-wavenet` / `standard-dsp`) | Verified ✅ |
| `REQ-MVD-004` | Web Audio DSP Voice Shaper & Browser Native Voices trên Frontend | `voiceAudioProcessor.js`, `AIVoiceoverPanel.jsx`, `useAIVoiceover.js` | Frontend Unit Check & Vite Production Build (`0 errors`) | Verified ✅ |
| `REQ-MVD-005` | Đồng bộ `voiceMode` qua Socket `sync-ai-dubbing` trong Phòng xem chung | `socketHandler.ts`, `Room.jsx`, `specs/room/api-contracts.md` | Jest `dubbing.test.ts` (`sync-ai-dubbing` + invalid mode strip) | Verified ✅ |
