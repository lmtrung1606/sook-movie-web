# Kiến trúc: Sook Movie Web

## Công nghệ sử dụng (Tech Stack)
*   **Frontend:** React.js, Vite, Tailwind CSS v4, React Router DOM, Hls.js (Video Player), Socket.io-client.
*   **Backend:** Node.js, Express.js, Socket.io (Real-time).
*   **Database:** MongoDB, Mongoose ORM.
*   **Xác thực (Authentication):** JWT (JSON Web Tokens), bcryptjs.

## Cấu trúc Thư mục
```text
sook-movie-web/
├── backend/            # Express Node.js Server
│   ├── controllers/    # Xử lý logic request (REST)
│   ├── middleware/     # Express middlewares (Auth, Rate Limit, Validation)
│   ├── models/         # Mongoose schemas (User, Blacklist)
│   ├── routes/         # Khai báo Express routing
│   ├── socket/         # Xử lý sự kiện Socket.io
│   └── server.ts       # Điểm vào (Entry point) của ứng dụng
└── frontend/           # Vite React Application
     ├── src/
     │   ├── components/ # Các UI components dùng chung (MovieCarousel, SidebarLeaderboard, etc.)
     │   ├── context/    # React Context (Quản lý AuthContext, State)
     │   ├── pages/      # Components ở cấp độ route (Home, Filter, Room, etc.)
     │   ├── services/   # Hàm bọc (wrappers) gọi API
     │   └── utils/      # Các hàm hỗ trợ (helpers)
     └── public/         # Tài nguyên tĩnh (Static assets)
```

## Giao diện & Hệ thống Movie Card UI
*   **Chế độ Thường (Normal Card View):**
    *   Poster tỷ lệ 2:3 với góc bo rounded (`rounded-xl`), hiển thị badge ngôn ngữ/phụ đề (`P.Đề`/`Vietsub`) ở chính giữa cạnh dưới.
    *   Nội dung phía dưới poster: Dòng 1 chứa Tên tiếng Việt (chữ trắng đậm, cắt 1 dòng với `truncate` & tooltip `title`), Dòng 2 chứa Tên tiếng Anh / Tên gốc (chữ xám `text-gray-400`, cắt 1 dòng).
*   **Chế độ Hover Preview Card (Netflix / VieON Popover):**
    *   Khi hover, hiển thị card xem trước mở rộng (`w-[270px] - w-[320px]`, `z-50`, hiệu ứng `scale-95 group-hover:scale-100 opacity-100`).
    *   Bao gồm: Ảnh banner 16:9 phía trên với gradient làm mờ, Tên tiếng Việt và Tên gốc chữ vàng accent (`#ffcc4d`).
    *   **3 Nút Thao Tác:** `[ ▶ Xem ngay ]` (vàng nổi bật), `[ ♥ Thích ]` (viền mờ, tích hợp favorite context & toast), `[ ℹ Chi tiết ]` (viền mờ).
    *   Badge chỉ số IMDb (thu thập động từ API `imdb.vote_average` / `tmdb.vote_average` / `imdbRating`, ẩn hoàn toàn nếu không có điểm IMDb), chất lượng (`HD`), năm sản xuất, số tập, và thể loại phân tách bằng dấu chấm (`•`).
    *   **Định vị Thông minh (Smart Edge-Alignment):** Tự động căn lề trái `left-0` cho item đầu tiên, căn lề phải `right-0` cho item cuối cùng, và căn giữa `left-1/2 -translate-x-1/2` cho các item giữa để chống tràn viền màn hình (clipping/overflow).

## Phong cách Kiến trúc
Ứng dụng sử dụng kiến trúc **Client-Server**.
*   **REST API:** Xử lý các tác vụ lưu trữ có trạng thái (xác thực, hồ sơ người dùng, lịch sử xem, quản lý admin).
*   **Hướng sự kiện (WebSockets):** Xử lý đồng bộ hóa thời gian thực, độ trễ thấp cho quá trình phát video và tin nhắn chat sử dụng Socket.io.

## Ranh giới Module
*   **Module Auth (Xác thực):** Đăng ký, đăng nhập, cấp phát JWT.
*   **Module User (Người dùng):** Theo dõi lịch sử xem, quản lý danh sách phim yêu thích.
*   **Module Room (Real-time):** Tạo phòng, đồng bộ client (play/pause/seek), chat, quản lý host. Trạng thái được lưu hoàn toàn trên bộ nhớ (RAM).
*   **Module Admin (Quản trị):** Phân tích hệ thống, kiểm duyệt người dùng, can thiệp phòng (ép đóng), và lọc nội dung (blacklist toàn cục và cá nhân).
*   **Module AI:** Chatbot AI dựa trên OpenAI để gợi ý phim.

## Luồng Dữ liệu (Data Flow)
1.  **Dữ liệu Tiêu chuẩn:** Frontend (`axios`) -> Backend (`Express Router` -> `Controller`) -> Database (`Mongoose`).
2.  **Dữ liệu Real-time:** Frontend (`socket.io-client`) <-> Backend (`socket.io` handler). Các phòng được lưu tạm trên bộ nhớ (cache) trong object `activeRooms` ở file `socketHandler.ts`.
3.  **Dữ liệu Lọc Nội dung:** Backend đọc blacklist từ MongoDB, cache lại trên RAM (TTL 5 phút), và áp dụng vào danh sách phòng khi có request từ client.

## Kiến trúc Cơ sở dữ liệu
MongoDB được sử dụng làm kho dữ liệu chính.
*   **Các Models đã phát hiện:** `User`, `Blacklist`.
*   *Lưu ý:* Thông tin phòng (Rooms) KHÔNG được lưu xuống database; chúng chỉ tồn tại trên RAM của ứng dụng.

## Luồng Xác thực
*   Người dùng xác thực qua `/api/auth/login` để nhận JWT.
*   JWT được gửi kèm trong headers (`Authorization: Bearer <token>`) đối với các route được bảo vệ.
*   Xác thực Admin sử dụng một Admin JWT riêng biệt, được bảo vệ bởi `adminAuthMiddleware`.

## Tích hợp Dịch vụ Ngoài
*   **API OPhim / OMDB:** Lấy dữ liệu phim, điểm số IMDB, và diễn viên (đã ghi nhận trong README).
*   **API Giphy:** Lấy ảnh động (GIF) cho hệ thống chat.
*   **API OpenAI:** Phục vụ chatbot AI.

## Xử lý Nền (Background Processing)
*   **ĐÃ XÁC NHẬN:** Không phát hiện hàng đợi chuyên dụng (như Redis/Bull) hoặc cron jobs trong mã nguồn. Các cơ chế caching (như cache public blacklist) sử dụng các biến TTL đơn giản trên RAM.

## Thông tin Triển khai (Deployment)
*   **Backend:** Bao gồm `Dockerfile` và `docker-compose.yml`, hỗ trợ triển khai bằng container.
*   **Frontend:** Bao gồm `vercel.json`, cho thấy frontend được host trên Vercel.
*   **Môi trường:** Có sự phân tách giữa `.env.development` và `.env.production`.
