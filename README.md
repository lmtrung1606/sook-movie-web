# Sook Movie Web 🍿

**Sook Movie Web** là nền tảng xem phim trực tuyến thời gian thực (**Real-time Co-watching**) phong cách Netflix, cho phép người dùng tạo phòng xem chung cùng bạn bè với độ đồng bộ cao qua **Socket.IO**, tích hợp lịch sử xem đa thiết bị, chat thời gian thực, chuyển đổi mượt nguồn âm thanh (`Vietsub / Thuyết Minh / Lồng Tiếng`) và bảng điều khiển quản trị (**Admin Dashboard**).

* **Triển khai (Deployment):** Frontend trên Vercel *(Private Domain — giới hạn truy cập nội bộ)* · Backend trên Render
  > 💡 *Lưu ý: Do Backend chạy trên gói miễn phí của Render, lần đầu truy cập có thể mất khoảng 30–50 giây để server khởi động lại (cold start). Sau khi lên là các thao tác tiếp theo chạy mượt bình thường.*

---

## 🚀 Tính năng nổi bật

### 1. Xem chung thời gian thực (Real-time Co-watching)
* **Đồng bộ chính xác (Playback Sync):** Đồng bộ tức thời các thao tác `Play`, `Pause`, `Seek` và chuyển tập giữa mọi thành viên trong phòng qua **Socket.IO**.
* **Đồng bộ người vào trễ (Late-Join Sync):** Thành viên vào phòng sau tự động đồng bộ đúng URL tập phim, mốc thời gian đang phát và lịch sử khung chat.
* **Chống vòng lặp vô hạn (Loop Prevention):** Ngăn chặn hiệu ứng ping-pong đồng bộ giữa nhiều thiết bị khi thao tác đồng thời.
* **Phân quyền phòng (Host / Guest):** Hỗ trợ phòng Public / Private (có mật khẩu) và chế độ khóa điều khiển chỉ dành cho Host.

### 2. Trải nghiệm xem & Tương tác
* **Nguồn phim & Metadata:** Tích hợp **OPhim API** (luồng `.m3u8` qua `Hls.js`) và **OMDB / IMDB** (điểm số, diễn viên, đạo diễn) cùng tính năng tìm kiếm gợi ý (*Auto-suggest*).
* **Lịch sử xem đa thiết bị (Cross-device Watch History):** Tự động lưu tiến trình xem (tập phim, mốc giây) đồng bộ theo tài khoản để tiếp tục xem trên nhiều thiết bị.
* **Chuyển đổi nguồn âm thanh mượt mà:** Hỗ trợ chuyển giữa các nguồn `Vietsub`, `Thuyết Minh` và `Lồng Tiếng` mà vẫn giữ nguyên tập phim và mốc thời gian đang xem.
* **Tương tác trực tiếp:** Sảnh chờ (Lobby), Live Chat tích hợp ảnh động **Giphy API**, thả reaction và tối ưu thao tác vuốt ngang trên thiết bị di động.

### 3. Bảo mật & Độ ổn định kết nối
* **First-Party API Proxy & Socket Auth Ticket (60s):** Hỗ trợ xác thực ổn định kể cả trong chế độ Ẩn danh (Incognito) và Safari ITP, kèm đồng bộ đăng nhập đa tab (**Multi-tab Auth**).
* **Bảo vệ API:** Tích hợp `Helmet`, `express-rate-limit`, `express-validator`, JWT cookie-based auth và structured lifecycle logging.

### 4. Admin Dashboard
* Quản lý người dùng (phân quyền, khóa/mở tài khoản), theo dõi danh sách phòng đang hoạt động, ép đóng phòng (*Force Close*) và biểu đồ thống kê hệ thống (**Chart.js**).

---

## 🛠️ Công nghệ sử dụng (Tech Stack)

| Lớp | Công nghệ |
| :--- | :--- |
| **Frontend** | React 19, Vite, Tailwind CSS v4, React Router v7, `hls.js`, `react-player`, `socket.io-client`, Chart.js, `oxlint` |
| **Backend** | Node.js, TypeScript, Express 5, MongoDB (Mongoose 9), Socket.IO v4, JWT, `bcryptjs`, Helmet, Rate Limit, OpenAI SDK |
| **Testing & DevOps** | Jest (Backend), Node Test Runner (`node --test`, Frontend), Docker Compose, Vercel & Render |

---

## 📦 Hướng dẫn cài đặt & Chạy local

### 1. Cấu hình biến môi trường
* **Backend:** Tạo `backend/.env` từ `backend/.env.example` (`PORT`, `MONGO_URI`, `JWT_SECRET`, ...).
* **Frontend:** Tạo `frontend/.env` từ `frontend/.env.example` (`VITE_API_URL`, `VITE_GIPHY_API_KEY`, ...).

### 2. Chạy Backend
```bash
cd backend
npm install
npm run dev      # Chạy chế độ phát triển (TypeScript)
npm test         # Chạy bộ unit/integration test với Jest
```

### 3. Chạy Frontend
```bash
cd frontend
npm install
npm run dev      # Chạy tại http://localhost:5173
npm test         # Chạy bộ test frontend (node --test)
npm run lint     # Kiểm tra code với oxlint
```

*(Hoặc chạy nhanh toàn bộ stack bằng `docker compose up` ở thư mục gốc).*
