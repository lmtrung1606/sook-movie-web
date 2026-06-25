# Sook Movie Web 🍿

Sook là một nền tảng xem phim trực tuyến thời gian thực (Co-watching) cho phép bạn xem chung với bạn bè, người yêu, hoặc gia đình một cách đồng bộ hoàn hảo. Với giao diện mang đậm phong cách cao cấp (Netflix-style), Sook đem lại trải nghiệm giải trí trọn vẹn nhất.

## 🚀 Tính năng nổi bật (Features)

### 1. Nền tảng Xem Chung Thời Gian Thực (Real-time Co-watching)
- **Đồng bộ hóa (Sync):** Tự động đồng bộ các thao tác `Play`, `Pause`, `Seek` và chuyển tập giữa các người xem trong phòng thông qua **Socket.io**.
- **Chống vô hạn vòng lặp:** Xử lý triệt để hiện tượng infinite loop (ping-pong effect) giữa các máy tính khi có nhiều người cùng thao tác.
- **Phân quyền (Host/Guest):** Người tạo phòng (Host) nắm quyền kiểm soát chính, có thể thiết lập chế độ "Chỉ Host mới được thao tác" để tránh bị loạn.

### 2. Giao Tiếp & Kết Nối (Social & Interactive)
- **Sảnh chờ (Lobby):** Khu vực chung để mọi người giao lưu, tìm phòng Public đang mở hoặc rủ rê xem chung.
- **Phòng Public / Private:** Hỗ trợ tạo phòng riêng tư yêu cầu mật khẩu.
- **Live Chat & Giphy:** Chat thời gian thực trong phòng, tích hợp tìm kiếm ảnh động GIF từ **Giphy API**.
- **Tương tác (Reaction):** Nút thả tim bay lơ lửng trên màn hình để thể hiện cảm xúc khi xem các cảnh cao trào.

### 3. Kho Nội Dung Khổng Lồ
- **OPhim API & OMDB/IMDB:** Lấy dữ liệu tự động từ nguồn OPhim, kết hợp với điểm số IMDB, thông tin Diễn viên (Cast) và Đạo diễn từ OMDB.
- **Tìm kiếm thông minh (Auto-suggest):** Gợi ý kết quả tìm kiếm ngay khi đang gõ phím.
- **Lưu lịch sử xem (Watch History):** Tự động lưu lại tiến trình xem (Tập đang xem, Số phút đang dừng) vào Profile cá nhân để tiếp tục xem bất cứ lúc nào.
- **Xem cá nhân (Solo Watch):** Tính năng theo dõi dành cho những ai chỉ muốn "cày" phim một mình.

### 4. Admin Dashboard (Trạm Chỉ Huy)
- Hệ thống quản lý dành riêng cho Admin với biểu đồ và số liệu thống kê (Metrics).
- **Quản lý Users:** Xem danh sách, đăng ký mới, phân quyền và khóa tài khoản.
- **Quản lý Rooms:** Theo dõi các phòng đang hoạt động và có quyền **Ép đóng phòng (Force Close)** nếu vi phạm.

### 5. Giao Diện (UI/UX)
- Giao diện chuẩn **Netflix** với Dark Mode sâu (nền `#0d0d0d`).
- SEO Meta Tags động tối ưu hóa trải nghiệm tìm kiếm (`react-helmet-async`).
- Các chỉ số thiết kế với phong cách Glassmorphism, Gradient Glowing sang trọng.

## 🛠️ Công nghệ sử dụng (Tech Stack)

### Frontend
- **Framework:** React.js (Vite)
- **Styling:** Tailwind CSS v4
- **Routing:** React Router DOM
- **Player:** Hls.js (xử lý luồng `.m3u8`) & React-Player
- **State/SEO:** Context API, React-Helmet-Async

### Backend
- **Runtime:** Node.js
- **Framework:** Express.js
- **Database:** MongoDB (Mongoose)
- **Authentication:** JWT (JSON Web Tokens), bcryptjs
- **Real-time:** Socket.io

## 📦 Hướng dẫn cài đặt (Installation)

Dự án được chia làm 2 phần độc lập: Frontend và Backend. Cần chạy cả 2 để hệ thống hoạt động.

### 1. Cấu hình Môi trường (.env)
- **Backend:** Tạo file `backend/.env` chứa các biến: `PORT=5000`, `MONGO_URI=your_mongodb_url`, `JWT_SECRET=your_secret`.
- **Frontend:** Tạo file `frontend/.env` chứa các biến: `VITE_API_URL=http://localhost:5000`, `VITE_OMDB_API_KEY=your_key`, `VITE_GIPHY_API_KEY=your_key`.

### 2. Khởi động Backend (Socket & API Server)
Mở terminal 1, di chuyển vào thư mục `backend`:
```bash
cd backend
npm install
npm start
```
Server sẽ chạy tại `http://localhost:5000`.

### 3. Khởi động Frontend (Giao diện React)
Mở terminal 2, di chuyển vào thư mục `frontend`:
```bash
cd frontend
npm install
npm run dev
```
Giao diện sẽ chạy tại `http://localhost:5173`.