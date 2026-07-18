# Mô hình Dữ liệu Module AI (AI Data Model)

## Models Cơ sở dữ liệu (MongoDB)
*   **Không có (None).** Module AI là dạng phi trạng thái (stateless). Nó không lưu trữ lịch sử chat xuống database.

## Cấu trúc In-Memory (Trên RAM)
*   **Không có (None).** Module này dựa hoàn toàn vào việc Frontend (Client) phải tự lưu lịch sử chat và gửi toàn bộ nội dung đó lên server qua mảng `messages` mỗi lần request.
