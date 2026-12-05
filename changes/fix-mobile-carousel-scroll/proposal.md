# Đề xuất Thay đổi: Sửa lỗi Không Cuộn Ngang được Section Phim trên Mobile (`fix-mobile-carousel-scroll`)

## 1. Vấn đề (Why)
Trên giao diện điện thoại/máy tính bảng (iOS Safari, Android Chrome), người dùng không thể vuốt ngang qua các danh sách phim (`MovieCarousel.jsx` như *Top Thịnh Hành*, *Phim Chiếu Rạp*, *Phim Đề Xuất*...).
Nguyên nhân gốc rễ:
- Container cuộn ngang của `MovieCarousel.jsx` đang đặt inline style `touchAction: 'pan-y'`, khiến trình duyệt cảm ứng khóa hoàn toàn thao tác vuốt ngang (`pan-x`) và chỉ cho phép vuốt dọc.
- Trên màn hình nhỏ (`< md`), hai nút mũi tên điều hướng Trái/Phải bị ẩn (`hidden md:flex`) và sự kiện `onMouseDown`/`onMouseMove` chỉ hoạt động với chuột máy tính, làm mất toàn bộ khả năng cuộn ngang trên thiết bị cảm ứng.
- Ngoài ra, class `.scrollbar-hide` dùng trên các thanh cuộn ngang chưa có quy tắc `::-webkit-scrollbar { display: none; }` trong `frontend/src/index.css`.

## 2. Mục tiêu (What)
- Cho phép vuốt ngang mượt mà theo quán tính cảm ứng (`pan-x`) đồng thời vẫn giữ nguyên thao tác vuốt dọc cuộn trang (`pan-y`) trên mọi thiết bị di động.
- Bổ sung định nghĩa `.scrollbar-hide` trong `frontend/src/index.css` để ẩn thanh cuộn ngang mặc định trên trình duyệt WebKit/Blink/Firefox/Edge.
- Giữ nguyên tính năng kéo chuột (drag-to-scroll) và nút mũi tên trên Desktop.

## 3. Không thuộc phạm vi (Non-Goals)
- Không thay đổi bố cục thẻ phim hay kích thước poster hiện tại.
- Không thêm thư viện carousel bên ngoài.
