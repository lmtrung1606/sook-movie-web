# Đề xuất Thay đổi (Change Proposal): AI Thuyết Minh Đa Giọng Đọc & Ngữ Cảnh Điện Ảnh (V2)

## 1. Phát biểu Vấn đề (Problem Statement)
Phiên bản AI Thuyết Minh đầu tiên (V1) đã giúp phủ 100% kho phim nhưng còn 2 điểm giới hạn về trải nghiệm tự nhiên:
1. **Dịch máy thuần túy thiếu bối cảnh nhân vật:** Khi dịch phụ đề Tiếng Anh sang Tiếng Việt bằng Google GTX thuần, các đại từ `"I - You"` thường bị dịch cứng thành `"Tôi - Bạn"` thay vì xưng hô theo thể loại phim (*Trẫm - Nàng, Anh - Em, Đại ca - Đệ*).
2. **Chỉ có 1 giọng đọc nữ cố định:** Người xem không thể đổi sang giọng Nam trầm ấm hoặc bật chế độ **Đối đáp 2 giọng Nam & Nữ** theo lời thoại nhân vật.

## 2. Mục tiêu (Objectives)
* **Dịch Ngữ Cảnh Điện Ảnh & Phân Vai Tự Động (`M` / `F`):** Tích hợp tùy chọn `GEMINI_API_KEY` (`gemini-2.5-flash-lite`) dịch cụm 60–80 câu thoại bám sát tên phim, thể loại và tóm tắt nội dung, đồng thời gán vai giới tính người nói (`M` / `F`) cho cả phụ đề Tiếng Anh lẫn phụ đề Tiếng Việt có sẵn; tự động fallback 100% về Google GTX + bộ suy luận đại từ xưng hô Tiếng Việt khi không có key.
* **Hệ thống Đa Giọng Đọc 3 Tầng (Multi-Voice Hybrid Engine):**
  1. Giọng phòng thu **Google Cloud WaveNet (`vi-VN-Wavenet-D` Nam / `vi-VN-Wavenet-A` Nữ)** khi cấu hình `GOOGLE_TTS_API_KEY` (miễn phí 4 triệu ký tự/tháng).
  2. Giọng bản địa **Browser Native Neural (`Microsoft NamMinh` / `HoaiMy`)** có sẵn chính chủ trên trình duyệt Edge / Windows 11.
  3. **Web Audio DSP Voice Shaper (`AudioContext` + `BiquadFilter` + `Pitch/Detune`)** biến đổi âm sắc Nam trầm / Nữ thanh chạy **0đ trên mọi trình duyệt Chrome, Safari và Mobile**.
* Đồng bộ chế độ giọng đọc (`voiceMode`: `auto-duet`, `female`, `male`) trong Phòng Xem Chung (`Room.jsx`).

## 3. Phạm vi Thay đổi (Scope)
* **Backend:** `controllers/dubbingController.ts`, `routes/dubbingRoutes.ts`, `socket/socketHandler.ts`, `tests/dubbing.test.ts`, `.env.example`.
* **Frontend:** `utils/voiceAudioProcessor.js` (mới), `hooks/useAIVoiceover.js`, `components/AIVoiceoverPanel.jsx`, `pages/Watch.jsx`, `pages/Room.jsx`.
* **Specs:** Cập nhật `specs/room/api-contracts.md`.

## 4. Ngoài Phạm vi (Non-Goals)
* Không cài thêm bất kỳ thư viện npm mới nào; không dùng các cổng WebSocket cào lậu dễ bị chặn `403/429` trên IP máy chủ Render.
