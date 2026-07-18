# Bộ quy tắc Phát triển AI (AI Development Rules)

## Mức độ ưu tiên của Source-of-truth (Nguồn sự thật)
Khi thông tin bị xung đột, hãy sử dụng mức ưu tiên sau:

1. Tài liệu đặc tả (Specification) đã được duyệt.
2. Quyết định kiến trúc đã được duyệt.
3. Đề xuất thay đổi (Change Proposal) & Thiết kế kỹ thuật đã được duyệt.
4. Auto Test (Kiểm thử tự động).
5. Code đã implement hiện hành.
6. Comments và các tài liệu cũ.

Lưu ý: Code đang chạy hiện tại chỉ là *hành vi quan sát được*, không được tự động mặc định đó là *hành vi đúng dự định*.

## Quy trình làm việc Bắt buộc (Required workflow)
Trước khi sửa bất kỳ dòng code nào, AI bắt buộc phải:

1. Đọc file `AGENTS.md`.
2. Đọc tài liệu dự án liên quan.
3. Đọc đặc tả module (module specification) tương ứng.
4. Đọc đề xuất thay đổi (change proposal) đang có hiệu lực.
5. Đọc các yêu cầu, thiết kế và danh sách task.
6. Kiểm tra phần code hiện tại và test bị ảnh hưởng.
7. Báo cáo lại các điểm xung đột hoặc yêu cầu không rõ ràng.
8. Xin phép / Nhờ người dùng duyệt (approve) rồi mới được sửa code.

## Hạn chế khi Code (Implementation restrictions)
* Chỉ code những yêu cầu đã được duyệt.
* Tuyệt đối không thêm các hành vi/tính năng không được yêu cầu.
* Không sửa các module không liên quan.
* Không được âm thầm thay đổi cấu trúc Public API.
* Không thêm thư viện (dependencies) mới mà không có tài liệu giải thích lý do.
* Bảo toàn tính tương thích ngược (backward compatibility) trừ phi có lệnh xóa rõ ràng.
* Thêm mới hoặc cập nhật file test cho từng yêu cầu.
* Phải reference (gắn ID) của Requirement vào trong test nếu có thể.

## Tiêu chí Hoàn thành (Completion criteria)
Một task chỉ được coi là xong khi:

* Yêu cầu đã duyệt đã được code xong.
* Các bài test liên quan đã tồn tại.
* Các bài test liên quan pass 100%.
* Các bài test hồi quy (regression) cũ vẫn pass 100%.
* Tài liệu phải được cập nhật.
* Không phát sinh bất kỳ hành vi ẩn (undocumented) nào mới.
* Đã đối soát chéo giữa Đặc tả và Code (Spec-to-code verification).
