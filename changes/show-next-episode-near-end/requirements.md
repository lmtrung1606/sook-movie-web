# Yêu cầu nghiệp vụ

- **REQ-NEXT-001** — GIVEN còn tập sau phát được và có mốc ghi công hợp lệ WHEN thời gian phát đến mốc THEN hiện nút **Tập tiếp theo** để chuyển tập theo yêu cầu của người xem. Tua lùi qua mốc sẽ ẩn nút.
- **REQ-NEXT-002** — GIVEN còn tập sau phát được và thiếu mốc hợp lệ WHEN video có thời lượng hữu hạn và còn tối đa 30 giây THEN hiện cùng nút. Tính lại khi tua, thời lượng thay đổi, đổi tập hoặc đổi nguồn.
- **REQ-NEXT-003** — GIVEN phim lẻ hoặc không còn tập sau phát được WHEN đến cuối video THEN phát hết bình thường và bỏ qua nút gần cuối lẫn màn hình đếm ngược.
- **REQ-NEXT-004** — GIVEN video phát hết và còn tập sau WHEN màn hình đếm ngược hiện THEN hiển thị nhãn có đúng một chữ “Tập” với tên như “02” hoặc “Tập 02”. Giữ đếm ngược 5 giây, **Phát ngay** và **Hủy**.
