# Đề xuất Thay đổi (Change Proposal): Nâng cấp Giao diện AI Thuyết Minh & Nguồn Phát Chuẩn Netflix Cinema

## 1. Phát biểu Vấn đề (Problem Statement)
Khung `AI Thuyết Minh Tự Động` và cụm `Nguồn Phát Âm Thanh` hiện tại sử dụng nền/viền xanh lá (`emerald`), cục nút màu xanh lục và các emoji mặc định của hệ điều hành Windows (`🎙️`, `📂`, `🗣️`, `🎯`), gây lệch tông so với ngôn ngữ thiết kế tối giản điện ảnh kiểu Netflix (`#141414`, `#181818`, `#E50914`, nút trắng `bg-white text-[#141414]`) của toàn trang Sook Movie.

## 2. Mục tiêu (Objectives)
* Đồng bộ 100% bảng màu **Netflix Obsidian (`#181818` / `border-white/[0.08]`)**, điểm nhấn **Netflix Red (`#E50914`)** và nút hành động **Pure White / Smoky Glass**.
* Thay thế toàn bộ emoji hệ điều hành bằng **Vector SVG đơn sắc** sắc nét kèm hiệu ứng sóng âm Equalizer mượt mà khi đang đọc.
* Thiết kế lại thanh `Nguồn Phát Âm Thanh` & `Tự động ưu tiên` dạng **Segmented Control** liền khối trên `Watch.jsx` và `Room.jsx`.
* Bảo toàn 100% logic hoạt động và các bài kiểm thử tự động hiện có.
