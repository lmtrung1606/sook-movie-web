# Module Specifications (Đặc tả Module)

Thư mục này chứa toàn bộ tài liệu theo chuẩn Spec-Driven Development (SDD) phân tách cho từng module.

## Xác định Module & Đánh giá Mức độ Ưu tiên (Priority Ranking)

1.  **Room Module (Xem chung Real-time)** - **Độ ưu tiên 1**
    *   *Lý do:* Đây là tính năng cốt lõi (core value) của ứng dụng. Module này xử lý đồng bộ hóa thời gian thực các trạng thái (play, pause, seek), chat, và quản lý user trong phòng. Bởi vì nó phụ thuộc hoàn toàn vào trạng thái lưu trên RAM (`socketHandler.ts`), nó chứa nhiều rủi ro nhất về bug, khó mở rộng (scaling), và các hành vi ngoài ý muốn. Cần phải có tài liệu chuẩn trước để ổn định tính năng cốt lõi này.
2.  **Admin Module (Nội dung & Kiểm duyệt)** - **Độ ưu tiên 2**
    *   *Lý do:* Module Admin kiểm soát "sự an toàn" của toàn nền tảng, bao gồm Blacklist (toàn cục/cá nhân) và ép đóng phòng. Logic của blacklist hiện đang bị rò rỉ sang REST endpoint của Room Module, tạo ra sự chồng chéo kiến trúc.
3.  **Auth & User Module** - **Độ ưu tiên 3**
    *   *Lý do:* Cần thiết cho việc quản lý phiên đăng nhập, lịch sử xem, và phim yêu thích. Xác thực JWT khá chuẩn mực và đơn giản, nhưng cần tài liệu để đảm bảo nền tảng vững chắc trước khi thêm các tính năng phức tạp hơn.
4.  **AI Module** - **Độ ưu tiên 4**
    *   *Lý do:* Đây chỉ là tính năng bổ trợ (chatbot). Có thì tốt, không ảnh hưởng đến luồng sử dụng chính của ứng dụng.

## Khuyến nghị Viết Đặc tả (Specification) Đầu tiên

**Module Khuyến nghị:** `Room Module`

Room Module phức tạp nhất và quan trọng nhất. Nó là sự pha trộn giữa REST API (dùng lấy danh sách phòng) với Socket.io events (dùng đồng bộ trạng thái, chat). Trạng thái của nó được giữ 100% in-memory, làm cho nó trở thành mảnh ghép mong manh nhất của toàn hệ thống.

### Các File cần kiểm tra đối với Room Module
*   `backend/socket/socketHandler.ts` (Core logic cho realtime)
*   `backend/controllers/roomController.ts` (REST logic để lấy danh sách phòng và cache)
*   `backend/routes/roomRoutes.ts` (Routing)
*   `frontend/src/pages/Room.jsx` (Giao diện phòng trên Client & biding socket)
*   `frontend/src/pages/Lobby.jsx` (Giao diện danh sách phòng công khai trên Client)

## Cấu trúc Đặc tả Đề xuất (Proposed Specification Structure)

Các đặc tả trong tương lai sẽ đi theo cấu trúc thư mục này:

```text
specs/<module-name>/
├── spec.md
├── data-model.md
├── api-contracts.md
├── state-transitions.md
└── open-questions.md
```

### Nội dung của tài liệu Đặc tả

*   **spec.md:** Mục đích module, vai trò người dùng (actors), tiền điều kiện (preconditions), luật nghiệp vụ (business rules), và các yêu cầu kỹ thuật gắn ID (vd: `REQ-ROOM-001`).
    *   *Định dạng Requirement:* `GIVEN ... AND ... WHEN ... THEN ... AND SHALL ...`
*   **data-model.md:** Định nghĩa Schema, kiến trúc database, và cấu trúc dữ liệu lưu trên RAM (như `activeRooms`).
*   **api-contracts.md:** Chữ ký của REST endpoint và schema của Socket.io events.
*   **state-transitions.md:** Chuyển đổi trạng thái hợp lệ (vd: Đổi quyền Guest -> Host, Phòng hết người -> Hủy Phòng).
*   **open-questions.md:** Sự nhập nhằng (Ambiguities), các lỗ hổng bảo mật, và các quyết định thiết kế còn đang bị bỏ ngỏ.
