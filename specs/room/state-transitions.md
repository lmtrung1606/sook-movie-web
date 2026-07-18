# Chuyển đổi Trạng thái Module Room (Room State Transitions)

Tài liệu này mô tả cách trạng thái của Module Room (`activeRooms` và mảng clients) thay đổi theo thời gian dựa trên tương tác của người dùng.

## 1. Tạo Phòng (Room Creation)
*   **Kích hoạt (Trigger):** Client gửi `join-room` với một `roomId` chưa tồn tại trong `activeRooms`.
*   **Điều kiện (Condition):** 
    *   Chế độ bảo trì phải đang TẮT.
    *   Phim không được nằm trong **Global Blacklist**.
    *   Phim không được nằm trong **Personal Blacklist** của user (nếu đã đăng nhập).
*   **Hành động (Action):** 
    *   Tạo một `RoomObject` mới và nạp vào `activeRooms`.
    *   Client gửi request trở thành `hostId`.
    *   Đẩy client vào mảng `clients`.
*   **Trạng thái kết quả:** Phòng được tạo với 1 client (Host).

## 2. Khách tham gia (Guest Joining)
*   **Kích hoạt (Trigger):** Client gửi `join-room` với một `roomId` đã tồn tại trong `activeRooms`.
*   **Điều kiện (Conditions):**
    *   Chế độ bảo trì phải đang TẮT.
    *   Phim đang chiếu trong phòng không được nằm trong **Global Blacklist**.
    *   Phim đang chiếu trong phòng không được nằm trong **Personal Blacklist** của user tham gia.
    *   Mảng `clients` phải có số lượng < 5.
    *   Nếu `isPrivate` là true, `password` gửi lên phải khớp mật khẩu của phòng.
*   **Hành động (Action):**
    *   Đẩy client vào mảng `clients`.
    *   Socket join vào channel Socket.io của phòng.
    *   Phát sóng event `user-joined` và `notification` cho cả phòng.
*   **Trạng thái kết quả:** Số lượng client trong phòng tăng lên.

## 3. Chuyển giao Session bị trùng (Duplicate User Handover)
*   **Kích hoạt (Trigger):** Một user đã đăng ký (xác định qua `username`) kết nối Socket.io trong khi `username` đó đã tồn tại ở `userSocketMap` với một socket ID khác (ví dụ: mở tab 2).
*   **Hành động (Action):**
    *   Server phát event `room-closed` xuống socket CŨ.
    *   Socket CŨ bị ép ngắt kết nối sau 500ms.
    *   Socket MỚI ghi đè ID vào `userSocketMap`.
    *   Nếu user đó đang là Host, `room.hostId` sẽ được cập nhật thành ID của socket MỚI.
*   **Trạng thái kết quả:** Phiên làm việc được chuyển giao mượt mà sang tab/thiết bị mới.

## 4. Host ngắt kết nối (Host Disconnection)
*   **Kích hoạt (Trigger):** Socket có ID trùng với `room.hostId` bị ngắt kết nối.
*   **Điều kiện (Condition):** Phòng vẫn còn ít nhất 1 client khác.
*   **Hành động (Action):**
    *   Xóa Host khỏi mảng `clients`.
    *   Hệ thống chọn client ở vị trí `clients[0]` làm Host mới.
    *   Cập nhật `room.hostId`, `room.hostName`, và `room.hostAvatar`.
    *   Phát sóng event `host-changed` và `notification` cho cả phòng.
*   **Trạng thái kết quả:** Một Guest được thăng cấp làm Host.

## 5. Hủy Phòng (Room Deletion)
*   **Kích hoạt (Trigger):** Một client ngắt kết nối, và họ là người cuối cùng trong phòng.
*   **Hành động (Action):**
    *   Xóa `RoomObject` khỏi biến nhớ `activeRooms`.
*   **Trạng thái kết quả:** Phòng bị hủy diệt.

## 6. Admin Ép đóng (Admin Force Close)
*   **Kích hoạt (Trigger):** Admin gọi REST API `DELETE /api/admin/rooms/:roomId`.
*   **Hành động (Action):**
    *   Admin Controller gọi hàm `io.forceCloseRoom(roomId)`.
    *   Socket.io phát event `room-closed` tới tất cả client trong phòng.
    *   Tất cả client bị ép thoát channel (`socketsLeave`).
    *   Xóa `RoomObject` khỏi biến nhớ `activeRooms`.
*   **Trạng thái kết quả:** Phòng bị hủy diệt và toàn bộ user bị kích.

## 7. Khách xem một mình (Solo Watch)
*   **Kích hoạt (Trigger):** Client gửi `join-solo-watch` với một `movieSlug`.
*   **Điều kiện (Condition):**
    *   Phim không được nằm trong **Global Blacklist**.
    *   Phim không được nằm trong **Personal Blacklist** của user (nếu đã đăng nhập).
*   **Hành động (Action):**
    *   Thêm/Cập nhật socket ID vào biến nhớ `soloWatchers` kèm theo `movieSlug`.
*   **Trạng thái kết quả:** User được ghi nhận đang xem phim Solo (cho Admin Dashboard).
