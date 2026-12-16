// Bộ Vector SVG kiến trúc tối giản theo phong cách Netflix / Apple TV cho cả 7 Mùa Lễ Hội (REQ-THEME-004)
// TUYỆT ĐỐI 0% Unicode / OS Emoji — mọi phụ kiện trên SOOK đều dùng đơn vị 'em' co giãn tỷ lệ 1:1 hoàn hảo.

export function SookSeasonalWordmark({ theme = 'none', size = 'md', className = '' }) {
  const sizeStyles =
    size === 'sm'
      ? 'text-2xl sm:text-[26px] md:text-3xl tracking-wider'
      : size === 'lg'
        ? 'text-3xl sm:text-4xl tracking-wider'
        : 'text-[28px] sm:text-3xl md:text-[34px] tracking-wider';

  const hasLeftHat = theme === 'christmas';

  return (
    <span
      className={`relative inline-flex items-center select-none font-black leading-none text-[#E50914] ${
        hasLeftHat ? 'pl-1.5 pt-1' : ''
      } ${sizeStyles} ${className}`}
    >
      {/* 1. Giáng Sinh: Mũ Noel Vector tỷ lệ em trên đỉnh chữ S */}
      {theme === 'christmas' && (
        <svg
          aria-hidden="true"
          viewBox="0 0 34 26"
          className="pointer-events-none absolute -top-[0.34em] -left-[0.14em] w-[0.94em] h-[0.72em] -rotate-12 drop-shadow-[0_2px_5px_rgba(0,0,0,0.85)]"
          fill="none"
        >
          <path
            d="M5 17.5C6.4 9.2 12.6 3.4 21.4 3.1C24.7 3 27.4 4.6 28.8 7.4C25.8 6.9 22.8 8.4 20.8 11.4L23.5 17.5H5Z"
            fill="#E50914"
            stroke="#FFFFFF"
            strokeWidth="1.15"
          />
          <path
            d="M7.8 15.8C9.3 10.2 14.1 5.8 20.9 4.9"
            stroke="#FCA5A5"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          <rect
            x="2.8"
            y="16.2"
            width="22.4"
            height="5.4"
            rx="2.7"
            fill="#FFFFFF"
            stroke="#CBD5E1"
            strokeWidth="0.7"
          />
          <circle cx="29.4" cy="8.4" r="3.2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.7" />
        </svg>
      )}

      <span>SOOK</span>

      {/* Giáng Sinh: Nhánh lá Holly xanh thông & quả đỏ ở vai phải chữ K */}
      {theme === 'christmas' && (
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className="pointer-events-none -mt-[0.42em] -ml-[0.04em] w-[0.52em] h-[0.52em] drop-shadow-[0_2px_4px_rgba(0,0,0,0.75)]"
          fill="none"
        >
          <path d="M10 11C6 9.5 3.5 6 4 3.5C7 3.8 9.8 6.5 10 11Z" fill="#16A34A" />
          <path d="M10 11C14 9.5 16.5 6 16 3.5C13 3.8 10.2 6.5 10 11Z" fill="#22C55E" />
          <circle cx="8.7" cy="12" r="2.2" fill="#E50914" stroke="#FFFFFF" strokeWidth="0.55" />
          <circle cx="11.6" cy="12.2" r="2.1" fill="#DC2626" stroke="#FFFFFF" strokeWidth="0.55" />
        </svg>
      )}

      {/* 2. Giao Thừa & Năm Mới: Cụm Sao Bắc Đẩu Champagne Gold kép */}
      {theme === 'new-year' && (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 22"
          className="pointer-events-none -mt-[0.45em] -ml-[0.04em] w-[0.58em] h-[0.58em] drop-shadow-[0_0_8px_rgba(245,208,118,0.8)]"
          fill="none"
        >
          <path
            d="M10.5 1.2L12.6 8.4L19.8 10.5L12.6 12.6L10.5 19.8L8.4 12.6L1.2 10.5L8.4 8.4L10.5 1.2Z"
            fill="#F5D076"
          />
          <circle cx="10.5" cy="10.5" r="1.7" fill="#FFFBEB" />
          <path
            d="M19.5 1.8L20.3 4.5L23 5.3L20.3 6.1L19.5 8.8L18.7 6.1L16 5.3L18.7 4.5L19.5 1.8Z"
            fill="#FEF08A"
          />
        </svg>
      )}

      {/* 3. Tết Nguyên Đán: Nhánh Hoa Mai Vàng 5 cánh + nụ xuân */}
      {theme === 'lunar-tet' && (
        <svg
          aria-hidden="true"
          viewBox="0 0 26 22"
          className="pointer-events-none -mt-[0.45em] ml-[0.04em] w-[0.62em] h-[0.56em] drop-shadow-[0_2px_6px_rgba(250,204,21,0.55)]"
          fill="none"
        >
          <path d="M2 18C7 14 13 11 22 6" stroke="#A16207" strokeWidth="1.4" strokeLinecap="round" />
          <g transform="translate(11, 11)" fill="#FACC15">
            <ellipse cx="0" cy="-5.2" rx="2.3" ry="3.4" />
            <ellipse cx="0" cy="-5.2" rx="2.3" ry="3.4" transform="rotate(72)" />
            <ellipse cx="0" cy="-5.2" rx="2.3" ry="3.4" transform="rotate(144)" />
            <ellipse cx="0" cy="-5.2" rx="2.3" ry="3.4" transform="rotate(216)" />
            <ellipse cx="0" cy="-5.2" rx="2.3" ry="3.4" transform="rotate(288)" />
            <circle cx="0" cy="0" r="2.1" fill="#E50914" />
            <circle cx="0" cy="0" r="0.9" fill="#FEF9C3" />
          </g>
          <circle cx="21.5" cy="5.5" r="2.2" fill="#FDE047" />
          <circle cx="18.5" cy="3.8" r="1.5" fill="#EF4444" />
        </svg>
      )}

      {/* 4. Valentine: Đôi Tim Ruby & Rose-Gold đan vào nhau ở vai chữ K */}
      {theme === 'valentine' && (
        <svg
          aria-hidden="true"
          viewBox="0 0 26 22"
          className="pointer-events-none -mt-[0.44em] ml-[0.04em] w-[0.62em] h-[0.54em] drop-shadow-[0_2px_8px_rgba(244,63,94,0.65)]"
          fill="none"
        >
          <path
            d="M9.5 17.8C5.4 14.3 2.8 11.7 2.8 8.3C2.8 5.8 4.8 3.9 7.2 3.9C8.6 3.9 9.9 4.6 9.5 5.6C9.9 4.6 11.2 3.9 12.6 3.9C15 3.9 17 5.8 17 8.3C17 11.7 14.4 14.3 10.3 17.8H9.5Z"
            fill="#FB7185"
          />
          <path
            d="M16.5 19.2C13.2 16.3 11 14.1 11 11.2C11 9.1 12.7 7.5 14.7 7.5C15.9 7.5 16.9 8.1 16.8 9C17.1 8.1 18.1 7.5 19.3 7.5C21.3 7.5 23 9.1 23 11.2C23 14.1 20.8 16.3 17.5 19.2H16.5Z"
            fill="#E11D48"
            stroke="#FFE4E6"
            strokeWidth="0.8"
          />
        </svg>
      )}

      {/* 5. Đại Lễ Việt Nam (30/4 & 2/9): Huy hiệu Sao Vàng 5 cánh chuẩn sắc nét */}
      {theme === 'vn-national' && (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="pointer-events-none -mt-[0.46em] ml-[0.04em] w-[0.56em] h-[0.56em] drop-shadow-[0_0_8px_rgba(250,204,21,0.75)]"
          fill="none"
        >
          <path
            d="M12 2.2L14.9 8.6L21.9 9.4L16.7 14.1L18.1 21L12 17.5L5.9 21L7.3 14.1L2.1 9.4L9.1 8.6L12 2.2Z"
            fill="#FACC15"
            stroke="#FEF9C3"
            strokeWidth="0.7"
            strokeLinejoin="round"
          />
        </svg>
      )}

      {/* 6. Tết Trung Thu: Trăng Rằm Vàng Thu kèm áng mây bạc nhẹ */}
      {theme === 'mid-autumn' && (
        <svg
          aria-hidden="true"
          viewBox="0 0 26 24"
          className="pointer-events-none -mt-[0.44em] ml-[0.05em] w-[0.62em] h-[0.58em] drop-shadow-[0_0_9px_rgba(251,191,36,0.75)]"
          fill="none"
        >
          <circle cx="13" cy="11" r="7.6" fill="#FDE047" />
          <circle cx="11" cy="9.5" r="6.2" fill="#FEF08A" opacity="0.7" />
          <path
            d="M4.5 16.8C6.8 15.2 10.2 15.4 12.6 16.6C15.1 17.8 18.6 17.7 21.5 16.2"
            stroke="#F8FAFC"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.85"
          />
        </svg>
      )}

      {/* 7. Halloween: Cánh Dơi Gothic Cinema viền hổ phách sắc cạnh */}
      {theme === 'halloween' && (
        <svg
          aria-hidden="true"
          viewBox="0 0 28 20"
          className="pointer-events-none -mt-[0.46em] ml-[0.02em] w-[0.68em] h-[0.5em] -rotate-6 drop-shadow-[0_2px_7px_rgba(249,115,22,0.7)]"
          fill="none"
        >
          <path
            d="M14 6.5L11.8 3.6L10.8 6.8C7.2 4.2 3.2 4.6 1.4 7.8C4.4 7.8 6.4 9.4 7.2 12.2C9.2 10.8 11.4 11.4 14 14.4C16.6 11.4 18.8 10.8 20.8 12.2C21.6 9.4 23.6 7.8 26.6 7.8C24.8 4.6 20.8 4.2 17.2 6.8L16.2 3.6L14 6.5Z"
            fill="#18181B"
            stroke="#FB923C"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
          <circle cx="12.8" cy="8.4" r="0.85" fill="#FDBA74" />
          <circle cx="15.2" cy="8.4" r="0.85" fill="#FDBA74" />
        </svg>
      )}
    </span>
  );
}

export function SeasonalEmblemIcon({ theme = 'none', className = 'w-4 h-4' }) {
  if (theme === 'christmas') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <line x1="12" y1="2.5" x2="12" y2="21.5" />
        <line x1="3.8" y1="7.25" x2="20.2" y2="16.75" />
        <line x1="20.2" y1="7.25" x2="3.8" y2="16.75" />
        <path d="M9.5 4.8L12 7.2L14.5 4.8" />
        <path d="M9.5 19.2L12 16.8L14.5 19.2" />
        <path d="M4.6 10.4L7.9 9.6L7.1 6.3" />
        <path d="M16.9 17.7L16.1 14.4L19.4 13.6" />
        <path d="M19.4 10.4L16.1 9.6L16.9 6.3" />
        <path d="M7.1 17.7L7.9 14.4L4.6 13.6" />
      </svg>
    );
  }

  if (theme === 'new-year') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none">
        <path
          d="M12 2L13.9 10.1L22 12L13.9 13.9L12 22L10.1 13.9L2 12L10.1 10.1L12 2Z"
          fill="currentColor"
          opacity="0.92"
        />
        <path
          d="M5.4 5.4L8.5 8.5M18.6 5.4L15.5 8.5M5.4 18.6L8.5 15.5M18.6 18.6L15.5 15.5"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (theme === 'lunar-tet') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none">
        <g stroke="currentColor" strokeWidth="1.65" fill="currentColor" fillOpacity="0.22">
          <ellipse cx="12" cy="5.4" rx="2.7" ry="4" />
          <ellipse cx="12" cy="5.4" rx="2.7" ry="4" transform="rotate(72 12 12)" />
          <ellipse cx="12" cy="5.4" rx="2.7" ry="4" transform="rotate(144 12 12)" />
          <ellipse cx="12" cy="5.4" rx="2.7" ry="4" transform="rotate(216 12 12)" />
          <ellipse cx="12" cy="5.4" rx="2.7" ry="4" transform="rotate(288 12 12)" />
        </g>
        <circle cx="12" cy="12" r="2.2" fill="currentColor" />
      </svg>
    );
  }

  if (theme === 'valentine') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path
          d="M12 20.4C7.2 16.2 3.5 13 3.5 8.8C3.5 6 5.7 3.8 8.5 3.8C10.2 3.8 11.6 4.6 12 5.9C12.4 4.6 13.8 3.8 15.5 3.8C18.3 3.8 20.5 6 20.5 8.8C20.5 13 16.8 16.2 12 20.4Z"
          fill="currentColor"
          fillOpacity="0.22"
        />
      </svg>
    );
  }

  if (theme === 'vn-national') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none">
        <path
          d="M12 2.4L14.85 8.65L21.7 9.45L16.6 14.05L17.95 20.8L12 17.4L6.05 20.8L7.4 14.05L2.3 9.45L9.15 8.65L12 2.4Z"
          fill="currentColor"
        />
      </svg>
    );
  }

  if (theme === 'mid-autumn') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity="0.16" />
        <path
          d="M12 5.2L13.7 9.5L18.3 10L14.9 13.1L15.8 17.6L12 15.3L8.2 17.6L9.1 13.1L5.7 10L10.3 9.5L12 5.2Z"
          fill="currentColor"
          stroke="none"
        />
      </svg>
    );
  }

  if (theme === 'halloween') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 6.5C12 4.6 13.2 3.3 14.6 3" />
        <ellipse cx="12" cy="13.5" rx="8.5" ry="6.8" fill="currentColor" fillOpacity="0.16" />
        <path d="M9.2 11.8L10.4 13.2L8.4 13.4Z" fill="currentColor" />
        <path d="M14.8 11.8L15.6 13.4L13.6 13.2Z" fill="currentColor" />
        <path d="M8.5 16.2C10.2 17.4 13.8 17.4 15.5 16.2" />
      </svg>
    );
  }

  if (theme === 'auto') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3.5" y="4.5" width="17" height="16" rx="2.5" />
        <line x1="8" y1="2.8" x2="8" y2="6.2" />
        <line x1="16" y1="2.8" x2="16" y2="6.2" />
        <line x1="3.5" y1="9.2" x2="20.5" y2="9.2" />
        <path
          d="M12 11.4L12.9 13.9L15.4 14.8L12.9 15.7L12 18.2L11.1 15.7L8.6 14.8L11.1 13.9L12 11.4Z"
          fill="currentColor"
          stroke="none"
        />
      </svg>
    );
  }

  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <line x1="7.5" y1="5" x2="7.5" y2="19" />
      <line x1="16.5" y1="5" x2="16.5" y2="19" />
      <line x1="3" y1="12" x2="7.5" y2="12" />
      <line x1="16.5" y1="12" x2="21" y2="12" />
    </svg>
  );
}

export function ReactionVectorIcon({ kind = 'heart', className = 'w-5 h-5' }) {
  switch (kind) {
    case 'crystal':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none">
          <g stroke="#7DD3FC" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="2.5" x2="12" y2="21.5" />
            <line x1="3.8" y1="7.25" x2="20.2" y2="16.75" />
            <line x1="20.2" y1="7.25" x2="3.8" y2="16.75" />
            <path d="M9.5 5L12 7.4L14.5 5" />
            <path d="M9.5 19L12 16.6L14.5 19" />
          </g>
          <circle cx="12" cy="12" r="2.1" fill="#E0F2FE" />
        </svg>
      );

    case 'star':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none">
          <path
            d="M12 2.2L14.2 9.8L21.8 12L14.2 14.2L12 21.8L9.8 14.2L2.2 12L9.8 9.8L12 2.2Z"
            fill="#F5D076"
            stroke="#FEF08A"
            strokeWidth="0.9"
          />
          <circle cx="12" cy="12" r="1.8" fill="#FFFBEB" />
        </svg>
      );

    case 'firework':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none">
          <g stroke="#F5D076" strokeWidth="1.85" strokeLinecap="round">
            <line x1="12" y1="2.5" x2="12" y2="7.2" />
            <line x1="12" y1="16.8" x2="12" y2="21.5" />
            <line x1="2.5" y1="12" x2="7.2" y2="12" />
            <line x1="16.8" y1="12" x2="21.5" y2="12" />
          </g>
          <g stroke="#FB7185" strokeWidth="1.65" strokeLinecap="round">
            <line x1="5.3" y1="5.3" x2="8.6" y2="8.6" />
            <line x1="15.4" y1="15.4" x2="18.7" y2="18.7" />
            <line x1="18.7" y1="5.3" x2="15.4" y2="8.6" />
            <line x1="8.6" y1="15.4" x2="5.3" y2="18.7" />
          </g>
          <circle cx="12" cy="12" r="2.3" fill="#FEF08A" />
        </svg>
      );

    case 'envelope':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none">
          <rect
            x="5.5"
            y="2.8"
            width="13"
            height="18.4"
            rx="2.4"
            fill="#E50914"
            stroke="#FACC15"
            strokeWidth="1.35"
          />
          <path
            d="M5.8 7.5C8.1 9.9 15.9 9.9 18.2 7.5"
            stroke="#FACC15"
            strokeWidth="1.35"
            strokeLinecap="round"
          />
          <circle cx="12" cy="10.2" r="2.2" fill="#FACC15" />
          <path d="M12 14.5L13.3 15.8L12 17.1L10.7 15.8L12 14.5Z" fill="#FEF08A" opacity="0.85" />
        </svg>
      );

    case 'blossom':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none">
          <g fill="#FACC15">
            <ellipse cx="12" cy="5.3" rx="2.7" ry="4" />
            <ellipse cx="12" cy="5.3" rx="2.7" ry="4" transform="rotate(72 12 12)" />
            <ellipse cx="12" cy="5.3" rx="2.7" ry="4" transform="rotate(144 12 12)" />
            <ellipse cx="12" cy="5.3" rx="2.7" ry="4" transform="rotate(216 12 12)" />
            <ellipse cx="12" cy="5.3" rx="2.7" ry="4" transform="rotate(288 12 12)" />
          </g>
          <circle cx="12" cy="12" r="2.4" fill="#E50914" />
          <circle cx="12" cy="12" r="1" fill="#FEF9C3" />
        </svg>
      );

    case 'double-heart':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none">
          <path
            d="M9 17.6C5.1 14.2 2.5 11.7 2.5 8.4C2.5 6 4.4 4.2 6.8 4.2C8.1 4.2 9.4 4.9 9 5.9C9.4 4.9 10.7 4.2 12 4.2C14.4 4.2 16.3 6 16.3 8.4C16.3 11.7 13.7 14.2 9.8 17.6H9Z"
            fill="#FDA4AF"
          />
          <path
            d="M15.4 20.2C12 17.2 9.8 15 9.8 12C9.8 9.9 11.5 8.2 13.6 8.2C14.8 8.2 15.8 8.8 15.8 9.7C16 8.8 17 8.2 18.2 8.2C20.3 8.2 22 9.9 22 12C22 15 19.8 17.2 16.4 20.2H15.4Z"
            fill="#E11D48"
            stroke="#FFF1F2"
            strokeWidth="0.9"
          />
        </svg>
      );

    case 'rose':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none">
          <path d="M12 13.5V21" stroke="#22C55E" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M12 17.5C14.2 16.2 15.8 16.2 16.8 17.4C15.5 18.8 13.8 18.8 12 17.5Z" fill="#22C55E" />
          <path
            d="M12 3.5C8.5 3.5 6.5 6.2 6.8 9.5C7.1 12.4 9.3 14.2 12 14.2C14.7 14.2 16.9 12.4 17.2 9.5C17.5 6.2 15.5 3.5 12 3.5Z"
            fill="#E11D48"
          />
          <path
            d="M9.2 7.2C10.5 5.8 13.5 5.8 14.8 7.4C13.6 9.1 10.4 9.1 9.2 7.2Z"
            fill="#FDA4AF"
          />
        </svg>
      );

    case 'gold-star':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none">
          <path
            d="M12 2.2L14.9 8.6L21.9 9.4L16.7 14.1L18.1 21L12 17.5L5.9 21L7.3 14.1L2.1 9.4L9.1 8.6L12 2.2Z"
            fill="#FACC15"
            stroke="#FEF9C3"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'moon-lantern':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none">
          <circle cx="12" cy="11.5" r="8.2" fill="#DC2626" stroke="#FACC15" strokeWidth="1.3" />
          <path
            d="M12 4.8L13.7 9.1L18.3 9.6L14.9 12.6L15.8 17.1L12 14.8L8.2 17.1L9.1 12.6L5.7 9.6L10.3 9.1L12 4.8Z"
            fill="#FEF08A"
          />
          <line x1="12" y1="19.8" x2="12" y2="22.5" stroke="#FACC15" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case 'pumpkin':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none">
          <path d="M12 6.2C12 4.5 13.2 3.2 14.5 2.8" stroke="#22C55E" strokeWidth="1.8" strokeLinecap="round" />
          <ellipse cx="12" cy="13.6" rx="8.8" ry="6.8" fill="#EA580C" stroke="#FDBA74" strokeWidth="0.9" />
          <path d="M8.5 11.4L10.3 13.2L7.7 13.4Z" fill="#FEF08A" />
          <path d="M15.5 11.4L16.3 13.4L13.7 13.2Z" fill="#FEF08A" />
          <path
            d="M8.2 15.8L9.8 16.9L11.1 15.9L12.9 16.9L14.2 15.9L15.8 15.8"
            stroke="#FEF08A"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'bat':
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none">
          <path
            d="M12 8.2L10.2 5.5L9.4 8.4C6.2 6.1 2.8 6.5 1.2 9.4C3.8 9.4 5.5 10.8 6.2 13.3C7.9 12.1 9.8 12.6 12 15.3C14.2 12.6 16.1 12.1 17.8 13.3C18.5 10.8 20.2 9.4 22.8 9.4C21.2 6.5 17.8 6.1 14.6 8.4L13.8 5.5L12 8.2Z"
            fill="#18181B"
            stroke="#FB923C"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'heart':
    default:
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none">
          <path
            d="M12 20.6C11.6 20.6 11.2 20.45 10.88 20.17C6.22 16.08 3 12.96 3 8.85C3 5.76 5.42 3.4 8.4 3.4C10.14 3.4 11.78 4.22 12 5.38C12.22 4.22 13.86 3.4 15.6 3.4C18.58 3.4 21 5.76 21 8.85C21 12.96 17.78 16.08 13.12 20.17C12.8 20.45 12.4 20.6 12 20.6Z"
            fill="#E50914"
          />
          <path
            d="M6.2 8.4C6.2 6.95 7.25 5.85 8.65 5.85"
            stroke="#FCA5A5"
            strokeWidth="1.35"
            strokeLinecap="round"
            opacity="0.7"
          />
        </svg>
      );
  }
}
