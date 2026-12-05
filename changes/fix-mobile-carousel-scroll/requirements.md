# Yêu cầu Hệ thống (Requirements)

*   **REQ-SCROLL-001 (Vuốt ngang cảm ứng trên Mobile):** GIVEN người dùng mở trang có section `MovieCarousel` trên thiết bị màn hình cảm ứng (Mobile/Tablet) WHEN họ vuốt ngang sang trái/phải trên danh sách phim THEN container SHALL cuộn ngang mượt mà theo hướng vuốt (`touch-action: pan-x pan-y` và `-webkit-overflow-scrolling: touch`), đồng thời vẫn cho phép cuộn dọc trang khi vuốt lên/xuống.
*   **REQ-SCROLL-002 (Ẩn thanh cuộn & Không xung đột Snap khi Kéo chuột Desktop):** GIVEN thanh danh sách phim có gắn class `scrollbar-hide` WHEN hiển thị trên trình duyệt WebKit/Firefox hoặc kéo chuột trên Desktop THEN thanh cuộn ngang mặc định SHALL được ẩn sạch sẽ VÀ không bị giật do xung đột `snap-x` trong lúc đang giữ chuột kéo (`isDragging`).
