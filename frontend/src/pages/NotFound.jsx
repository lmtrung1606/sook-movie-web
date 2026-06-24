import React from 'react';
import { Link } from 'react-router-dom';

const NotFound = () => {
  return (
    <div className="min-h-screen bg-[#141414] text-white flex flex-col">
      {/* Navbar */}
      <nav className="px-6 md:px-12 py-5 border-b border-gray-800/50">
        <Link to="/"><img src="/logo.png" alt="SOOK Logo" className="h-8 md:h-10 object-contain hover:opacity-80 transition" /></Link>
      </nav>

      {/* Content */}
      <div className="flex-1 flex items-center justify-center px-6">
        <div className="text-center max-w-lg">
          <h1 className="text-[120px] md:text-[180px] font-black text-[#E50914] leading-none mb-0 select-none">404</h1>
          <h2 className="text-2xl md:text-3xl font-bold mb-4 -mt-4">Lạc đường rồi!</h2>
          <p className="text-gray-400 text-lg mb-8 leading-relaxed">
            Xin lỗi, chúng tôi không thể tìm thấy trang bạn đang tìm kiếm. 
            Có thể trang đã bị xóa hoặc bạn đã nhập sai địa chỉ URL.
          </p>
          <Link 
            to="/" 
            className="bg-white hover:bg-[#E50914] text-[#141414] hover:text-white font-bold px-8 py-3 rounded-[4px] transition-all duration-200 inline-block text-sm tracking-wide"
          >
            VỀ TRANG CHỦ SOOK
          </Link>
          
          <div className="mt-12 flex items-center justify-center gap-6 text-sm text-gray-600">
            <span>Mã lỗi: <span className="text-gray-400">NSES-404</span></span>
            <span>•</span>
            <Link to="/lobby" className="text-gray-400 hover:text-white transition">Sảnh chờ</Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
