# Module Auth: Câu hỏi Mở (Open Questions)


## 2. Thu hồi Token (Token Revocation)
**Vấn đề:** Hệ thống sử dụng JWT chuẩn, tức là dạng không trạng thái (stateless). Nếu user bấm đăng xuất (`POST /api/auth/logout`), hệ thống chỉ đơn giản là xóa cookie ở phía trình duyệt (client). Bản thân token JWT vẫn còn hiệu lực cho đến khi hết hạn (có thể lên tới 30 ngày).
**Câu hỏi:** Liệu chúng ta có cần một cơ chế blacklist trên server để lưu lại các token đã đăng xuất nhằm chống lại các cuộc tấn công phát lại (replay attacks) trong trường hợp token bị lộ hay không?
