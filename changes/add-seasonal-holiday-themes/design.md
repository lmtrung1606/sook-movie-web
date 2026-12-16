# Thiết kế Kỹ thuật (Technical Design): Seasonal Holiday Theme Engine (V2 High-Craft Zero-Lag)

## 1. Mô hình Dữ liệu & API
* **MongoDB Collection `SystemSetting`:** `{ key: 'seasonal_theme', value: 'auto' | 'none' | 'christmas' | 'new-year' | 'lunar-tet', updatedBy: string, updatedAt: Date }`.
* **`GET /api/admin/theme` (Public):** Đọc từ RAM cache `O(1)` -> `{ mode, effectiveTheme, updatedAt, updatedBy }`.
* **`PUT /api/admin/theme` (Admin Protected):** Cập nhật DB + RAM cache + `io.emit('seasonal-theme-updated', state)`.

## 2. Kiến trúc Đồ họa Hiệu Năng Cao (< 0.3ms/frame, 0% Lag kể cả trên Máy Ảo không có GPU rời)
1. **Offscreen Sprite Stamp Caching (`SeasonalCanvasOverlay.jsx`):**
   * Tuyệt đối KHÔNG gọi `createRadialGradient()` hay vẽ lại path phức tạp trong vòng lặp mỗi frame.
   * Khởi tạo 1 lần duy nhất các bitmap stamp `36x36` trên RAM (`crystalStamp`, `bokehStamp`, `goldStarStamp`, `crimsonSparkStamp`, `apricotPetalStamp`, `peachPetalStamp`), sau đó vòng lặp `requestAnimationFrame` chỉ gọi `ctx.drawImage(...)` với `devicePixelRatio <= 1.25` (tốn `< 0.25ms/frame`).
   * Bỏ chặn cứng `prefers-reduced-motion` để hiển thị đầy đủ trên Windows VM / Remote Desktop; vẫn ngắt `100%` tại `/watch/*`, `/room/*`, `/admin*`, khi `maintenance.enabled`, và khi `document.hidden`.
2. **Dải Đèn Dây Điện Ảnh & Đèn Lồng Vector (`SeasonalHeaderGarland.jsx`):**
   * 100% Vector SVG tĩnh gắn dưới mép `<Navbar />` / Header.
   * Quầng sáng dùng `<radialGradient>` tĩnh; hiệu ứng nhấp nháy nhịp thở chỉ biến thiên thuộc tính `opacity` trên GPU Compositor (`0` layout/paint thrashing, `0` JS timers).
3. **Kệ Phim Lễ Hội Tuyển Chọn (`SeasonalShowcaseSection.jsx` + `Home.jsx`):**
   * Tải bất đồng bộ (non-blocking, không làm chậm Hero FCP `0ms`) các từ khóa lễ hội thực tế từ PhimAPI (`giáng sinh`, `noel`, `tết`, `gia đình`) kết hợp cache `sessionStorage` 15 phút và lọc qua `isMovieAllowed` (Blacklist).
   * Bọc trong khung Cinema Showcase có họa tiết Vector chìm ở góc (không dùng `backdrop-filter: blur()` trên vùng cuộn ngang để giữ tốc độ cuộn 60fps).
