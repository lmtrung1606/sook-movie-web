import React from 'react';

const VietnamBadge = () => {
  return (
    <div className="fixed bottom-6 left-6 z-50">
      <div className="bg-[#3b1515] rounded-full flex items-center gap-3 p-1.5 pr-5 shadow-2xl border border-red-900/30 hover:scale-105 transition-transform cursor-default">
        {/* Vòng tròn đỏ chứa sao vàng */}
        <div className="bg-[#b32020] rounded-full w-7 h-7 flex items-center justify-center shadow-inner">
          <svg
            className="w-4 h-4 text-[#eab308]"
            fill="currentColor"
            viewBox="0 0 24 24"
          >
            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
          </svg>
        </div>
        {/* Dòng chữ */}
        <span className="text-[#d1d5db] font-medium text-sm">
          Hoàng Sa & Trường Sa là của Việt Nam!
        </span>
      </div>
    </div>
  );
};

export default VietnamBadge;
