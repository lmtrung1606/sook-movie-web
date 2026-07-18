# Module Room: Câu hỏi Mở (Open Questions)

Đây là các rủi ro, sự nhập nhằng và các quyết định thiết kế chưa chốt của Module Room. Cần phải làm rõ với các bên liên quan trước khi tiến hành refactor hoặc làm tính năng mới.

## 1. Bảo mật: Quyền điều khiển của Host (Host Playback Controls)
**Vấn đề:** README có nói Host có thể bật chế độ "Chỉ Host mới được điều khiển". Tuy nhiên, code hiện tại ở `socketHandler.ts` lại đang NHẮM MẮT forward các event `play`, `pause`, và `seek` từ BẤT KỲ client nào trong phòng gửi lên.
**Quyết định:** Đã được user quyết định **HỦY BỎ** việc triển khai tính năng "Chỉ Host". Ở phiên bản hiện tại, hệ thống cố tình cho phép bất kỳ ai trong phòng cũng có thể điều khiển video, không yêu cầu xác thực Host. Tính năng này được cất đi để triển khai sau nếu cần.

## 2. Khả năng mở rộng trên RAM (In-Memory Scalability)
**Vấn đề:** Mọi trạng thái phòng đều nằm trên RAM của Node.js (`activeRooms`). Nếu backend mở rộng ra nhiều tiến trình (multi-process) hoặc bị crash, toàn bộ phòng sẽ sập.
**Câu hỏi:** Hệ thống có nên chuyển sang dùng Redis-backed Socket.io adapter và lưu trạng thái phòng trên Redis không?


## 4. Kết nối Đồng thời (Concurrent Sessions)
**Vấn đề:** `userSocketMap` khóa chặt một `username` vào một ID socket. Nếu user đăng nhập từ 2 tab, tab đầu tiên sẽ bị ép thoát.
**Câu hỏi:** Chính sách 1-thiết-bị-mỗi-tài-khoản này có phải là cố ý không? Hay nên nới lỏng cho phép user dùng nhiều tab (ví dụ: một tab lướt sảnh Lobby, tab kia xem phim)?

## 5. Sức chứa Tối đa (Maximum Capacity)
**Vấn đề:** Số người trong phòng hiện bị hardcode ngay trong file `socketHandler.ts`.
**Quyết định:** User đã quyết định nâng sức chứa tối đa lên **5 người**. Hiện tại con số 5 đang được hardcode ở logic `socketHandler.ts`. Sẽ cấu hình linh hoạt hơn trong tương lai nếu cần thiết.
