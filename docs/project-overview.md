# Tổng quan Dự án: Sook Movie Web

## Mục đích Dự án
Sook là một nền tảng xem chung thời gian thực (giao diện kiểu Netflix) cho phép người dùng xem phim đồng bộ cùng bạn bè, gia đình hoặc người yêu. Nền tảng giải quyết bài toán xem chung từ xa bằng cách đồng bộ hóa các sự kiện phát (play), tạm dừng (pause) và tua (seek).

## Người dùng và Vai trò Chính
*   **Khách / Người dùng chưa đăng ký:** Có thể duyệt tìm phim, xem danh sách phòng công khai và tham gia phòng công khai với tư cách người xem.
*   **Người dùng đã đăng ký:** Có thể tạo phòng (trở thành Chủ phòng), tham gia phòng, chat, quản lý lịch sử xem cá nhân và duy trì danh sách phim yêu thích.
*   **Chủ phòng (Host):** Người tạo ra phòng. Kiểm soát trạng thái phát video (có thể thiết lập chế độ "Chỉ Host") và cài đặt phòng (công khai/riêng tư).
*   **Quản trị viên (Admin):** Quản lý nền tảng. Có thể xem thống kê, quản lý người dùng, ép đóng phòng, bật/tắt chế độ bảo trì, và quản lý danh sách chặn (blacklist) toàn cục hoặc cá nhân.

## Các Tính năng Chính
*   **Xem chung Thời gian thực:** Đồng bộ hóa phát video qua Socket.io.
*   **Quản lý Phòng:** Phòng công khai, phòng riêng tư (có mật khẩu), và xem cá nhân (solo watch).
*   **Tương tác Xã hội:** Chat trực tiếp tích hợp Giphy, thả tim tương tác theo thời gian thực.
*   **Thư viện Nội dung:** Tích hợp API OPhim và OMDB/IMDB để lấy dữ liệu phim, hỗ trợ tìm kiếm gợi ý tự động.
*   **Lịch sử xem & Yêu thích:** Theo dõi tập phim đã xem và mốc thời gian dừng cho người dùng đã đăng ký.
*   **Bảng Điều khiển Admin:** Quản lý tập trung người dùng, phòng, và lọc nội dung.

## Các Luồng Nghiệp vụ Chính (Workflows)
*   **Luồng Xem chung:** Người dùng đăng nhập -> Tạo phòng -> Chia sẻ ID phòng/mật khẩu -> Người khác tham gia -> Host bấm play video -> Toàn bộ client đồng bộ hóa.
*   **Luồng Xem cá nhân (Solo Watch):** Người dùng chọn phim -> Bấm Xem một mình -> Trạng thái được theo dõi riêng biệt với hệ thống phòng -> Cập nhật lịch sử xem.
*   **Luồng Kiểm duyệt (Admin):** Admin đăng nhập -> Xem các phòng đang hoạt động -> Xác định phòng vi phạm -> Bấm "Force Close" -> Socket.io phát sự kiện đóng phòng và kích người dùng.

## Trạng thái Dự án Hiện tại
Dự án cũ (Brownfield) đang được phát triển. Các tính năng cơ bản (xác thực, đồng bộ realtime, dashboard admin) đã được triển khai nhưng hiện thiếu đặc tả chính thức (specifications), thiếu test đồng bộ, và tài liệu kiến trúc chưa đầy đủ.

## Các Ràng buộc Quan trọng
*   Chưa được refactor code hiện tại.
*   Không được thay đổi logic nghiệp vụ (business logic).
*   Không được cài đặt thư viện (dependencies) mới.
*   Không được xóa hoặc đổi tên file hiện có.
*   Không được mặc định rằng code hiện tại là đúng.
*   Không được tự bịa ra các yêu cầu nghiệp vụ.
