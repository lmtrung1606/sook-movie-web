# Ma trận Đối soát Spec-to-Code (Verification Matrix): Seasonal Holiday Theme Engine

| Requirement ID | Mô tả Yêu cầu | File Triển khai | Kiểm chứng | Trạng thái |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-THEME-001` | Quản trị chủ đề từ Admin (`GET/PUT /api/admin/theme`), lưu MongoDB + RAM + Socket realtime + Cross-tab BroadcastChannel | `SystemSetting.ts`, `seasonalThemeService.ts`, `adminController.ts`, `SeasonalThemeContext.jsx`, `SeasonalThemeTab.jsx` | Jest `seasonalTheme.test.ts` (`3/3` PASS) | Verified ✅ |
| `REQ-THEME-002` | Lịch tự động `auto` theo giờ VN (`UTC+7`) cho Giáng Sinh (`15/12–26/12`), Giao Thừa (`28/12–03/01` + đếm ngược `00:00`) & Tết Nguyên Đán (`2025–2036`) | `seasonalThemeService.ts`, `seasonalThemeCore.js`, `SeasonalEditorialPill.jsx` | Jest & `seasonalTheme.test.mjs` | Verified ✅ |
| `REQ-THEME-003` | Tự ngắt 100% Canvas hạt rơi tại `/watch/*`, `/room/*`, `/admin*`, khi bảo trì, `prefers-reduced-motion`, & tab ẩn | `seasonalThemeCore.js`, `SeasonalCanvasOverlay.jsx`, `App.jsx` | `seasonalTheme.test.mjs` | Verified ✅ |
| `REQ-THEME-004` | 100% Vector SVG sang trọng (`0%` emoji `❄️ 🎄 🎁 ❤️ 🎆 🌸 🧧 ✨`) & tuyệt đối KHÔNG thêm nút toggle trên `Navbar.jsx` | `SeasonalIcons.jsx`, `Navbar.jsx`, `Lobby.jsx`, `Filter.jsx`, `Home.jsx` | Static Source Audit Test (`27/27` PASS) | Verified ✅ |
| `REQ-THEME-005` | Reaction Vector 6 biểu tượng theo mùa đồng bộ qua Socket trong Phòng Xem Chung (tương thích ngược & chống XSS) | `socketHandler.ts`, `ChatBox.jsx` | Jest `seasonalTheme.test.ts` | Verified ✅ |
