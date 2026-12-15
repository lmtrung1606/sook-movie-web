import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import apiClient from '../utils/apiClient';
import { toast } from 'react-hot-toast';

const Register = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleRegister = async (e) => {
    e.preventDefault();
    if (password.length < 6) {
      return toast.error('Mật khẩu phải có ít nhất 6 ký tự');
    }
    setLoading(true);
    try {
      const res = await apiClient.post('/api/auth/register', { username, password });
      toast.success(res.data.message || 'Đăng ký thành công!');
      navigate('/login');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Lỗi đăng ký');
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
        <h1 className="text-white text-2xl sm:text-[32px] font-bold mb-6 sm:mb-7">Đăng ký</h1>
        <form onSubmit={handleRegister} className="flex flex-col gap-4">
          <input 
            type="text" 
            placeholder="Tên tài khoản (ít nhất 3 ký tự)" 
            className="w-full bg-[#333] text-white px-4 py-4 rounded-[4px] outline-none border border-transparent focus:border-gray-400 transition text-base"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            minLength="3"
          />
          <input 
            type="password" 
            placeholder="Mật khẩu (ít nhất 6 ký tự)" 
            className="w-full bg-[#333] text-white px-4 py-4 rounded-[4px] outline-none border border-transparent focus:border-gray-400 transition text-base"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength="6"
          />
          <button 
            type="submit" 
            disabled={loading}
            className="bg-[#E50914] text-white font-bold py-3 rounded-[4px] mt-6 hover:bg-[#f6121d] transition-all duration-200 disabled:opacity-50 text-base"
          >
            {loading ? 'Đang xử lý...' : 'Đăng Ký'}
          </button>
        </form>
        
        <div className="mt-12 text-[#8c8c8c] text-base">
          Đã có tài khoản? <Link to="/login" className="text-white hover:underline font-medium">Đăng nhập.</Link>
        </div>
        
        <p className="text-[#8c8c8c] text-xs mt-4 leading-relaxed">
          Bằng việc đăng ký, bạn đồng ý với điều khoản sử dụng của nền tảng Sook Movie.
        </p>
      </div>
    </div>
  );
};

export default Register;
