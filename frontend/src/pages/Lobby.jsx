import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import apiClient from '../utils/apiClient';

const Lobby = () => {
  const navigate = useNavigate();
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchRooms = async () => {
    try {
      const res = await apiClient.get('/api/rooms');
      setRooms(res.data);
    } catch (err) {
      console.error('Lỗi tải danh sách phòng:', err);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchRooms();
    const interval = setInterval(fetchRooms, 10000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="min-h-screen bg-[#141414] text-white">
      {/* Netflix-style Header */}
      <div className="relative">
        <div className="absolute inset-0 h-[350px] bg-gradient-to-b from-[#E50914]/20 to-[#141414]"></div>
        
        <nav className="relative z-10 px-6 md:px-12 py-5 flex items-center justify-between">
          <Link to="/"><img src="/logo.png" alt="SOOK Logo" className="h-8 md:h-10 object-contain hover:opacity-80 transition" /></Link>
          <div className="flex items-center gap-4">
            <button 
              onClick={fetchRooms} 
              className="text-gray-400 hover:text-white transition text-sm font-medium flex items-center gap-1.5 bg-[#333]/50 hover:bg-[#333] px-4 py-2 rounded-[4px]"
            >
              🔄 Làm mới
            </button>
            <Link to="/" className="text-gray-400 hover:text-white font-medium text-sm transition">← Trang chủ</Link>
          </div>
        </nav>

        <div className="relative z-10 max-w-7xl mx-auto px-6 md:px-12 pt-12 pb-8">
          <h1 className="text-5xl md:text-6xl font-black mb-3 tracking-tight">
            Sảnh Chờ
          </h1>
          <p className="text-gray-400 text-lg max-w-xl">Tìm một phòng đang chiếu phim để cùng xem với mọi người hoặc tạo phòng riêng cho mình.</p>
        </div>
      </div>

      {/* Room Cards */}
      <div className="max-w-7xl mx-auto px-6 md:px-12 pb-20">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="bg-[#181818] rounded-md overflow-hidden">
                <div className="aspect-video w-full skeleton-shimmer"></div>
                <div className="p-4 space-y-3">
                  <div className="h-4 skeleton-shimmer rounded w-3/4"></div>
                  <div className="h-3 skeleton-shimmer rounded w-1/2"></div>
                  <div className="h-9 skeleton-shimmer rounded mt-2"></div>
                </div>
              </div>
            ))}
          </div>
        ) : rooms.length === 0 ? (
          <div className="text-center py-24">
            <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-[#333] flex items-center justify-center">
              <span className="text-4xl">🎬</span>
            </div>
            <h3 className="text-2xl font-bold text-white mb-2">Chưa có phòng nào đang mở</h3>
            <p className="text-gray-500 mb-8 text-lg">Hãy là người đầu tiên tạo phòng xem chung!</p>
            <Link to="/" className="bg-[#E50914] hover:bg-[#f6121d] text-white font-bold px-8 py-3 rounded-[4px] transition inline-block text-sm tracking-wide">
              CHỌN PHIM & TẠO PHÒNG
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {rooms.map((room) => (
              <div
                key={room.roomId}
                className="bg-[#181818] rounded-md overflow-hidden hover:scale-105 transition-transform duration-300 hover:shadow-2xl hover:shadow-black/50 group cursor-pointer"
                onClick={() => {
                  if (room.clientCount >= room.maxClients) return;
                  navigate(`/room/${room.roomId}?slug=${room.movieSlug}&movieName=${encodeURIComponent(room.movieName)}&moviePoster=${encodeURIComponent(room.moviePoster || '')}`);
                }}
              >
                {/* Poster */}
                <div className="relative aspect-video overflow-hidden">
                  <img
                    src={room.moviePoster 
                      ? `https://img.ophim.live/uploads/movies/${room.moviePoster}` 
                      : 'https://via.placeholder.com/400x225/1a1a1a/555?text=No+Poster'}
                    alt={room.movieName}
                    className="w-full h-full object-cover group-hover:brightness-125 transition-all duration-500"
                    onError={(e) => { e.target.src = 'https://via.placeholder.com/400x225/1a1a1a/555?text=No+Poster'; }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#181818] via-transparent to-transparent"></div>
                  
                  {/* Status Badge */}
                  <div className={`absolute top-2 left-2 px-2.5 py-1 rounded text-xs font-bold flex items-center gap-1.5 ${
                    room.clientCount >= room.maxClients 
                      ? 'bg-red-600/90 text-white' 
                      : 'bg-green-600/90 text-white'
                  }`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${room.clientCount >= room.maxClients ? 'bg-red-300' : 'bg-green-300'} animate-pulse`}></span>
                    {room.clientCount}/{room.maxClients}
                  </div>
                </div>

                {/* Info */}
                <div className="p-4">
                  <h3 className="text-white font-bold text-base line-clamp-1 mb-2 group-hover:text-[#E50914] transition">{room.movieName}</h3>
                  <div className="flex items-center gap-2 min-w-0">
                    {room.hostAvatar && (
                      <img src={room.hostAvatar} alt="host" className="w-5 h-5 rounded-full bg-gray-700 flex-shrink-0" />
                    )}
                    <span className="text-gray-500 text-xs truncate">
                      Host: <span className="text-gray-300">{room.hostName}</span>
                    </span>
                  </div>
                  
                  {room.clientCount >= room.maxClients && (
                    <div className="mt-3 text-center text-xs text-red-400 font-semibold bg-red-900/20 py-1.5 rounded">
                      Phòng đã đầy
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Lobby;
