# Yêu cầu Hệ thống (Requirements)

*   **REQ-DOM-001 (Chuyển Whitelist CORS sang Domain mới & Xóa Domain cũ):** GIVEN một request cross-origin gửi tới Backend ở môi trường `production` WHEN kiểm tra `Origin` header THEN hệ thống SHALL cho phép `https://sookk-web.vercel.app`, `FRONTEND_URL`, và các preview URL chính chủ thuộc `lmtrung1606s-projects.vercel.app`, ĐỒNG THỜI SHALL từ chối tên miền cũ `https://sook-movie-web.vercel.app` cũng như mọi tên miền `.vercel.app` lạ khác.
*   **REQ-DOM-002 (Loại bỏ hoàn toàn Code SEO & `react-helmet-async`):** GIVEN mã nguồn và cây phụ thuộc của `frontend` WHEN build ứng dụng THEN hệ thống SHALL KHÔNG còn file `SEO.jsx`, KHÔNG sử dụng `HelmetProvider` / `<SEO />` ở bất kỳ trang nào, VÀ gỡ bỏ hoàn toàn `react-helmet-async` khỏi `frontend/package.json`.
