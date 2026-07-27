# Change Proposal: Fix Video Player Seeking Shortcut

## Problem Statement
Khi người dùng xem phim và ấn phím `<` hoặc `>` (hoặc phím mũi tên Trái/Phải, phím `,`/`.`), trình duyệt/player mặc định thực hiện seek theo tỉ lệ % thời lượng video (dẫn đến việc tua nhảy 1 phút 10 giây / 70 giây mỗi lần bấm). Người dùng muốn mỗi lần bấm phím tua chỉ seek đúng **10 giây**.

## Objective
Thêm bộ xử lý sự kiện bàn phím (`keydown`) trong `VideoPlayer.jsx` để điều chỉnh tua lùi 10s khi bấm `<` / `,` / `ArrowLeft` và tua tới 10s khi bấm `>` / `.` / `ArrowRight`, đồng thời ngăn chặn hành vi mặc định của trình duyệt và phát sóng sự kiện `seek` qua Socket.io để giữ đồng bộ trong phòng xem chung.

## Scope
- Update `VideoPlayer.jsx`: Thêm event listener lắng nghe bàn phím.
- Bỏ qua khi người dùng đang gõ phím trong khung chat hoặc input text.
- Đồng bộ mốc thời gian mới qua Socket `seek`.
