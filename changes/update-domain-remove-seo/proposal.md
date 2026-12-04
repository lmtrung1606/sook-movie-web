# Đề xuất Thay đổi: Chuyển Domain sang `sookk-web.vercel.app` & Loại bỏ Code SEO (`update-domain-remove-seo`)

## 1. Vấn đề (Why)
1. Chủ sở hữu nền tảng đã chuyển tên miền Production trên Vercel từ `https://sook-movie-web.vercel.app` sang tên miền mới **`https://sookk-web.vercel.app`**. Do bộ lọc CORS chặt (`REQ-SEC-001`) trong `backend/utils/securityHelpers.ts` trước đó chỉ whitelist tên miền cũ, các request từ tên miền mới sẽ bị từ chối CORS nếu không cập nhật, đồng thời tên miền cũ không còn sử dụng cần được xóa bỏ hoàn toàn.
2. Dự án là ứng dụng giải trí riêng tư / xem chung nội bộ nên không cần các thẻ SEO động (`SEO.jsx`, `HelmetProvider`, thư viện `react-helmet-async`) vốn còn gán cứng tên miền cũ và làm tăng kích thước bundle Frontend không cần thiết.

## 2. Mục tiêu (What)
- Thay thế hoàn toàn `https://sook-movie-web.vercel.app` bằng `https://sookk-web.vercel.app` trong whitelist CORS của Backend (giữ hỗ trợ preview URL chính chủ dưới `lmtrung1606s-projects.vercel.app`).
- Xóa bỏ triệt để component `SEO.jsx`, `HelmetProvider`, mọi lời gọi `<SEO />` trên các trang (`Home`, `Filter`, `MovieDetail`, `Watch`) và gỡ bỏ gói phụ thuộc `react-helmet-async` khỏi `frontend/package.json`.
- Cập nhật bộ kiểm thử bảo mật `security.test.ts` (xác nhận `https://sookk-web.vercel.app` được phép và tên miền cũ `https://sook-movie-web.vercel.app` bị từ chối) cùng tài liệu dự án.

## 3. Không thuộc phạm vi (Non-Goals)
- Không thay đổi thẻ `<title>` tĩnh cơ bản trong `frontend/index.html`.
- Không thay đổi logic nghiệp vụ xem phim, phòng xem chung hay xác thực.
