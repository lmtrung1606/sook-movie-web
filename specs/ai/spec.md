# Đặc tả Module AI (AI Module Specification)

## 1. Mục đích Module
Module AI cung cấp một giao diện kết nối (interface) với các mô hình GPT của OpenAI. Vai trò của nó là trở thành một Trợ lý ảo chuyên gia về phim, giúp đưa ra gợi ý và trả lời các thắc mắc liên quan đến điện ảnh.

## 2. Vai trò và Quyền hạn (Actors and Permissions)
*   **Mọi người dùng (Public):** Đều có thể trò chuyện với trợ lý AI. (Lưu ý: Hiện tại không có auth middleware nào gắn trên route `/api/ai/chat`, đồng nghĩa với việc ai cũng gọi được).

## 3. Tiền điều kiện (Preconditions)
*   Biến môi trường `OPENAI_API_KEY` phải được cấu hình trên server backend.

## 4. Luật Nghiệp vụ (Business Rules)
*   **Luật 1 (System Prompt):** Hệ thống bắt buộc phải tự động chèn thêm một Lệnh Hệ thống (system prompt) ẩn vào đầu hội thoại để set ngữ cảnh cho AI ("Bạn là một chuyên gia về phim ảnh...").
*   **Luật 2 (Xuống cấp Mềm - Graceful Degradation):** Nếu server không cấu hình API Key, endpoint bắt buộc phải báo lỗi nhẹ nhàng (graceful) chứ không được làm crash cả server Node.js.

## 5. Yêu cầu Hệ thống (Requirements)
*   **REQ-AI-001:** GIVEN một mảng tin nhắn chat gửi từ UI WHEN user bắn vào endpoint chat THEN hệ thống SHALL đính kèm System Prompt của chuyên gia phim VÀ chuyển tiếp payload đó lên OpenAI.
*   **REQ-AI-002:** GIVEN OpenAI phản hồi thành công WHEN hệ thống nhận được câu trả lời THEN hệ thống SHALL trả câu trả lời đó về cho người dùng.
*   **REQ-AI-003:** GIVEN server không có API Key WHEN user cố gắng chat THEN hệ thống SHALL trả về lỗi 500 báo rằng tính năng đang bảo trì.
*   **REQ-AI-004:** GIVEN payload thiếu hoặc sai mảng `messages` WHEN gửi request lên THEN hệ thống SHALL trả về lỗi 400 Bad Request.

## 6. Câu hỏi Mở (Open Questions)
*   **Bảo mật & Chi phí (Security & Cost):** Route `/api/ai/chat` hiện đang hoàn toàn public và không có giới hạn tốc độ (rate limit) riêng biệt. Bất kỳ ai cũng có thể viết bot spam vào endpoint này, khiến túi tiền tài khoản OpenAI của bạn cạn kiệt. Route này có nên được bảo vệ bởi `authMiddleware`, hoặc chí ít là được gắn một bộ Rate Limiter gắt gao hơn không?
