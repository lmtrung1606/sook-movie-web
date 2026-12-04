# Báo cáo Kiểm chứng & Đối soát Đặc tả - Code (`verification.md`)

## 1. Bảng Đối soát Chéo Yêu cầu — Code — Kiểm thử (Spec-to-Code Matrix)

| Mã Yêu cầu | Mô tả Tóm tắt | File Đã Thực Thi | Minh chứng Kiểm thử / Xác minh | Trạng thái |
| :--- | :--- | :--- | :--- | :---: |
| **REQ-OPT-001** | Bắt lỗi an toàn cho mọi sự kiện Socket thiếu/lỗi payload, không làm sập tiến trình Node.js | `backend/server.ts`, `backend/socket/socketHandler.ts` | Auto Test Suite 1 tại `backend/tests/stabilityAndOptimization.test.ts` (`join-room`, `join-solo-watch`, `chat-message`, `play`, `seek`, `change-episode`, `change-server`) | ✅ PASS |
| **REQ-OPT-002** | Giới hạn tần suất (throttle) theo từng Socket, cắt tin nhắn `<= 500` ký tự, `maxHttpBufferSize: 100 KB`, debounce phím tua `250ms` | `backend/server.ts`, `backend/socket/socketHandler.ts`, `frontend/src/components/VideoPlayer.jsx` | Auto Test Suite 2 tại `backend/tests/stabilityAndOptimization.test.ts` (spam 20 `reaction` chỉ qua 5, spam `chat` 1000 ký tự bị cắt còn 500) + Build Frontend | ✅ PASS |
| **REQ-OPT-003** | Bỏ polling định kỳ 5s tại `/lobby` (`0` request thừa khi không có biến động phòng) | `frontend/src/pages/Lobby.jsx` | Xác minh mã nguồn: đã gỡ bỏ hoàn toàn `setInterval(..., 5000)`, chỉ gọi `fetchRooms` khi mount / nhận `lobby-updated` / bấm nút Làm mới | ✅ PASS |
| **REQ-OPT-004** | Kênh Socket `join-lobby` / `leave-lobby` & tín hiệu `lobby-updated` (throttle `500ms`) bảo toàn lọc Global + Personal Blacklist | `backend/socket/socketHandler.ts`, `frontend/src/pages/Lobby.jsx`, `specs/room/api-contracts.md` | Auto Test Suite 3 tại `backend/tests/stabilityAndOptimization.test.ts` (phòng Private không bắn, 3 phòng Public liên tiếp gom thành 1 tín hiệu, `leave-lobby` ngừng nhận) | ✅ PASS |
| **REQ-OPT-005** | Lưu `localStorage` mỗi `10s`, đồng bộ `POST /api/auth/history` mỗi `60s` (khi lệch `>= 15s` và đang phát) + lưu khi `Pause`/ẩn tab (`keepalive: true`) + chế độ `silent` | `frontend/src/pages/Watch.jsx`, `frontend/src/context/AuthContext.jsx` | Xác minh mã nguồn & Build Vite thành công: tách rõ `localInterval (10s)` và `remoteInterval (60s)`, gắn listener `pause` / `visibilitychange` / `pagehide` | ✅ PASS |
| **REQ-OPT-006** | Tối ưu truy vấn DB `select('watchHistory')` khi đồng bộ lịch sử, bảo toàn giới hạn 50 phim & tương thích ngược API | `backend/controllers/authController.ts` | Auto Test Suite 5 tại `backend/tests/stabilityAndOptimization.test.ts` (thêm mới, cập nhật mốc thời gian, cắt tỉa 52 phim về đúng 50 phim) | ✅ PASS |
| **REQ-OPT-007** | Hợp nhất Cache Blacklist 1 nguồn trên Backend, helper cache 5 phút theo `userId` trên Frontend, xóa API lỗi 404 `GET /api/users/profile` | `backend/services/blacklistService.ts`, `backend/controllers/adminController.ts`, `frontend/src/utils/blacklistHelper.js`, `MovieDetail.jsx`, `Watch.jsx`, `Home.jsx`, `Filter.jsx` | Auto Test Suite 4 tại `backend/tests/stabilityAndOptimization.test.ts` (thêm/xóa Blacklist có hiệu lực tức thì ở cả Socket, Public API và `GET /api/rooms`); grep xác nhận 0 tham chiếu `GET /api/users/profile` | ✅ PASS |
| **REQ-OPT-008** | Xóa polling kép 30s lúc Bảo trì, tạm dừng polling `/api/admin/stats` khi ẩn tab Admin, nâng `apiLimiter` lên `300 req/15m` trên production | `frontend/src/App.jsx`, `frontend/src/pages/Admin.jsx`, `backend/middleware/rateLimiter.ts` | Auto Test Suite 6 tại `backend/tests/stabilityAndOptimization.test.ts` (`ratelimit-limit = 300` trên production) + đối soát `App.jsx` / `Admin.jsx` | ✅ PASS |
| **REQ-OPT-009** | Truyền mảng `trending` đã lọc Blacklist xuống `SidebarLeaderboard` (không gọi trùng API lần 2) & cache `sessionStorage` 3 phút cho Trang chủ | `frontend/src/pages/Home.jsx`, `frontend/src/components/SidebarLeaderboard.jsx` | Đối soát mã nguồn & Build Vite Production thành công (`0 errors`) | ✅ PASS |
| **REQ-OPT-010** | Chuẩn hóa log 1 dòng gắn nhãn `[ADMIN]`, `[AUTH]`, `[LOBBY]`, `[SOLO]`, `[ROOM]`, `[SOCKET]` kèm IP/username/số người online; trích xuất định danh từ cookie JWT trên Socket; 0 log rác cho thao tác tần suất cao | `backend/controllers/adminController.ts`, `backend/controllers/authController.ts`, `backend/socket/socketHandler.ts` | Auto Test Suite 7 tại `backend/tests/stabilityAndOptimization.test.ts` (kiểm chứng log login/logout/sai pass Admin không lộ mật khẩu, log vòng đời Socket và 0 log cho `play`/`seek`/`chat`/`stats`) | ✅ PASS |

## 2. Kết quả Chạy Kiểm thử & Build Thực tế
* **Backend Unit & Integration Tests (`npm test`):**
  * `tests/security.test.ts` (Hồi quy): **PASS 100%** (15/15 tests).
  * `tests/stabilityAndOptimization.test.ts` (Mới): **PASS 100%** (8/8 tests).
  * Tổng cộng: **2/2 Test Suites, 23/23 Tests PASS**.
* **Backend TypeScript Build (`npm run build:backend`):** **PASS** (`tsc` 0 lỗi).
* **Frontend Linter (`oxlint`) & Production Build (`npm run build:frontend`):** **PASS** (0 lỗi biên dịch, xuất đầy đủ bundle tại `frontend/dist`).
* **Kiểm tra Hạn chế (`AGENTS.md`):**
  * Không thêm bất kỳ dependency mới nào trong `package.json`.
  * Không thay đổi cấu trúc JSON Request/Response của bất kỳ Public REST API hiện có nào.
  * Không phát sinh hành vi ẩn ngoài tài liệu đặc tả.
