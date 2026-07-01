import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import apiClient from '../utils/apiClient';
import { toast } from 'react-hot-toast';

const AdminLogin = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiClient.post('/api/admin/login', { username, password });
      // Lưu adminUsername vào sessionStorage để hiển thị, cookie (admin_token) tự động lưu
      sessionStorage.setItem('adminUsername', res.data.username);
      if (res.data.token) {
        localStorage.setItem('admin_token', res.data.token);
      }
      toast.success('Đăng nhập Admin thành công!');
      navigate('/admin');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Sai tài khoản hoặc mật khẩu');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-[#0d0d0d] flex items-center justify-center px-4">
      <div className="w-full max-w-[400px]">
        {/* Logo */}
        <div className="text-center mb-10">
          <Link to="/"><img src="/logo.png" alt="SOOK Logo" className="h-8 md:h-10 mx-auto object-contain hover:opacity-80 transition" /></Link>
          <div className="flex items-center justify-center gap-2 mt-4">
            <span className="w-8 h-px bg-gray-700"></span>
            <span className="text-base text-gray-500 font-mono uppercase tracking-[0.2em]">Admin Portal</span>
            <span className="w-8 h-px bg-gray-700"></span>
          </div>
        </div>

        {/* Form */}
        <div className="bg-[#1a1a1a] border border-gray-800 rounded-xl p-8 shadow-2xl">
          <div className="flex items-center gap-4 mb-8">
            <div className="w-12 h-12 rounded-xl bg-[#c11119]/10 border border-[#c11119]/20 flex items-center justify-center text-[#c11119]">
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zM9 6c0-1.66 1.34-3 3-3s3 1.34 3 3v2H9V6zm9 14H6V10h12v10zm-6-3c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2z"/>
              </svg>
            </div>
            <div>
              <h1 className="text-white text-xl font-bold tracking-wide">Quản Trị Viên</h1>
              <p className="text-gray-500 text-xs mt-1">Xác thực để truy cập hệ thống</p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="flex flex-col gap-5">
            <div>
              <label className="block text-gray-400 text-xs mb-2 font-medium uppercase tracking-wider">Tài khoản</label>
              <input
                type="text"
                placeholder="Nhập username..."
                className="w-full bg-[#0d0d0d] text-white px-4 py-3.5 rounded-lg outline-none border border-gray-800 focus:border-[#c11119] focus:ring-1 focus:ring-[#c11119] transition text-sm"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoComplete="off"
              />
            </div>
            <div>
              <label className="block text-gray-400 text-xs mb-2 font-medium uppercase tracking-wider">Mật khẩu</label>
              <input
                type="password"
                placeholder="Nhập password..."
                className="w-full bg-[#0d0d0d] text-white px-4 py-3.5 rounded-lg outline-none border border-gray-800 focus:border-[#c11119] focus:ring-1 focus:ring-[#c11119] transition text-sm"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="off"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="bg-[#c11119] text-white font-bold py-3.5 rounded-lg mt-2 hover:bg-[#9a0e14] transition-all disabled:opacity-50 text-sm tracking-widest shadow-lg shadow-[#c11119]/20"
            >
              {loading ? 'ĐANG XÁC THỰC...' : 'ĐĂNG NHẬP'}
            </button>
          </form>
        </div>

        <p className="text-center text-gray-700 text-sm mt-6">
          Phiên đăng nhập Admin sẽ tự động hết hạn sau 2 giờ
        </p>
      </div>
    </div>
  );
};

export default AdminLogin;
