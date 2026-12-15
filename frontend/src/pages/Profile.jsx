import React, { useState, useContext, useEffect } from 'react';
import { AuthContext } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import apiClient from '../utils/apiClient';
import { toast } from 'react-hot-toast';

const AVATAR_STYLES = ['avataaars', 'bottts', 'adventurer', 'fun-emoji', 'micah'];

const Profile = () => {
  const { user, updateProfile } = useContext(AuthContext);
  const navigate = useNavigate();
  
  const [displayName, setDisplayName] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState('');
  const [avatars, setAvatars] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    setDisplayName(user.displayName || user.username);
    setSelectedAvatar(user.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.username}`);
    generateAvatars();
  }, [user, navigate]);

  const generateAvatars = () => {
    const newAvatars = [];
    for (let i = 0; i < 15; i++) {
      const style = AVATAR_STYLES[Math.floor(Math.random() * AVATAR_STYLES.length)];
      const seed = Math.random().toString(36).substring(7);
      newAvatars.push(`https://api.dicebear.com/7.x/${style}/svg?seed=${seed}`);
    }
    if (user?.avatarUrl && !newAvatars.includes(user.avatarUrl)) {
      newAvatars.unshift(user.avatarUrl);
    }
    setAvatars(newAvatars);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiClient.put('/api/users/profile', 
        { displayName, avatarUrl: selectedAvatar }
      );
      updateProfile(res.data);
      toast.success('Cập nhật hồ sơ thành công!');
      navigate('/');
    } catch (err) {
      toast.error('Lỗi cập nhật hồ sơ');
    }
    setLoading(false);
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-[#141414] text-white">
      {/* Navbar */}
      <nav className="bg-[#141414] border-b border-gray-800 px-6 md:px-12 py-5 flex items-center justify-between">
        <Link to="/"><img src="/logo.png" alt="SOOK Logo" className="h-8 md:h-10 object-contain hover:opacity-80 transition" /></Link>
        <Link to="/" className="text-gray-400 hover:text-white text-sm font-medium transition flex items-center gap-1.5">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Trang chủ
        </Link>
      </nav>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 md:px-12 py-6 sm:py-10 pb-safe">
        <h1 className="text-2xl sm:text-4xl md:text-[48px] font-light mb-1 leading-tight">Chỉnh sửa hồ sơ</h1>
        <p className="text-gray-500 mb-6 sm:mb-10 text-sm sm:text-lg">Tùy chỉnh ảnh đại diện và tên hiển thị</p>
        
        <form onSubmit={handleSave}>
          <div className="flex flex-col md:flex-row gap-6 sm:gap-8 border-t border-b border-gray-700 py-6 sm:py-8">
            {/* Current Avatar Preview */}
            <div className="flex flex-col items-center gap-3 sm:gap-4 md:w-[200px] flex-shrink-0">
              <img 
                src={selectedAvatar} 
                alt="Avatar" 
                className="w-32 h-32 sm:w-[180px] sm:h-[180px] rounded-md bg-[#333] shadow-lg"
              />
              <span className="text-gray-400 text-sm">Ảnh đại diện hiện tại</span>
            </div>

            {/* Edit Section */}
            <div className="flex-1">
              {/* Display Name */}
              <div className="mb-8">
                <input 
                  type="text" 
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full bg-[#666] text-white px-4 py-3 rounded-[4px] outline-none text-xl font-medium focus:bg-[#555] transition"
                  required
                />
                <p className="text-gray-500 text-xs mt-2">Tên đăng nhập: <span className="text-gray-400">{user.username}</span> (không thể thay đổi)</p>
              </div>

              {/* Avatar Grid */}
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-white text-lg font-medium">Chọn ảnh đại diện</h3>
                <button 
                  type="button" 
                  onClick={generateAvatars} 
                  className="text-sm bg-[#333] hover:bg-[#444] text-white px-4 py-2 rounded transition flex items-center gap-1.5"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  Tạo mới
                </button>
              </div>
              
              <div className="grid grid-cols-5 sm:grid-cols-8 gap-2">
                {avatars.map((url, idx) => (
                  <img 
                    key={idx} 
                    src={url} 
                    alt={`Avatar ${idx}`}
                    className={`w-full aspect-square rounded cursor-pointer transition-all duration-200 bg-[#333] border-2 ${
                      selectedAvatar === url 
                        ? 'border-white scale-110 shadow-lg shadow-white/20' 
                        : 'border-transparent opacity-50 hover:opacity-100 hover:border-gray-500'
                    }`}
                    onClick={() => setSelectedAvatar(url)}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3 mt-6 sm:mt-8 justify-end">
            <button 
              type="submit" 
              disabled={loading}
              className="flex-1 sm:flex-initial bg-white hover:bg-[#E50914] text-[#141414] hover:text-white font-bold py-2.5 sm:py-2 px-6 sm:px-10 rounded-[4px] transition-all duration-200 disabled:opacity-50 text-sm tracking-wide cursor-pointer"
            >
              {loading ? 'Đang lưu...' : 'LƯU'}
            </button>
            <button 
              type="button" 
              onClick={() => navigate('/')}
              className="flex-1 sm:flex-initial bg-transparent border border-gray-500 hover:border-white text-gray-400 hover:text-white font-bold py-2.5 sm:py-2 px-6 sm:px-10 rounded-[4px] transition text-sm tracking-wide cursor-pointer"
            >
              HỦY
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Profile;
