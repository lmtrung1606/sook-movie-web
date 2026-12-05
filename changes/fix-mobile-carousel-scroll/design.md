# Thiết kế Kỹ thuật (Technical Design)

1. **`frontend/src/components/MovieCarousel.jsx`:**
   - Đổi inline style của container `scrollRef` từ `touchAction: 'pan-y'` thành `touchAction: 'pan-x pan-y'` kèm `WebkitOverflowScrolling: 'touch'`.
   - Tạm tắt class `snap-x` chỉ trong lúc người dùng đang nhấn giữ chuột kéo trên Desktop (`isDragging ? '' : 'snap-x'`) để kéo chuột mượt mà hơn, trong khi vuốt cảm ứng trên Mobile (`isDragging === false`) vẫn hưởng lợi đầy đủ từ CSS scroll snap.
2. **`frontend/src/index.css`:**
   - Định nghĩa `.scrollbar-hide` với `-ms-overflow-style: none`, `scrollbar-width: none`, và `.scrollbar-hide::-webkit-scrollbar { display: none; }`.
3. **Kiểm thử Tự động (`frontend/tests/mobileCarouselScroll.test.mjs`):**
   - Kiểm chứng trực tiếp mã nguồn & thuộc tính style của `MovieCarousel.jsx` và `index.css` theo `REQ-SCROLL-001` và `REQ-SCROLL-002`.
