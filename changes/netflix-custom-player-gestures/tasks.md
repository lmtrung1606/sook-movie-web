# Danh sách Công việc (`netflix-custom-player-gestures`)

## Phase 1: Bộ máy Cử chỉ Cộng dồn & Giao diện `NetflixPlayerOverlay`
- [x] **TASK-01 (`REQ-PLAYER-001`..`004`):** Xây dựng `frontend/src/utils/netflixPlayerCore.js` chứa state machine phân vùng chạm, double-tap cộng dồn lũy kế `±10s` với single-commit debounce `350ms`, kẹp biên `[0, duration]` và helper định dạng thời gian/buffer.
- [x] **TASK-02 (`REQ-PLAYER-001`..`005`):** Xây dựng `frontend/src/components/NetflixPlayerOverlay.jsx` và bổ sung keyframes ripple/chevron trong `frontend/src/index.css` (hỗ trợ Touch vs Mouse, Long-press `2x`, Screen Lock `🔒`, thanh kéo đỏ `#E50914`, âm lượng độc lập AI ducking, Fullscreen Android/Desktop + Pseudo-Fullscreen iPhone iOS).
- [x] **TASK-03 (Gate 1 Verification):** Viết và chạy pass 100% bộ unit test `frontend/tests/netflixPlayer.test.mjs` cho toàn bộ nhánh logic của state machine.

## Phase 2: Tích hợp vào Trang Xem Lẻ (`Watch.jsx`)
- [x] **TASK-04 (`REQ-PLAYER-006`):** Tích hợp `NetflixPlayerOverlay` (`allowSpeedControl={true}`, nút Tập tiếp theo, phím tắt bàn phím, `playsInline`) vào `frontend/src/pages/Watch.jsx`.
- [x] **TASK-05 (Gate 2 Verification):** Kiểm thử Live Browser E2E trên `/watch/:slug` ở khung nhìn Mobile cảm ứng (`390×844`): chạm đơn ẩn/hiện controls, chạm đúp cộng dồn `+30s` / `-10s`, nhấn giữ `2x`, khóa màn hình `🔒`, kéo thanh tiến độ đỏ và Fullscreen.

## Phase 3: Tích hợp vào Phòng Xem Chung (`VideoPlayer.jsx` / `Room.jsx`) & Hoàn thiện
- [x] **TASK-06 (`REQ-PLAYER-007`):** Tích hợp `NetflixPlayerOverlay` (`allowSpeedControl={false}`, `playsInline`, gom 1 lệnh Socket `seek` khi chạm cộng dồn) vào `frontend/src/components/VideoPlayer.jsx` và truyền tiêu đề phim/tập từ `frontend/src/pages/Room.jsx`.
- [x] **TASK-07 (Gate 3 Verification & Docs):** Kiểm thử Live Browser E2E 2 Context trong Phòng xem chung (Mobile Guest chạm đúp cộng dồn đồng bộ mượt sang Host 1 lần duy nhất, không có nút `2x`, 0 lỗi console), chạy full regression Jest + Frontend Test + `vite build`, cập nhật `specs/room/spec.md` & `verification.md`.
