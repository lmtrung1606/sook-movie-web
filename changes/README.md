# Biểu mẫu Quy trình Thay đổi (Change Workflow Template)

Mọi tính năng, sửa lỗi (bug fix), hoặc thay đổi mã nguồn trong repository này **BẮT BUỘC** phải tuân theo luồng làm việc của Spec-Driven Development (SDD). Không được sửa bất kỳ dòng code nào nếu chưa có Đề xuất thay đổi (Change Proposal) được duyệt.

## Cấu trúc Thư mục (Directory Structure)

Với mỗi một tác vụ thay đổi, hãy tạo một thư mục con mới bên trong `changes/` với tên gọi mô tả rõ ràng (vd: `changes/add-redis-adapter/`).

Thư mục này phải chứa đủ các file sau:

```text
changes/<change-name>/
├── proposal.md
├── requirements.md
├── design.md
├── tasks.md
└── verification.md
```

## Mục đích của từng File (File Purposes)

### 1. `proposal.md` (Đề xuất)
*   **Mục đích:** Trả lời câu hỏi *Tại sao (Why)* và *Cái gì (What)*.
*   **Nội dung:** Phát biểu vấn đề, mục tiêu, phạm vi thay đổi (scope), và nêu rõ các phần không thuộc phạm vi (non-goals).

### 2. `requirements.md` (Yêu cầu)
*   **Mục đích:** Định nghĩa các yêu cầu nghiệp vụ để có thể viết Test được.
*   **Nội dung:** Danh sách yêu cầu viết theo cấu trúc Given/When/Then. Mỗi yêu cầu phải có một ID định danh duy nhất (vd: `REQ-FEAT-001`).

### 3. `design.md` (Thiết kế)
*   **Mục đích:** Trả lời câu hỏi *Làm thế nào (How)*.
*   **Nội dung:** Giải pháp kỹ thuật, sơ đồ kiến trúc (nếu cần), thay đổi về hợp đồng API (API contracts), thay đổi về DB model, và danh sách các file/components bị ảnh hưởng.

### 4. `tasks.md` (Danh sách công việc)
*   **Mục đích:** Chia nhỏ file Design thành các bước code có thể thực thi.
*   **Nội dung:** Các task thực thi nhỏ gọn, dễ quản lý, có mã định danh (vd: `TASK-01`, `TASK-02`) được liên kết (map) với các ID bên file requirements.

### 5. `verification.md` (Kiểm chứng)
*   **Mục đích:** Chứng minh rằng code đã viết hoạt động đúng như dự định.
*   **Nội dung:** Bảng đối chiếu giữa Yêu cầu nghiệp vụ - Code đã sửa - và Test tự động (hoặc các bước test thủ công) dùng để kiểm chứng thay đổi đó.
