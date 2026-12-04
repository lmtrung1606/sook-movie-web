# Thiết kế Kỹ thuật (Technical Design)

1. **Backend CORS (`backend/utils/securityHelpers.ts`):**
   - Cập nhật `exactAllowed` thành `new Set<string>(['https://sookk-web.vercel.app'])` (xóa hẳn `https://sook-movie-web.vercel.app`).
   - Cập nhật `PROJECT_VERCEL_PREVIEW_REGEX` thành `/^https:\/\/(?:sookk-web|sook-movie)(?:-[a-z0-9-]+)?-lmtrung1606s-projects\.vercel\.app$/i` để hỗ trợ các branch preview URL tự sinh của Vercel thuộc tài khoản chủ sở hữu `lmtrung1606s-projects`.
2. **Frontend Cleanup (`frontend/`):**
   - Xóa file `frontend/src/components/SEO.jsx`.
   - Gỡ `HelmetProvider` khỏi `frontend/src/App.jsx`.
   - Gỡ import `SEO`, thẻ `<SEO ... />`, và biến tạm `currentEpName` / `seoDescription` dư thừa khỏi `Home.jsx`, `Filter.jsx`, `MovieDetail.jsx`, `Watch.jsx`.
   - Gỡ `react-helmet-async` khỏi `frontend/package.json` và đồng bộ `frontend/package-lock.json`.
3. **Tests & Tài liệu:**
   - Cập nhật `backend/tests/security.test.ts` kiểm chứng `https://sookk-web.vercel.app` được chấp nhận và `https://sook-movie-web.vercel.app` bị chặn.
   - Đồng bộ `changes/security-hardening-audit/requirements.md`, `changes/security-hardening-audit/design.md` và `README.md`.
