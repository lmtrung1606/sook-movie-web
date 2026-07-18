# Hợp đồng API Module Room (Room API Contracts)

Tài liệu này mô tả các REST API và Socket.io events của Module Room.

## REST API

### `GET /api/rooms`
Lấy danh sách các phòng công khai đang hoạt động, đã được lọc qua Blacklist toàn cục và Blacklist cá nhân (nếu có).

*   **Query Parameters:**
    *   `search` (optional, String): Nếu truyền lên, sẽ tìm kiếm chính xác theo `roomId` (kết quả trả về ngay cả khi đó là phòng Private).
*   **Headers:**
    *   `x-user-id` (optional, String): ObjectId (MongoDB) của người dùng. Dùng để lấy blacklist cá nhân.
*   **Response (200 OK):**
    ```json
    [
      {
        "roomId": "string",
        "hostName": "string",
        "hostAvatar": "string",
        "movieName": "string",
        "movieSlug": "string",
        "moviePoster": "string",
        "movieCategories": ["string"],
        "movieCountry": ["string"],
        "clientCount": 1,
        "maxClients": 3,
        "createdAt": "2023-10-27T10:00:00.000Z",
        "isPrivate": false
      }
    ]
    ```

## Socket.io Events (Từ Client gửi lên Server)

*   **`join-room`** (Payload, Callback): Request tạo hoặc tham gia phòng.
    *   *Payload:* `{ roomId, password, username, displayName, avatarUrl, movieName, movieSlug, moviePoster, movieCategories, movieCountry, isPrivate, roomPassword }`
    *   *Callback:* `{ success: boolean, isHost?: boolean, message: string, currentEpIndex?: number, currentServerIndex?: number, needPassword?: boolean }`
*   **`join-solo-watch`** (Payload): Báo cáo đang xem một mình.
    *   *Payload:* `movieSlug` (String)
*   **`play`** (Payload): Kích hoạt phát video.
    *   *Payload:* `currentTime` (Number)
*   **`pause`**: Kích hoạt tạm dừng video.
*   **`seek`** (Payload): Tua video.
    *   *Payload:* `currentTime` (Number)
*   **`change-episode`** (Payload): Chuyển tập.
    *   *Payload:* `epIndex` (Number)
*   **`change-server`** (Payload): Đổi server nguồn (tự động reset tập về 0).
    *   *Payload:* `serverIndex` (Number)
*   **`buffering`**: Thông báo mình đang bị xoay (load) video.
*   **`buffering-complete`**: Thông báo đã load video xong.
*   **`chat-message`** (Payload): Gửi tin nhắn chat.
    *   *Payload:* `{ displayName, username, avatarUrl, text, gifUrl }`
*   **`reaction`**: Thả tim vào phòng.

## Socket.io Events (Từ Server gửi xuống Client)

*   **`maintenance-mode`**: Thông báo server đang bảo trì.
    *   *Payload:* `{ enabled: boolean, message: string }`
*   **`room-closed`**: Thông báo bị kick khỏi phòng (do admin ép đóng hoặc do trùng tab).
    *   *Payload:* `{ message: string }`
*   **`notification`**: Thông báo hệ thống cho toast/alert UI.
    *   *Payload:* `{ type: 'join' | 'leave' | 'host' | 'buffering', message: string, avatarUrl?: string }`
*   **`user-joined`**: Thông báo có socket mới vào.
    *   *Payload:* `socketId` (String)
*   **`user-left`**: Thông báo có socket vừa thoát.
    *   *Payload:* `socketId` (String)
*   **`host-changed`**: Báo Host mới là ai.
    *   *Payload:* `{ newHostId: string, hostName: string }`
*   **`play`**: Lệnh play video.
    *   *Payload:* `currentTime` (Number)
*   **`pause`**: Lệnh pause video.
*   **`seek`**: Lệnh tua video.
    *   *Payload:* `currentTime` (Number)
*   **`change-episode`**: Lệnh đổi tập.
    *   *Payload:* `epIndex` (Number)
*   **`change-server`**: Lệnh đổi server.
    *   *Payload:* `serverIndex` (Number)
*   **`partner-buffering`**: Một người khác đang bị load video.
*   **`partner-buffering-complete`**: Người đó đã load xong.
*   **`chat-message`**: Có tin nhắn chat mới.
    *   *Payload:* `{ senderId: string, avatarUrl: string, text: string, gifUrl: string, timestamp: Date }`
*   **`reaction`**: Có người vừa thả tim.
