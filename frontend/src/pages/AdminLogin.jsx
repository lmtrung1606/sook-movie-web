import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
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
      const res = await axios.post(`${import.meta.env.VITE_API_URL}/api/admin/login`, { username, password });
      // Lưu vào sessionStorage (KHÔNG phải localStorage) → tách biệt hoàn toàn với User session
      // sessionStorage sẽ bị xóa khi đóng tab/trình duyệt
      sessionStorage.setItem('adminToken', res.data.token);
      sessionStorage.setItem('adminUsername', res.data.username);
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
          <Link to="/"><img src="/logo.png" alt="SOOK Logo" className="h-8 md:h-10 object-contain hover:opacity-80 transition" /></Link>
          <div className="flex items-center justify-center gap-2 mt-2">
            <span className="w-8 h-px bg-gray-700"></span>
            <span className="text-[10px] text-gray-600 font-mono uppercase tracking-widest">Admin Panel</span>
            <span className="w-8 h-px bg-gray-700"></span>
          </div>
        </div>

        {/* Form */}
        <div className="bg-[#1a1a1a] border border-gray-800 rounded-xl p-8">
          <div className="flex items-center gap-3 mb-6">
            <span className="w-10 h-10 rounded-lg bg-[#E50914]/10 flex items-center justify-center text-xl">🔐</span>
            <div>
              <h1 className="text-white text-lg font-bold">Đăng nhập quản trị</h1>
              <p className="text-gray-600 text-xs">Chỉ dành cho quản trị viên</p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            <div>
              <label className="block text-gray-500 text-xs mb-1.5 font-medium">Tài khoản Admin</label>
              <input 
                type="text" 
                placeholder="Nhập username..." 
                className="w-full bg-[#0d0d0d] text-white px-4 py-3 rounded-lg outline-none border border-gray-800 focus:border-[#E50914] transition text-sm"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoComplete="off"
              />
            </div>
            <div>
              <label className="block text-gray-500 text-xs mb-1.5 font-medium">Mật khẩu</label>
              <input 
                type="password" 
                placeholder="Nhập password..." 
                className="w-full bg-[#0d0d0d] text-white px-4 py-3 rounded-lg outline-none border border-gray-800 focus:border-[#E50914] transition text-sm"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="off"
              />
            </div>
            <button 
              type="submit" 
              disabled={loading}
              className="bg-[#E50914] text-white font-bold py-3 rounded-lg mt-2 hover:bg-[#f6121d] transition-all disabled:opacity-50 text-sm"
            >
              {loading ? 'Đang xác thực...' : 'ĐĂNG NHẬP'}
            </button>
          </form>
        </div>

        <p className="text-center text-gray-700 text-xs mt-6">
          Phiên đăng nhập Admin sẽ tự động hết hạn sau 2 giờ
        </p>
      </div>
    </div>
  );
};

export default AdminLogin;
