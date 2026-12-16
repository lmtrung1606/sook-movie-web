# Báo cáo Kiểm chứng (`episode-selector-pagination`)

| Mã Yêu Cầu | Trạng Thái | File Code | Kiểm Thử & Kết Quả |
| :--- | :---: | :--- | :--- |
| `REQ-EP-001` | ✅ PASS | `frontend/src/utils/episodeSelectorCore.js`, `frontend/src/components/EpisodeSelector.jsx` | Unit test (`episodeSelector.test.mjs` — `33/33 PASS`) & Live Browser E2E trên `/watch/tham-tu-lung-danh-conan` (`1.206` tập Vietsub / `1.013` tập Lồng Tiếng): chỉ render tối đa `50` nút tập/lần, chia cụm `1–50`, `51–100`..., chọn cụm `101–150` và bấm `Tập 126` tự cập nhật `Đang xem: Tập 126`. |
| `REQ-EP-002` | ✅ PASS | `frontend/src/components/EpisodeSelector.jsx` | Tự động ẩn thanh Range Tabs khi `<= 50` tập và ẩn thanh công cụ tìm kiếm khi `<= 24` tập. |
| `REQ-EP-003` | ✅ PASS | `frontend/src/utils/episodeSelectorCore.js`, `frontend/src/components/EpisodeSelector.jsx` | Input dùng `text-base md:text-sm` chống auto-zoom iOS; Live E2E gõ `"1000"` lọc ngay còn `["Tập 1000", "Tập 1016"]`; bấm `"Mới nhất"` nhảy ngay lên cụm cuối với `Tập 1221` đứng đầu và bấm `"Cũ nhất"` quay về `1–50` (`Tập 01`). |
| `REQ-EP-004` | ✅ PASS | `frontend/src/pages/Watch.jsx`, `frontend/src/pages/Room.jsx` | Cả 2 trang dùng chung `<EpisodeSelector />`; Live E2E trên `402×874` (`width: 370 <= 402`) và `1280×800` (`width: 1222 <= 1280`) không tràn ngang, `0` console errors; `npm --prefix frontend run build` PASS. |
