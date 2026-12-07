# Ma trận Kiểm chứng (Verification Matrix): Netflix Cinema Audio UI & Shared Navbar

| Requirement ID | Mô tả | File Triển khai | Kiểm chứng | Trạng thái |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-UI-NFX-001` | Bảng màu Netflix Obsidian `#181818`, điểm nhấn `#E50914` & nút CTA thích ứng | `AIVoiceoverPanel.jsx`, `index.css` | Local Dev Server (`200 OK`) & `oxlint` (`0 errors`) | Verified ✅ |
| `REQ-UI-NFX-002` | Thay 100% emoji bằng bộ Vector SVG đơn sắc sắc nét | `AIVoiceoverPanel.jsx`, `Watch.jsx`, `Navbar.jsx` | Code Audit & Local UI | Verified ✅ |
| `REQ-UI-NFX-003` | Đồng bộ thanh `Nguồn Phát Âm Thanh` & Segmented Control | `Watch.jsx`, `Room.jsx` | Local Dev Server & `npm test` | Verified ✅ |
| `REQ-UI-NFX-004` | Thanh điều hướng dùng chung `<Navbar />` hoạt động đồng nhất trên `Home.jsx` & `MovieDetail.jsx` | `Navbar.jsx`, `navbarHelper.js`, `Home.jsx`, `MovieDetail.jsx` | `navbarHelper.test.mjs` (`PASS`) & Local HMR (`200 OK`) | Verified ✅ |
