# Danh sách Công việc (Tasks): Seasonal Holiday Theme Engine

- [X] TASK-THEME-01: Tạo `SystemSetting.ts`, `seasonalThemeService.ts`, endpoints `GET/PUT /api/admin/theme`, nâng cấp Socket `reaction` kind và cập nhật `specs/admin/*`, `specs/room/api-contracts.md` (`REQ-THEME-001`, `REQ-THEME-002`, `REQ-THEME-005`)
- [X] TASK-THEME-02: Xây dựng `seasonalThemeCore.js`, `SeasonalThemeContext.jsx`, bộ đồ họa Vector `SeasonalIcons.jsx` và `SeasonalCanvasOverlay.jsx` (`REQ-THEME-002`, `REQ-THEME-003`, `REQ-THEME-004`)
- [X] TASK-THEME-03: Tích hợp decor tinh tế vào `App.jsx`, `Navbar.jsx` (không thêm nút toggle), `Home.jsx`, `Lobby.jsx`, `Filter.jsx`, `ChatBox.jsx` và thêm tab quản trị `SeasonalThemeTab.jsx` trong `Admin.jsx` (`REQ-THEME-001`, `REQ-THEME-004`, `REQ-THEME-005`)
- [X] TASK-THEME-04: Viết kiểm thử tự động Backend (`backend/tests/seasonalTheme.test.ts`) và Frontend (`frontend/tests/seasonalTheme.test.mjs`) gắn mã `REQ-THEME-001..005`
- [X] TASK-THEME-05: Chạy toàn bộ test suite Backend (`39/39` PASS) + Frontend (`27/27` PASS), `oxlint`, `tsc`, `vite build` và đối soát nghiệm thu `verification.md`
