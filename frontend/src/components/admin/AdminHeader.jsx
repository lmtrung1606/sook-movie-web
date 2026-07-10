import React, { useState } from 'react';
import { Link } from 'react-router-dom';

const AdminHeader = ({ adminName, onRefresh, onLogout, maintenanceStatus, onToggleMaintenance }) => {
  const [showMaintenanceModal, setShowMaintenanceModal] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState('');

  const handleToggle = () => {
    if (maintenanceStatus?.enabled) {
      // Tắt maintenance — confirm nhanh
      if (window.confirm('Tắt chế độ bảo trì? Website sẽ hoạt động trở lại cho tất cả người dùng.')) {
        onToggleMaintenance(false);
      }
    } else {
      // Bật maintenance — hiện modal nhập message
      setMaintenanceMessage('');
      setShowMaintenanceModal(true);
    }
  };

  const handleConfirmEnable = () => {
    onToggleMaintenance(true, maintenanceMessage);
    setShowMaintenanceModal(false);
  };

  const isEnabled = maintenanceStatus?.enabled;

  return (
    <>
      <nav className="bg-[#0d0d0d] border-b border-gray-800/50 px-6 md:px-10 py-4 flex items-center justify-between sticky top-0 z-50 backdrop-blur-sm">
        <div className="flex items-center gap-4">
          <Link to="/">
            <img src="/logo.png" alt="SOOK Logo" className="h-8 md:h-10 object-contain hover:opacity-80 transition" />
          </Link>
          <span className="text-[10px] text-gray-500 bg-gray-800 px-2 py-0.5 rounded font-mono uppercase tracking-wider">
            Admin Portal
          </span>
        </div>
        <div className="flex items-center gap-3 sm:gap-4">
          {/* Maintenance Toggle */}
          <button
            onClick={handleToggle}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-semibold transition-all duration-300 ${
              isEnabled
                ? 'bg-red-900/30 border-red-700/50 text-red-400 hover:bg-red-900/50'
                : 'bg-emerald-900/20 border-emerald-700/30 text-emerald-400 hover:bg-emerald-900/40'
            }`}
            title={isEnabled ? 'Click để TẮT bảo trì' : 'Click để BẬT bảo trì'}
          >
            <span className={`w-2 h-2 rounded-full ${isEnabled ? 'bg-red-500 animate-pulse' : 'bg-emerald-500'}`}></span>
            <span className="hidden sm:inline">{isEnabled ? 'Đang bảo trì' : 'Online'}</span>
          </button>

          {/* Admin name */}
          <div className="hidden sm:flex items-center gap-2 bg-[#1a1a1a] border border-gray-800 px-3 py-1.5 rounded-full shadow-inner">
            <svg className="w-4 h-4 text-gray-400" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
            </svg>
            <span className="text-gray-300 text-xs font-medium tracking-wide">{adminName}</span>
          </div>

          {/* Refresh */}
          <button
            onClick={onRefresh}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-[#1a1a1a] border border-gray-800 text-gray-400 hover:text-white hover:bg-gray-800 transition"
            title="Làm mới dữ liệu"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>

          {/* Logout */}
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

      {/* Maintenance banner khi đang bật */}
      {isEnabled && (
        <div className="bg-gradient-to-r from-red-900/40 via-red-800/30 to-red-900/40 border-b border-red-700/30 px-6 md:px-10 py-2.5 flex items-center justify-center gap-3">
          <svg className="w-4 h-4 text-red-400 flex-shrink-0 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
          <span className="text-red-300 text-xs font-medium">
            Website đang ở chế độ bảo trì — người dùng không thể truy cập
          </span>
          <button
            onClick={() => handleToggle()}
            className="text-xs text-red-400 hover:text-white underline underline-offset-2 transition ml-2"
          >
            Tắt bảo trì
          </button>
        </div>
      )}

      {/* Modal xác nhận bật maintenance */}
      {showMaintenanceModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm">
          <div className="bg-[#1a1a1a] border border-gray-700 rounded-xl p-6 w-full max-w-md mx-4 shadow-2xl">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-full bg-yellow-600/20 flex items-center justify-center flex-shrink-0">
                <svg className="w-5 h-5 text-yellow-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
              </div>
              <div>
                <h3 className="text-white font-bold text-lg">Bật chế độ bảo trì?</h3>
                <p className="text-gray-400 text-sm">Tất cả người dùng sẽ thấy trang bảo trì</p>
              </div>
            </div>

            <label className="block text-gray-400 text-sm mb-2">
              Thông báo cho người dùng <span className="text-gray-600">(tuỳ chọn)</span>
            </label>
            <textarea
              value={maintenanceMessage}
              onChange={(e) => setMaintenanceMessage(e.target.value)}
              placeholder="VD: Hệ thống đang cập nhật, vui lòng quay lại sau 30 phút..."
              className="w-full bg-[#0d0d0d] border border-gray-700 rounded-lg px-4 py-3 text-white text-sm focus:outline-none focus:border-yellow-600 transition resize-none placeholder-gray-600"
              rows={3}
              autoFocus
            />

            <div className="flex gap-3 mt-5">
              <button
                onClick={() => setShowMaintenanceModal(false)}
                className="flex-1 px-4 py-2.5 rounded-lg border border-gray-700 text-gray-300 text-sm font-medium hover:bg-gray-800 transition"
              >
                Huỷ
              </button>
              <button
                onClick={handleConfirmEnable}
                className="flex-1 px-4 py-2.5 rounded-lg bg-yellow-600 hover:bg-yellow-700 text-white text-sm font-bold transition shadow-lg shadow-yellow-600/20"
              >
                Bật bảo trì
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default AdminHeader;

