import React from 'react';
import { Link } from 'react-router-dom';

const AdminHeader = ({ adminName, onRefresh, onLogout }) => {
  return (
    <nav className="bg-[#0d0d0d] border-b border-gray-800/50 px-6 md:px-10 py-4 flex items-center justify-between sticky top-0 z-50 backdrop-blur-sm">
      <div className="flex items-center gap-4">
        <Link to="/">
          <img src="/logo.png" alt="SOOK Logo" className="h-8 md:h-10 object-contain hover:opacity-80 transition" />
        </Link>
        <span className="text-[10px] text-gray-500 bg-gray-800 px-2 py-0.5 rounded font-mono uppercase tracking-wider">
          Admin Portal
        </span>
      </div>
      <div className="flex items-center gap-4 sm:gap-5">
        <div className="hidden sm:flex items-center gap-2 bg-[#1a1a1a] border border-gray-800 px-3 py-1.5 rounded-full shadow-inner">
          <svg className="w-4 h-4 text-gray-400" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
          </svg>
          <span className="text-gray-300 text-xs font-medium tracking-wide">{adminName}</span>
        </div>

        <button
          onClick={onRefresh}
          className="w-8 h-8 flex items-center justify-center rounded-full bg-[#1a1a1a] border border-gray-800 text-gray-400 hover:text-white hover:bg-gray-800 transition"
          title="Làm mới dữ liệu"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        </button>

        <button
          onClick={onLogout}
          className="flex items-center gap-1.5 text-white bg-[#c11119] hover:bg-[#9a0e14] text-xs font-bold px-4 py-1.5 rounded-full transition-colors shadow-lg shadow-[#c11119]/20 tracking-wider"
        >
          <span>ĐĂNG XUẤT</span>
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
        </button>
      </div>
    </nav>
  );
};

export default AdminHeader;
