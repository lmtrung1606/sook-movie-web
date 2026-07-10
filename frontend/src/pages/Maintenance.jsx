import React, { useState, useEffect } from 'react';

const Maintenance = ({ message, onRetry }) => {
  const [dots, setDots] = useState('');
  const [countdown, setCountdown] = useState(30);

  // Animated dots
  useEffect(() => {
    const interval = setInterval(() => {
      setDots(prev => prev.length >= 3 ? '' : prev + '.');
    }, 500);
    return () => clearInterval(interval);
  }, []);

  // Auto-retry countdown — gọi onRetry khi đạt 0
  useEffect(() => {
    const interval = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          if (onRetry) onRetry();
          return 30;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [onRetry]);

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      {/* Header */}
      <nav className="px-6 md:px-12 py-5 border-b border-gray-800/30">
        <img src="/logo.png" alt="SOOK Logo" className="h-8 md:h-10 object-contain opacity-50" />
      </nav>

      {/* Content */}
      <div className="flex-1 flex items-center justify-center px-6">
        <div className="text-center max-w-lg">
          {/* Animated icon */}
          <div className="relative mx-auto w-28 h-28 mb-8">
            <div className="absolute inset-0 rounded-full bg-[#c11119]/10 animate-ping" style={{ animationDuration: '2s' }}></div>
            <div className="relative w-28 h-28 rounded-full bg-gradient-to-br from-[#1a1a1a] to-[#0d0d0d] border border-gray-800 flex items-center justify-center shadow-2xl">
              <svg className="w-14 h-14 text-[#c11119]" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M11.42 15.17L17.25 21A2.652 2.652 0 0021 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 11-3.586-3.586l6.837-5.63m5.108-.233c.55-.164 1.163-.188 1.743-.14a4.5 4.5 0 004.486-6.336l-3.276 3.277a3.004 3.004 0 01-2.25-2.25l3.276-3.276a4.5 4.5 0 00-6.336 4.486c.091 1.076-.071 2.264-.904 2.95l-.102.085m-1.745 1.437L5.909 7.5H4.5L2.25 3.75l1.5-1.5L7.5 4.5v1.409l4.26 4.26m-1.745 1.437l1.745-1.437m6.615 8.206L15.75 15.75M4.867 19.125h.008v.008h-.008v-.008z" />
              </svg>
            </div>
          </div>

          <h1 className="text-3xl md:text-4xl font-black mb-4 tracking-tight">
            Đang bảo trì{dots}
          </h1>
          
          <p className="text-gray-400 text-lg mb-3 leading-relaxed">
            {message || 'Hệ thống đang bảo trì, vui lòng quay lại sau.'}
          </p>

          <p className="text-gray-600 text-sm mb-10">
            Chúng tôi đang nâng cấp để mang đến trải nghiệm tốt hơn cho bạn.
          </p>

          {/* Auto-retry indicator */}
          <div className="inline-flex items-center gap-3 bg-[#141414] border border-gray-800 px-5 py-3 rounded-full">
            <div className="w-2 h-2 rounded-full bg-yellow-500 animate-pulse"></div>
            <span className="text-gray-400 text-sm">
              Tự động kiểm tra lại sau <span className="text-white font-bold tabular-nums">{countdown}s</span>
            </span>
          </div>

          {/* Manual retry */}
          <div className="mt-6">
            <button
              onClick={() => { if (onRetry) onRetry(); setCountdown(30); }}
              className="text-gray-500 hover:text-white text-sm transition-colors underline underline-offset-4 decoration-gray-700 hover:decoration-white"
            >
              Thử lại ngay
            </button>
          </div>

          {/* Footer note */}
          <div className="mt-16 text-xs text-gray-700">
            Mã trạng thái: <span className="text-gray-500">503 — Service Unavailable</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Maintenance;
