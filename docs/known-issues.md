# Các Vấn đề Đã Biết (Known Issues)

## Các Triển khai Xung đột (Conflicting Implementations)
*   **Headers Xác thực:** Hệ thống đọc định danh người dùng không nhất quán. Các route tiêu chuẩn dùng token `Authorization` thông qua `authMiddleware`, nhưng `roomController.ts` lại tự check thủ công `req.headers['x-user-id']`.
*   **Các Tầng Kiến trúc (Architectural Layers):** Logic nghiệp vụ bị ghép dính trực tiếp vào trong Express controllers thay vì được trừu tượng hóa ra các lớp Service riêng biệt.

## Thiếu Unit Test (Missing Tests)
*   **Frontend:** Hoàn toàn không có framework test nào được cấu hình cho ứng dụng React frontend.
*   **Backend:** Mặc dù Jest đã được cấu hình, nhưng mức độ coverage (tỉ lệ code được test) và chất lượng test thực tế vẫn là một dấu hỏi và cần được kiểm chứng.


## Các Khu vực Tiềm ẩn Rủi ro (Potentially Risky Areas)
*   **Lưu Trạng thái trên RAM:** `activeRooms`, `soloWatchers`, và `userSocketMap` được lưu thẳng trên RAM của Node.js process (`socketHandler.ts`). Nếu server sập hoặc deploy lại code, toàn bộ người dùng sẽ bị ngắt kết nối và tất cả các phòng sẽ bị hủy diệt ngay lập tức.
*   **Mở rộng Chiều ngang (Horizontal Scalability):** Do lưu trạng thái trên RAM và không có Redis adapter cho Socket.io, backend hiện tại không thể chạy song song nhiều instance.
*   **In-Memory Caching:** Global Blacklist đã được hợp nhất về một nguồn cache duy nhất tại `services/blacklistService.ts` trong một tiến trình. Tuy nhiên ở môi trường chạy đa tiến trình (multi-process), biến RAM này vẫn sẽ độc lập giữa các instance.

## Lỗi Tài liệu (Documentation Mismatches)
*   File README có đề cập đến các tính năng, nhưng lại thiếu tài liệu chi tiết về cách cấu hình, cách chạy hệ thống test backend, và hoàn toàn không làm rõ được kiến trúc bên trong.

## Lưu ý Phát triển (Development Caveats)
*   **Mongoose DocumentArray & TypeScript:** Việc ghi đè trực tiếp các mảng chứa subdocument (ví dụ: `user.watchHistory = user.watchHistory.filter(...)`) sẽ làm crash server do TypeScript bắt lỗi thiếu các method đặc thù của `DocumentArray`. Mọi thao tác xóa phần tử mảng phải sử dụng query trực tiếp vào Database (ví dụ: dùng `findByIdAndUpdate` kết hợp với toán tử `$pull`).
*   **Mongoose 8 Deprecation:** Option `{ new: true }` trong các hàm `findOneAndUpdate`, `findByIdAndUpdate`,... đã bị deprecated (đánh dấu loại bỏ). Cần sử dụng `{ returnDocument: 'after' }` để thay thế, tránh log sinh ra Warning trên Server.
