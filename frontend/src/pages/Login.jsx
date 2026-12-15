import React, { useState, useContext } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import apiClient from '../utils/apiClient';
import { AuthContext } from '../context/AuthContext';
import { toast } from 'react-hot-toast';

const Login = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const { login } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname
    ? location.state.from.pathname + (location.state.from.search || '')
    : '/';

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiClient.post('/api/auth/login', { username, password, rememberMe });
      login(res.data.user, res.data.token);
      toast.success('Đăng nhập thành công!');
      navigate(from, { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Lỗi đăng nhập');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-[#141414] flex items-center justify-center px-4 relative overflow-hidden">
      {/* Background cinematic */}
      <div className="absolute inset-0 bg-[url('https://assets.nflxext.com/ffe/siteui/vlv3/a73c4363-1dcd-4719-b3b1-3725418fd91d/fe1147dd-78be-44aa-a0e5-2d2994305a13/VN-vi-20231016-popsignuptwoweeks-perspective_alpha_website_large.jpg')] bg-cover bg-center"></div>
      <div className="absolute inset-0 bg-black/65"></div>

      {/* Logo */}
      <Link to="/" className="absolute top-5 left-5 sm:top-6 sm:left-8 z-20"><img src="/logo.png" alt="SOOK Logo" className="h-8 sm:h-10 md:h-12 object-contain hover:opacity-80 transition" /></Link>

      {/* Form */}
      <div className="bg-black/75 backdrop-blur-sm px-6 py-9 sm:p-12 md:p-16 mt-12 sm:mt-0 rounded-lg w-full max-w-[450px] z-10 shadow-2xl">
        <h1 className="text-white text-2xl sm:text-[32px] font-bold mb-6 sm:mb-7">Đăng nhập</h1>
        <form onSubmit={handleLogin} className="flex flex-col gap-4">
          <div className="relative">
            <input
              type="text"
              placeholder="Tên tài khoản"
              className="w-full bg-[#333] text-white px-4 py-4 rounded-[4px] outline-none border border-transparent focus:border-gray-400 transition text-base"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>
          <div className="relative">
            <input
              type="password"
              placeholder="Mật khẩu"
              className="w-full bg-[#333] text-white px-4 py-4 rounded-[4px] outline-none border border-transparent focus:border-gray-400 transition text-base"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <div className="flex items-center gap-2 mt-2">
            <input
              type="checkbox"
              id="rememberMe"
              className="w-4 h-4 accent-[#E50914] cursor-pointer"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
            />
            <label htmlFor="rememberMe" className="text-[#8c8c8c] text-sm cursor-pointer hover:text-white transition">
              Ghi nhớ đăng nhập
            </label>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="bg-[#E50914] text-white font-bold py-3 rounded-[4px] mt-6 hover:bg-[#f6121d] transition-all duration-200 disabled:opacity-50 text-base"
          >
            {loading ? 'Đang xử lý...' : 'Đăng Nhập'}
          </button>
        </form>

        <div className="mt-12 text-[#8c8c8c] text-base">
          Bạn mới tham gia Sook? <Link to="/register" className="text-white hover:underline font-medium">Đăng ký ngay.</Link>
        </div>

        <p className="text-[#8c8c8c] text-xs mt-4 leading-relaxed">
          Trang này được bảo vệ bởi hệ thống xác thực JWT Token để đảm bảo an toàn cho tài khoản của bạn.
        </p>
      </div>
    </div>
  );
};

export default Login;
