# Đề xuất Thay đổi (Change Proposal): Hệ thống Chủ đề Lễ hội Theo mùa (Seasonal Holiday Theme Engine)

## 1. Phát biểu Vấn đề (Problem Statement)
Trong các dịp lễ lớn cuối năm và đầu năm (Giáng Sinh, Giao Thừa, Tết Nguyên Đán), nền tảng xem phim chung cần mang lại không khí lễ hội ấm cúng, sang trọng đúng chất điện ảnh Netflix mà không sử dụng emoji thô kệch, không làm rối thanh điều hướng `<Navbar />`, không gây tụt FPS khi phát video HLS `.m3u8`, và cho phép Admin chủ động điều khiển từ Dashboard mà không phải sửa code/deploy lại.

## 2. Mục tiêu (Objectives)
* Xây dựng hệ thống 5 chế độ chủ đề (`auto`, `christmas`, `new-year`, `lunar-tet`, `none`) quản trị trực tiếp từ Admin Dashboard (`/admin`), lưu trữ bền vững trên MongoDB (`SystemSetting`) kèm RAM Cache và đồng bộ thời gian thực qua Socket.IO.
* Sử dụng 100% đồ họa Vector SVG tinh tế & Canvas 2D Bokeh nhẹ (tự ngắt hoàn toàn tại `/watch/*`, `/room/*`, `/admin*`), không dùng emoji hệ điều hành và không gắn nút bật/tắt trên `<Navbar />`.
