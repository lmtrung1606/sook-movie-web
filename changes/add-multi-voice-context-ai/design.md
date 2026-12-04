# Thiết kế Kỹ thuật (Technical Design): Multi-Voice & Context AI Dubbing V2

## 1. Hợp đồng API Mở Rộng (Tương Thích Ngược 100%)

1. **`GET /api/dubbing/capabilities`**
   * **Response `200 OK`:**
     ```json
     {
       "contextAI": true,
       "studioMultiVoice": false
     }
     ```
2. **`POST /api/dubbing/translate-cues`** *(Giữ nguyên tương thích ngược với body cũ `{ texts }`)*
   * **Request Body:**
     ```json
     {
       "texts": ["Your Majesty, please reconsider!", "I have already made my decision."],
       "sourceLang": "eng",
       "movieContext": {
         "title": "Hoàng Hậu Tái Hôn",
         "genre": "Cổ trang, Chính kịch, Lãng mạn",
         "plot": "Hoàng hậu Navier của Đông Đế Quốc..."
       }
     }
     ```
   * **Response `200 OK`:**
     ```json
     {
       "translations": ["Bệ hạ, xin người hãy suy nghĩ lại!", "Trẫm đã quyết định rồi."],
       "roles": ["F", "M"],
       "engine": "gemini-context"
     }
     ```
3. **`GET /api/dubbing/tts?text=...&voice=female|male`**
   * Tham số `voice` (optional, mặc định `'female'`, chỉ nhận `'female' | 'male'`).
   * Header phản hồi thêm `Access-Control-Expose-Headers: X-Voice-Engine` và `X-Voice-Engine: google-wavenet | standard-dsp`.

## 2. Thuật Toán Suy Luận Vai Nói Tiếng Việt (`inferViSpeakerGender`)
Khi không dùng Gemini (hoặc với sub Tiếng Việt đọc tức thì trước khi batch phân vai xong), hệ thống dùng bộ trọng số từ vựng hội thoại Tiếng Việt kết hợp luân phiên đối thoại:
* **Dấu hiệu Nam (`M`):** Tự xưng `anh, trẫm, bổn vương, lão phu, tại hạ, bố, ba, chú, bác, ông, đại ca, huynh, đệ, thằng này` hoặc đối phương gọi câu trước; từ xưng hô hướng tới nữ `nàng, em yêu, vợ ơi, hoàng hậu`.
* **Dấu hiệu Nữ (`F`):** Tự xưng `em, thiếp, thần thiếp, nô tỳ, bổn cung, mẹ, má, chị, cô, dì, bà` hoặc hướng tới nam `chàng, chồng ơi, bệ hạ, công tử`.

## 3. Web Audio DSP Shaper (`frontend/src/utils/voiceAudioProcessor.js`)
* Khởi tạo `AudioContext` lười (*lazy init* khi người dùng bấm bật AI) nối chuỗi:
  `HTMLAudioElement -> MediaElementAudioSourceNode -> BiquadFilterNode (LowShelf 190Hz) -> BiquadFilterNode (Peaking 1400Hz) -> GainNode -> destination`.
* Khi đọc vai **`male`** ở chế độ `standard-dsp`:
  * Đặt `audio.preservesPitch = false` (`mozPreservesPitch = false`, `webkitPreservesPitch = false`) ở mức `playbackRate` trầm vừa phải hoặc dùng `BiquadFilter` ấm trầm (`+5.5 dB` ở `185Hz`, `-3.5 dB` ở `2400Hz` giảm âm sắc chói nữ) kết hợp ưu tiên giọng Nam bản địa (`Microsoft NamMinh` / `An`) nếu trình duyệt có sẵn!
* Khi đọc vai **`female`** hoặc **`google-wavenet`**:
  * Đặt `audio.preservesPitch = true`, bộ lọc phẳng `0 dB` trong trẻo tự nhiên.
