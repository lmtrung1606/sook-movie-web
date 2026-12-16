# Đề xuất Thay đổi (Change Proposal): Tách Tính Năng AI Thuyết Minh Sang Nhánh `feature/ai-voiceover` & Gỡ Khỏi `main`

## 1. Mục tiêu
* Gỡ bỏ hoàn toàn tính năng **AI Thuyết Minh Tự Động** (`AIVoiceoverPanel`, `useAIVoiceover`, `/api/dubbing`, `sync-ai-dubbing`) khỏi nhánh `main` để nhánh sản xuất chính gọn nhẹ, ổn định tuyệt đối.
* Bảo toàn **100%** mọi tính năng khác trên `main`: Nguồn Phát Âm Thanh gốc của KKPhim (`Vietsub / Thuyết Minh / Lồng Tiếng` giữ nguyên tập & thời gian `REQ-DUB-001..006`), Custom Netflix Player, Mobile Gestures, Dual-Engine PiP, iOS Fullscreen, Shared `<Navbar />`, Lobby, Room Sync và Bảo mật.
* Lưu trữ toàn bộ mã nguồn AI Thuyết Minh hoàn chỉnh mới nhất thành **1 commit độc lập** trên nhánh `feature/ai-voiceover` để có thể `cherry-pick` trở lại bất cứ lúc nào.
