# Hợp đồng API Module AI (AI API Contracts)

## Endpoints Công khai (Public Endpoints)

### `POST /api/ai/chat`
Bắc cầu (Proxy) tin nhắn qua API của OpenAI, tự động chèn thêm câu lệnh hướng dẫn hệ thống (System Prompt) vào đầu.
*   **Request:**
    ```json
    {
      "messages": [
        { "role": "user", "content": "Phim Inception nói về gì?" }
      ]
    }
    ```
*   **Response (200):**
    ```json
    {
      "response": {
        "role": "assistant",
        "content": "Inception là một bộ phim khoa học viễn tưởng..."
      }
    }
    ```
*   **Response (400):** `{ "error": "Messages array is required" }` (Lỗi nếu payload không hợp lệ).
*   **Response (500):** `{ "error": "Tính năng AI đang bảo trì do chưa cấu hình API Key trên server." }` (Lỗi nếu quên chưa set `OPENAI_API_KEY` trong `.env`).
