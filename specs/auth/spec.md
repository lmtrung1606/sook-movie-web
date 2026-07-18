# Đặc tả Module Auth (Auth Module Specification)

## 1. Mục đích Module
Module Auth quản lý danh tính người dùng, xác thực phiên làm việc (session authentication), và theo dõi trạng thái người dùng (ví dụ: lịch sử xem phim).

## 2. Vai trò và Quyền hạn (Actors and Permissions)
*   **Khách (Guest):** Có thể đăng ký hoặc đăng nhập.
*   **Người dùng đã đăng ký:** Có thể đồng bộ lịch sử xem, đăng xuất, và tải thông tin hồ sơ (profile) của chính mình.

## 3. Tiền điều kiện (Preconditions)
*   Không có.

## 4. Luật Nghiệp vụ (Business Rules)
*   **Luật 1 (Tính duy nhất):** Tên đăng nhập (username) phải là duy nhất trên toàn nền tảng.
*   **Luật 2 (Giới hạn Lịch sử):** Mảng lịch sử xem của mỗi người dùng bị giới hạn tối đa 50 phần tử. Các phần tử cũ nhất sẽ tự động bị cắt tỉa (prune) để ngăn document phình to không kiểm soát.
*   **Luật 3 (Xác thực Không trạng thái):** Xác thực hoàn toàn dựa vào cookie HttpOnly chứa chuỗi JWT không trạng thái (stateless).

## 5. Yêu cầu Hệ thống (Requirements)

### Đăng ký (Registration)
*   **REQ-AUTH-001:** GIVEN một username và password mới WHEN người dùng đăng ký THEN hệ thống SHALL băm (hash) password, tạo user mới, VÀ gán một avatar Dicebear mặc định.
*   **REQ-AUTH-002:** GIVEN một username đã tồn tại WHEN người dùng cố gắng đăng ký lại THEN hệ thống SHALL từ chối request với mã lỗi 400 Bad Request.

### Đăng nhập (Login)
*   **REQ-AUTH-003:** GIVEN thông tin hợp lệ WHEN người dùng đăng nhập với cờ `rememberMe` bằng true THEN hệ thống SHALL set một cookie HttpOnly có thời hạn 30 ngày.
*   **REQ-AUTH-004:** GIVEN thông tin hợp lệ WHEN người dùng đăng nhập với cờ `rememberMe` bằng false THEN hệ thống SHALL set một session cookie (không có `maxAge`).
*   **REQ-AUTH-005:** GIVEN thông tin sai WHEN người dùng đăng nhập THEN hệ thống SHALL từ chối request với mã lỗi 400 Bad Request.

### Đồng bộ Lịch sử (History Sync)
*   **REQ-AUTH-006:** GIVEN một user đã xác thực WHEN họ đồng bộ lịch sử cho một bộ phim chưa từng xem THEN hệ thống SHALL thêm mới nó vào mảng `watchHistory`.
*   **REQ-AUTH-007:** GIVEN một user đã xác thực WHEN họ đồng bộ lịch sử cho một bộ phim đã từng xem THEN hệ thống SHALL cập nhật `episodeIndex`, `time`, và `updatedAt` cho bản ghi cũ đó.
*   **REQ-AUTH-008:** GIVEN một user đã xác thực WHEN mảng `watchHistory` của họ vượt quá 50 phần tử THEN hệ thống SHALL loại bỏ các phần tử cũ nhất để duy trì độ dài tối đa là 50.

### Xoá Lịch sử (History Removal)
*   **REQ-AUTH-009:** GIVEN một user đã xác thực WHEN họ yêu cầu xoá một phim khỏi lịch sử xem THEN hệ thống SHALL gỡ bỏ bản ghi của phim đó khỏi mảng `watchHistory` trong cơ sở dữ liệu.
