import React, { useState, useEffect } from 'react';

const DisclaimerPopup = () => {
  const [isVisible, setIsVisible] = useState(false);
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    const hasSeenDisclaimer = localStorage.getItem('disclaimerSeen');
    if (!hasSeenDisclaimer) {
      // Small delay for better UX (let the site load first)
      const timer = setTimeout(() => {
        setIsVisible(true);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleClose = () => {
    setIsClosing(true);
    setTimeout(() => {
      setIsVisible(false);
      localStorage.setItem('disclaimerSeen', 'true');
    }, 300); // Wait for fade-out animation
  };

  if (!isVisible) return null;

  return (
    <div className={`fixed inset-0 z-[9999] flex items-center justify-center p-4 transition-opacity duration-500 ${isClosing ? 'opacity-0' : 'opacity-100'}`}>
      {/* Premium Backdrop with Blur */}
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={handleClose}></div>

      {/* Modal - Elegant and sleek */}
      <div className={`relative bg-gradient-to-b from-[#1e1e1e] to-[#141414] border border-gray-800/60 w-full max-w-[480px] shadow-2xl p-8 md:p-10 transform transition-all duration-500 rounded-2xl ${isClosing ? 'scale-95 translate-y-4' : 'scale-100 translate-y-0'}`}>

        {/* Top Accent Line */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#E50914] to-transparent opacity-80 rounded-t-2xl"></div>

        {/* Brand / Logo */}
        <div className="flex justify-center mb-6">
          <span className="text-[#E50914] text-3xl font-black tracking-widest uppercase drop-shadow-[0_2px_10px_rgba(229,9,20,0.4)]">
            SOOK MOVIE
          </span>
        </div>

        {/* Content */}
        <h2 className="text-2xl md:text-3xl font-bold text-white text-center mb-6 tracking-tight">
          Lưu Ý Quan Trọng
        </h2>

        <div className="text-gray-300 text-[15px] leading-relaxed space-y-5 mb-10 text-center px-2">
          <p>
            Trang web này được xây dựng với mục đích <span className="text-white font-semibold">học tập, nghiên cứu và làm Portfolio cá nhân</span> của lập trình viên.
          </p>
          <p>
            Toàn bộ dữ liệu phim được tự động tổng hợp từ nguồn bên thứ 3 thông qua API mở. Dự án này hoàn toàn không nhằm mục đích thương mại và không lưu trữ bất kỳ video vi phạm bản quyền nào trên máy chủ.
          </p>
        </div>

        {/* Action Button */}
        <button
          onClick={handleClose}
          className="w-full bg-[#E50914] hover:bg-[#b0060f] text-white font-bold text-lg py-3.5 px-4 rounded-xl transition-all duration-300 shadow-[0_0_15px_rgba(229,9,20,0.4)] hover:shadow-[0_0_25px_rgba(229,9,20,0.6)] active:scale-[0.98]"
        >
          Toi dong tinh
        </button>
      </div>
    </div>
  );
};

export default DisclaimerPopup;
