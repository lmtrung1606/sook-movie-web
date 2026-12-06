# Danh sách Công việc (`sync-room-and-user-state`)

## Phase 1: Đồng bộ Phòng Xem Chung (`/room/:roomId`)
- [x] **TASK-01 (`REQ-ROOM-015`, `REQ-ROOM-016`, `REQ-ROOM-017`):** Mở rộng `activeRooms` trong `backend/socket/socketHandler.ts` với `playbackState`, `chatHistory` (tối đa 50 tin), trả thêm `currentTime`, `isPlaying`, `movie`, `chatHistory` trong `join-room` và hỗ trợ `sync-playback-state` từ Host cho thành viên mới.
- [x] **TASK-02 (`REQ-ROOM-015`, `REQ-ROOM-016`, `REQ-ROOM-017`, `REQ-ROOM-018`):** Cập nhật `Room.jsx`, `VideoPlayer.jsx`, `ChatBox.jsx`, `MovieDetail.jsx` để đồng bộ thời gian phát không giật lùi `0:00`, hỗ trợ URL rút gọn `/room/:id`, khôi phục chat khi F5 và sửa text sức chứa 5 người.
- [x] **TASK-03 (Gate 1 Verification):** Viết unit/integration test Jest cho Phase 1 và chạy kiểm thử 2-context E2E trên trình duyệt xác nhận toàn bộ kịch bản phòng xem chung.

## Phase 2: Đồng bộ Lịch sử Xem (`watchHistory`) Đa Thiết Bị & Phòng Chiếu
- [x] **TASK-04 (`REQ-AUTH-013`):** Bổ sung `duration` & `episodeName` vào `backend/models/User.ts` và `backend/controllers/authController.ts` (giữ tương thích ngược).
- [x] **TASK-05 (`REQ-AUTH-013`, `REQ-AUTH-014`, `REQ-AUTH-015`):** Tạo `frontend/src/utils/watchHistoryHelper.js`, cập nhật `AuthContext.jsx`, `Watch.jsx`, `Room.jsx`, `Home.jsx`, `MovieCarousel.jsx`.
- [x] **TASK-06 (Gate 2 Verification):** Viết Jest test cho `syncHistory`/`removeHistory` và kiểm chứng thực tế trên trình duyệt (thanh tiến độ đỏ đa context + xóa lịch sử không mọc lại + lưu lịch sử từ phòng chiếu).

## Phase 3: Đồng bộ Phiên Đa Tab, Hồ Sơ Cookie & `Solo Watch`
- [x] **TASK-07 (`REQ-USER-006`, `REQ-SOLO-001`):** Cấp lại cookie `token` khi `updateProfile` trong `backend/controllers/userController.ts`; thêm sự kiện `leave-solo-watch` trong `backend/socket/socketHandler.ts`.
- [x] **TASK-08 (`REQ-AUTH-016`, `REQ-SOLO-001`):** Cập nhật `AuthContext.jsx` (kiểm tra `/api/auth/me` khi khởi chạy + đồng bộ `storage` đa tab) và `Watch.jsx` (reconnect `join-solo-watch` + idle/ended `leave-solo-watch`).
- [x] **TASK-09 (Gate 3 Verification & Docs):** Viết test Jest & Frontend test cho Phase 3, chạy full regression + build, kiểm chứng E2E trên trình duyệt, cập nhật `specs/` + `verification.md`, và dọn tài khoản QA tạm.
