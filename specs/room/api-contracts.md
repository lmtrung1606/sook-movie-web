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
        "maxClients": 5,
        "createdAt": "2023-10-27T10:00:00.000Z",
        "isPrivate": false
      }
    ]
    ```

## Socket.io Events (Từ Client gửi lên Server)

*   **`join-lobby`**: Đăng ký nhận thông báo cập nhật danh sách phòng công khai tại Sảnh chờ.
*   **`leave-lobby`**: Hủy đăng ký nhận thông báo Sảnh chờ khi rời trang `/lobby`.
*   **`join-room`** (Payload, Callback): Request tạo hoặc tham gia phòng *(Bắt buộc handshake có cookie `token` JWT hợp lệ HOẶC vé ngắn hạn `socket.handshake.auth.ticket` từ `GET /api/auth/socket-ticket`; server gắn cứng `username` từ JWT để chống mạo danh)*.
    *   *Payload:* `{ roomId, password, displayName, avatarUrl, movieName, movieSlug, moviePoster, movieCategories, movieCountry, isPrivate, roomPassword }`
    *   *Callback:* `{ success: boolean, isHost?: boolean, message: string, currentEpIndex?: number, currentServerIndex?: number, currentTime?: number, isPlaying?: boolean, movie?: { slug: string, name: string, poster: string, categories: string[], country: string[] }, chatHistory?: Array<object>, needPassword?: boolean }`
*   **`sync-playback-state`** (Payload): Host gửi mốc thời gian và trạng thái phát chính xác từ thẻ `<video>` cho thành viên vừa vào phòng.
    *   *Payload:* `{ targetSocketId: string, currentTime: number, isPlaying: boolean }`
*   **`join-solo-watch`** (Payload): Báo cáo đang xem một mình.
    *   *Payload:* `movieSlug` (String)
*   **`leave-solo-watch`**: Thông báo tạm nhả trạng thái xem một mình (khi hết phim cuối hoặc treo tab ẩn đang pause quá 15 phút).
*   **`play`** (Payload): Kích hoạt phát video.
    *   *Payload:* `currentTime` (Number)
*   **`pause`**: Kích hoạt tạm dừng video.
*   **`seek`** (Payload): Tua video.
    *   *Payload:* `currentTime` (Number)
*   **`change-episode`** (Payload): Chuyển tập.
    *   *Payload:* `epIndex` (Number)
*   **`change-server`** (Payload): Đổi server nguồn âm thanh (`Vietsub` / `Thuyết Minh` / `Lồng Tiếng`).
    *   *Payload:* `{ serverIndex: number, epIndex: number, currentTime: number }` (giữ nguyên tập và mốc thời gian đang phát; vẫn tương thích ngược nếu gửi `serverIndex` kiểu `Number`).
*   **`buffering`**: Thông báo mình đang bị xoay (load) video.
*   **`buffering-complete`**: Thông báo đã load video xong.
*   **`chat-message`** (Payload): Gửi tin nhắn chat.
    *   *Payload:* `{ displayName, username, avatarUrl, text, gifUrl }`
*   **`reaction`** (Payload tùy chọn): Gửi biểu tượng cảm xúc Vector vào phòng xem chung.
    *   *Payload:* `undefined | string | { kind?: 'heart' | 'crystal' | 'star' | 'firework' | 'envelope' | 'blossom' | 'double-heart' | 'rose' | 'gold-star' | 'moon-lantern' | 'pumpkin' | 'bat' }` (mặc định chuẩn hóa về `'heart'` nếu bỏ trống hoặc nằm ngoài whitelist).

## Socket.io Events (Từ Server gửi xuống Client)

*   **`lobby-updated`**: Tín hiệu thông báo danh sách phòng công khai vừa thay đổi (được throttle tối đa 1 lần / 500ms) để client ở kênh `lobby` tải lại dữ liệu mới.
*   **`maintenance-mode`**: Thông báo server đang bảo trì.
    *   *Payload:* `{ enabled: boolean, message: string }`
*   **`seasonal-theme-updated`**: Phát sóng toàn cục khi Admin đổi chủ đề lễ hội.
    *   *Payload:* `{ mode: string, effectiveTheme: string, updatedBy: string, updatedAt: string | null }`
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
*   **`change-server`**: Lệnh đổi server nguồn âm thanh.
    *   *Payload:* `{ serverIndex: number, epIndex: number, currentTime: number } | number`
*   **`partner-buffering`**: Một người khác đang bị load video.
*   **`partner-buffering-complete`**: Người đó đã load xong.
*   **`sync-playback-state`**: Lệnh chốt mốc thời gian & trạng thái phát chuẩn xác gửi tới thành viên vừa tham gia.
    *   *Payload:* `{ targetSocketId: string, currentTime: number, isPlaying: boolean }`
*   **`chat-message`**: Có tin nhắn chat mới.
    *   *Payload:* `{ id: string, senderUsername: string, senderId: string, avatarUrl: string, text: string, gifUrl: string | null, timestamp: Date }`
*   **`reaction`**: Có người vừa thả cảm xúc Vector trong phòng.
    *   *Payload:* `{ kind: 'heart' | 'crystal' | 'star' | 'firework' | 'envelope' | 'blossom' | 'double-heart' | 'rose' | 'gold-star' | 'moon-lantern' | 'pumpkin' | 'bat' }`
