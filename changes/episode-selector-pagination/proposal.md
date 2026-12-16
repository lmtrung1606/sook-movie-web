# Proposal: Phân cụm & Tìm nhanh Danh sách Tập phim (`episode-selector-pagination`)

## Bối cảnh
Hiện tại [Watch.jsx](../../frontend/src/pages/Watch.jsx) và [Room.jsx](../../frontend/src/pages/Room.jsx) đang render toàn bộ mảng `episodes` ra DOM cùng lúc. Với các bộ phim dài tập (100 – 1.000+ tập như anime hoặc phim bộ dài kỳ), trang Watch bị kéo dài quá mức còn giao diện Mobile trong Room dùng hàng cuộn ngang khiến việc tìm tập rất khó khăn.

## Đề xuất
Tạo module logic thuần `episodeSelectorCore.js` và component dùng chung `EpisodeSelector.jsx` áp dụng các best practice:
1. Phân cụm theo dải 50 tập (`1–50`, `51–100`, ...) khi phim có trên 50 tập, tự động active đúng cụm chứa tập đang phát.
2. Ô tìm nhanh tập (`text-base md:text-sm` chống auto-zoom iOS) lọc tức thì trên toàn bộ tập khi danh sách có trên 24 tập.
3. Nút đảo chiều sắp xếp `Cũ nhất` ↔ `Mới nhất` giúp nhảy ngay tới tập mới phát hành.
4. Dùng chung cho cả trang Xem lẻ (`/watch/:slug`) và Phòng xem chung (`/room/:roomId`, thay thế hàng vuốt ngang dài trên Mobile bằng lưới responsive gọn gàng).
