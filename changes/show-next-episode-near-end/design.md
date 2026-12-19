# Thiết kế

- Trang Watch giữ nút chuyển tập sẵn có trong thanh điều khiển và thêm nút riêng phía trên thanh điều khiển khi đến mốc. Bấm nút dùng luồng đổi tập hiện có. Đếm ngược bắt đầu khi sự kiện `ended` xảy ra.
- Metadata tùy chọn `creditsStart` hoặc `credits_start` trên từng mục `server_data` là số giây trên timeline trình phát của nguồn đang xem. Chấp nhận số hoặc chuỗi số từ 0 đến trước thời điểm kết thúc. Repo hiện chưa có dữ liệu mốc ghi công riêng. Nguồn thiếu mốc tiếp tục chạy bằng ngưỡng 30 giây.
- Chỉ nhận tập kế tiếp của nguồn hiện tại nếu có URL HLS. Kiểm tra riêng phim có `type: 'single'`. Theo dõi sự kiện thời gian, tua và thời lượng của video. Xóa nút khi tải nguồn mới hoặc khi hộp đếm ngược thay thế nút.
- Logic thời điểm và nhãn tập nằm trong `frontend/src/utils/nextEpisode.js`. API và dữ liệu lưu trữ giữ nguyên.
