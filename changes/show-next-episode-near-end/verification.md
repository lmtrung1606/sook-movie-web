# Kiểm chứng SDD

| Yêu cầu | Mã triển khai | Kiểm chứng | Kết quả |
| --- | --- | --- | --- |
| REQ-NEXT-001 | `nextEpisode.js` chọn mốc ghi công hợp lệ. `Watch.jsx` cập nhật nút theo thời gian phát và thao tác tua. | Kiểm thử mốc ghi công đến sớm hoặc muộn hơn ngưỡng 30 giây, thời điểm ngay trước và đúng mốc, cùng dữ liệu dạng số và chuỗi số. | Pass tự động. Mốc ghi công được kiểm tra với dữ liệu giả lập. |
| REQ-NEXT-002 | `nextEpisode.js` tính thời gian còn lại. `Watch.jsx` tự cập nhật và xóa nút khi đổi tập hoặc nguồn. | Kiểm thử biên 30 giây và metadata không hợp lệ. Trên localhost mở Tân Liêu Trai tập 01, tua đến lúc còn 45 giây, rồi 20 giây, rồi lùi về 45 giây. Nút lần lượt ẩn, hiện, ẩn. Bấm nút gần cuối để mở tập 02 và xác nhận nút biến mất. | Pass tự động và trên trình duyệt. |
| REQ-NEXT-003 | `getNextPlayableEpisode` yêu cầu có tập kế tiếp với URL HLS và loại phim lẻ. `Watch.jsx` dùng chung điều kiện cho nút và đếm ngược. | Kiểm thử phim lẻ, tập cuối và tập sau thiếu URL. Trên localhost mở Tân Liêu Trai tập 10 và phim lẻ Truy Tìm Sự Sống. Tua vào 30 giây cuối và để video kết thúc. Cả hai có `video.ended === true`, không hiện nút gần cuối hoặc màn hình chuyển tập. | Pass tự động và trên trình duyệt. |
| REQ-NEXT-004 | `formatEpisodeLabel` chuẩn hóa tên tập. `Watch.jsx` mở đếm ngược từ 5 giây ở sự kiện `ended`. | Kiểm thử “02”, “Tập 02”, chữ hoa và nhãn trống. Để Tân Liêu Trai tập 01 phát hết trên localhost. Giao diện hiện “Tập 02 sẽ bắt đầu sau 5 giây” cùng **Phát ngay** và **Hủy**, sau đó tự chuyển sang tập 02. | Pass tự động và trên trình duyệt. |

## Kiểm thử hồi quy

- `npm --prefix frontend test` đạt 43/43.
- `npm --prefix frontend run build` thành công. Vite báo cảnh báo kích thước chunk và cảnh báo từ phụ thuộc Dash.js.
- `npm --prefix frontend run lint` hoàn tất với các cảnh báo sẵn có.
- `git diff --check` pass.

Kiểm tra trình duyệt chạy trên bản local với nguồn phát thực tế. Repo hiện chưa có bộ dữ liệu cung cấp mốc ghi công để xác nhận nhánh đó trên video thực. Bản thay đổi chưa triển khai lên Vercel.
