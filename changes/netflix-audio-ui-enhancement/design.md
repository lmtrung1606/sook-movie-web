# Thiết kế Giao diện (UI Design): Netflix Cinema Audio Controls

## 1. Hệ Token Màu Sắc (Design Tokens)
* **Surface Card:** `bg-[#181818]/95 border border-white/[0.08]` (khi Active: `border-[#E50914]/45 shadow-[0_0_28px_-10px_rgba(229,9,20,0.35)]`).
* **Sub-Toolbar:** `bg-[#111111] border border-white/[0.06]`.
* **Primary CTA:**
  * Chế độ gợi ý chính (chưa có thuyết minh gốc): `bg-white hover:bg-neutral-200 text-[#141414]`.
  * Chế độ nhường bản gốc (`isNativeDubActive`): `bg-white/[0.08] hover:bg-white/[0.14] text-neutral-200 border border-white/10`.
  * Chế độ Đang Bật AI: `bg-[#E50914] hover:bg-[#f40612] text-white`.
* **Accent & Slider:** `#E50914` (Netflix Red) cho thanh âm lượng, sóng âm Equalizer và vạch tiêu đề mục.
