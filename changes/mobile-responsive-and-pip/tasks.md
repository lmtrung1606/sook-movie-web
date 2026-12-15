# Danh sách Công việc (`mobile-responsive-and-pip`)

## Phase 1: Khôi phục & Nâng cấp Hình Trong Hình (PiP) + Dynamic Island
- [x] **TASK-01 (`REQ-PIP-001`):** Bổ sung `isPipSupported`, `isVideoInPip`, `toggleVideoPip` (Dual-Engine W3C + Apple WebKit iOS) vào `frontend/src/utils/netflixPlayerCore.js`.
- [x] **TASK-02 (`REQ-PIP-002`, `REQ-PIP-003`):** Bổ sung nút PiP, phím tắt `P`, màn hình placeholder khi đang phát PiP, và tích hợp `navigator.mediaSession` (Tên phim, Tập, Poster, `±10s`) vào `NetflixPlayerOverlay.jsx`, `Watch.jsx`, `VideoPlayer.jsx`, `Room.jsx`.
- [x] **TASK-03 (Gate 1 Verification):** Viết và chạy pass 100% unit tests cho cả 2 nhánh W3C PiP & WebKit iOS PiP trong `frontend/tests/netflixPlayer.test.mjs`.

## Phase 2: Tối ưu Khung Player cho iPhone 18 / 18 Pro Max & Mobile
- [x] **TASK-04 (`REQ-IOS18-001`..`003`):** Cập nhật `frontend/index.html` (`viewport-fit=cover`), `frontend/src/index.css` (safe-area Dynamic Island / Home Indicator + chống callout Safari), và `NetflixPlayerOverlay.jsx` (nút `Vừa khung` ↔ `Tràn viền` + Pinch-to-Zoom 2 ngón trong Fullscreen, vùng chạm chuẩn Apple HIG).
- [x] **TASK-05 (Gate 2 Verification):** Kiểm thử Live Browser E2E khung Player trên kích thước iPhone 18 Pro Max Portrait (`440×956`) & Landscape (`956×440`) xác nhận nút PiP, Tràn viền Fullscreen và bố cục không đè nút.

## Phase 3: Tối ưu Responsive Toàn Diện Các Trang Mobile (`360px – 440px`)
- [x] **TASK-06 (`REQ-MOB-001`..`006`):** Chuẩn hóa `text-base md:text-sm` chống auto-zoom iOS và tối ưu responsive Mobile cho `Watch.jsx`, `Room.jsx`, `ChatBox.jsx`, `Navbar.jsx`, `MovieDetail.jsx`, `Lobby.jsx`, `Profile.jsx`, `Login.jsx`, `Register.jsx`, `AIVoiceoverPanel.jsx`.
- [x] **TASK-07 (Gate 3 Verification & Docs):** Kiểm thử Live Browser E2E đa màn hình Mobile (`360×800`, `402×874` iPhone 18, `440×956` & `956×440` iPhone 18 Pro Max) trên các trang chính, chạy full regression Jest + Frontend Tests + `vite build`, cập nhật `specs/room/spec.md` & `verification.md`.
