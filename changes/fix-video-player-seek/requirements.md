# Requirements: Video Player Seeking Shortcut

## REQ-SEEK-001 (Keyboard Seek Control)
- **GIVEN** người dùng đang ở trang xem phim (Watch hoặc Room) và không tập trung con trỏ vào ô nhập liệu (input, textarea, chat)
- **WHEN** người dùng bấm phím `<` hoặc `,` hoặc `ArrowLeft`
- **THEN** hệ thống SHALL tua video lùi lại đúng 10 giây (hoặc mốc 0 giây nếu thời gian hiện tại < 10 giây).

## REQ-SEEK-002 (Keyboard Forward Control)
- **GIVEN** người dùng đang ở trang xem phim (Watch hoặc Room) và không tập trung con trỏ vào ô nhập liệu
- **WHEN** người dùng bấm phím `>` hoặc `.` hoặc `ArrowRight`
- **THEN** hệ thống SHALL tua video tiến tới đúng 10 giây.

## REQ-SEEK-003 (Prevent Default Seek & Prevent Input Interruption)
- **GIVEN** người dùng đang gõ tin nhắn trong ChatBox hoặc ô tìm kiếm/nhập liệu
- **WHEN** người dùng bấm phím `<`, `>`, `,`, `.`, `ArrowLeft`, `ArrowRight`
- **THEN** hệ thống SHALL NOT can thiệp vào hành vi gõ văn bản và KHÔNG thực hiện seek video.

## REQ-SEEK-004 (Room Playback Synchronization)
- **GIVEN** người dùng đang ở trong phòng xem chung (Room)
- **WHEN** người dùng tua video bằng phím tắt bàn phím
- **THEN** hệ thống SHALL phát sóng sự kiện `seek` kèm mốc thời gian mới đến Socket.io server để các thành viên khác trong phòng được đồng bộ mốc thời gian.
