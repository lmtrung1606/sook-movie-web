# Yêu cầu Kỹ thuật (Requirements): Isolate AI Voiceover to `feature/ai-voiceover`

* **REQ-ISO-001 (Gỡ Sạch AI Thuyết Minh Khỏi `main`):**
  * **GIVEN** nhánh `main`
  * **WHEN** truy cập `Watch.jsx`, `Room.jsx`, hoặc gọi `/api/dubbing/*` và `sync-ai-dubbing`
  * **THEN** toàn bộ UI, hook, endpoint `/api/dubbing` và sự kiện `sync-ai-dubbing` **SHALL** được gỡ bỏ hoàn toàn.

* **REQ-ISO-002 (Không Ảnh Hưởng Tới Các Chức Năng Khác):**
  * **GIVEN** nhánh `main` sau khi gỡ AI Thuyết Minh
  * **WHEN** chạy toàn bộ bộ kiểm thử tự động Backend & Frontend cùng biên dịch Production (`tsc`, `vite build`)
  * **THEN** tất cả chức năng Nguồn Phát Âm Thanh gốc (`change-server` giữ tập & thời gian), Custom Netflix Player, PiP, iOS Fullscreen, Room Sync, Auth và Security **SHALL** hoạt động nguyên vẹn 100% (`0 errors`, `100% tests PASS`).

* **REQ-ISO-003 (Đóng Gói Thành 1 Commit Độc Lập Trên Nhánh `feature/ai-voiceover`):**
  * **GIVEN** nhánh mới `feature/ai-voiceover`
  * **WHEN** kiểm tra lịch sử commit trên nhánh đó
  * **THEN** toàn bộ mã nguồn AI Thuyết Minh **SHALL** nằm gọn trong 1 commit độc lập trên nền `main` mới nhất để sẵn sàng `git cherry-pick` khi cần khôi phục.
