# Sook Co-watching Movie Platform 🍿

Một nền tảng xem phim trực tuyến đồng bộ thời gian thực (Co-watching) dành cho cặp đôi hoặc nhóm bạn bè, được thiết kế với giao diện chuẩn rạp phim (Netflix-style).

## 🚀 Tính năng nổi bật (Features)
- **Đồng bộ thời gian thực (Real-time Sync):** Tự động đồng bộ các thao tác Play, Pause, Seek video giữa các máy tính với nhau qua WebSocket. Xử lý triệt để tình trạng vô hạn vòng lặp (infinite loop) nhờ cờ `isProgrammatic`.
- **Trải nghiệm phim ảnh (Movie API):** Tích hợp trực tiếp OPhim API (`v1/api`), hiển thị hàng ngàn bộ phim đa dạng Thể Loại, Quốc Gia. Hỗ trợ thanh tìm kiếm (Search), phân trang (Pagination).
- **Giao diện đẳng cấp (Netflix UI):** Sử dụng Tailwind CSS tạo hiệu ứng Dark Mode sâu (`#141414`), thẻ phim scale khi hover, thanh điều hướng trong suốt.
- **Tính năng trong phòng (Room):**
  - Giới hạn 2 người / phòng.
  - Box Chat thời gian thực.
  - Nút **Thả Tim (Reaction)** với hiệu ứng bay lên màn hình sinh động.
  - Tính năng **Chọn Tập Phim** ngay trong phòng chiếu.
- **Hỗ trợ link tự do (Custom Links):** Người dùng có thể tự dán link YouTube (.mp4) hoặc HLS stream (.m3u8) để xem chung với bạn bè.

## 🛠️ Công nghệ sử dụng (Tech Stack)
- **Frontend:** React.js (Vite), Tailwind CSS v4, React-Player (cho YouTube/MP4), HLS.js (Native video xử lý m3u8), React Router DOM.
- **Backend:** Node.js, Express.js.
- **Real-time:** Socket.io.

## 📦 Hướng dẫn cài đặt (Installation)

Dự án được chia làm 2 phần độc lập: Frontend và Backend. Cần chạy cả 2 để hệ thống hoạt động.

### 1. Khởi động Backend (Socket Server)
Mở terminal 1, di chuyển vào thư mục `backend`:
```bash
cd backend
npm install
node server.js
```
Server sẽ chạy tại `http://localhost:5000`.

### 2. Khởi động Frontend (Giao diện React)
Mở terminal 2, di chuyển vào thư mục `frontend`:
```bash
cd frontend
npm install
npm run dev
```
Giao diện sẽ chạy tại `http://localhost:5173`.

## 💡 Lưu ý quan trọng cho Antigravity (Context)
Dự án này đã hoàn thiện **Giai đoạn 1 (Core MVP)** và **Giai đoạn 2 (UI/UX Netflix)**.
Các thành phần chính:
- `Home.jsx`: Nơi gọi API, lọc phim, tìm kiếm, có Hero Banner siêu bự.
- `MovieDetail.jsx`: Trang chi tiết hiển thị tóm tắt, diễn viên, điểm số.
- `Room.jsx`: Quản lý logic phòng, danh sách tập phim, đồng bộ.
- `VideoPlayer.jsx`: Tách biệt HLS/ReactPlayer, xử lý buffering.
- `socketHandler.js` (Backend): Các event `play`, `pause`, `seek`, `change-episode`, `reaction`, `chat-message`.