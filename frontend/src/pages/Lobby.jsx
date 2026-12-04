import React, { useState, useEffect, useContext, useCallback, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import apiClient from '../utils/apiClient';
import socket from '../services/socket';
import { AuthContext } from '../context/AuthContext';
import { getMovieImageUrl } from '../utils/imageHelper';

const Lobby = () => {
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchQueryRef = useRef(searchQuery);
  searchQueryRef.current = searchQuery;

  const fetchRooms = useCallback(async (query = searchQueryRef.current, isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    try {
      const res = await apiClient.get('/api/rooms', {
        params: query ? { search: query } : {}
      });
      setRooms(res.data);
    } catch (err) {
      console.error('Lỗi lấy danh sách phòng:', err);
    } finally {
      setLoading(false);
      if (isManualRefresh) setRefreshing(false);
    }
  }, [user?.id]);

  // Fetch lần đầu khi vào Sảnh chờ (hoặc khi đổi trạng thái đăng nhập) — REQ-OPT-003
  useEffect(() => {
    fetchRooms(searchQueryRef.current);
  }, [fetchRooms]);

  // Đăng ký kênh Socket 'lobby' để nhận cập nhật tức thì mà tốn 0 request khi không có thay đổi — REQ-OPT-004
  useEffect(() => {
    socket.connect();

    const joinLobby = () => {
      socket.emit('join-lobby');
    };

    if (socket.connected) {
      joinLobby();
    }

    const handleLobbyUpdated = () => {
      if (!document.hidden) {
        fetchRooms(searchQueryRef.current);
      }
    };

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        fetchRooms(searchQueryRef.current);
      }
    };

    socket.on('connect', joinLobby);
    socket.on('lobby-updated', handleLobbyUpdated);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      socket.off('connect', joinLobby);
      socket.off('lobby-updated', handleLobbyUpdated);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      socket.emit('leave-lobby');
      socket.disconnect();
    };
  }, [fetchRooms]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchRooms(searchQuery, true);
  };

  return (
    <div className="min-h-screen bg-[#141414] text-white font-sans flex flex-col">
      {/* Header */}
      <header className="bg-[#181818] border-b border-gray-800 px-6 py-4 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center gap-4">
          <Link to="/">
            <img src="/logo.png" alt="SOOK Logo" className="h-8 md:h-10 object-contain hover:opacity-80 transition" />
          </Link>
          <span className="text-gray-400 text-sm hidden sm:inline">|</span>
          <h1 className="text-lg font-bold text-white tracking-wide hidden sm:inline">Sảnh Chờ Xem Chung</h1>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="bg-[#E50914] hover:bg-red-700 text-white font-semibold px-4 py-2 rounded-full text-sm transition flex items-center gap-1.5"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Tạo phòng mới
          </Link>
          <Link to="/" className="text-gray-400 hover:text-white text-sm transition px-2 py-1">
            Trang chủ
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-6 py-8">
        {/* Search / Filter Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl font-black text-white">Các phòng đang mở</h2>
            <p className="text-gray-400 text-sm mt-0.5">Chọn một phòng để cùng thưởng thức phim với mọi người!</p>
          </div>
          <form onSubmit={handleSearch} className="flex w-full sm:w-auto items-center gap-2">
            <input
              type="text"
              placeholder="Tìm theo tên phòng hoặc tên phim..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-[#242424] border border-gray-700 text-white text-sm rounded-full px-4 py-2 outline-none focus:border-[#E50914] w-full sm:w-72 transition"
            />
            <button
              type="submit"
              className="bg-gray-800 hover:bg-gray-700 text-white text-sm px-4 py-2 rounded-full transition font-semibold"
            >
              Tìm
            </button>
            <button
              type="button"
              onClick={() => fetchRooms(searchQuery, true)}
              disabled={refreshing}
              title="Làm mới danh sách phòng"
              className="bg-[#242424] hover:bg-gray-800 border border-gray-700 text-gray-300 hover:text-white text-sm px-3.5 py-2 rounded-full transition flex items-center gap-1.5 disabled:opacity-50"
            >
              <svg className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span className="hidden md:inline">Làm mới</span>
            </button>
          </form>
        </div>

        {/* Room Grid */}
        {loading ? (
          <div className="flex justify-center items-center py-24 text-gray-500 text-base">
            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-[#E50914] mr-3"></div>
            Đang tải danh sách phòng...
          </div>
        ) : rooms.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="text-5xl mb-4">🎬</div>
            <h3 className="text-xl font-bold text-white mb-2">Hiện chưa có phòng nào đang mở</h3>
            <p className="text-gray-400 text-sm max-w-md mb-6">
              Hãy là người đầu tiên tạo phòng xem chung và chia sẻ cùng bạn bè ngay bây giờ!
            </p>
            <Link
              to="/"
              className="bg-[#E50914] hover:bg-red-700 text-white font-bold px-6 py-2.5 rounded-full text-sm transition"
            >
              Khám phá phim &amp; Tạo phòng
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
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
                    src={getMovieImageUrl(room.moviePoster, 'https://via.placeholder.com/400x225/1a1a1a/555?text=No+Poster')}
                    alt={room.movieName}
                    className="w-full h-full object-cover group-hover:brightness-125 transition-all duration-500"
                    onError={(e) => { e.target.src = 'https://via.placeholder.com/400x225/1a1a1a/555?text=No+Poster'; }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#181818] via-transparent to-transparent"></div>

                  {/* Status Badge */}
                  <div className={`absolute top-2 left-2 px-2.5 py-1 rounded text-xs font-bold flex items-center gap-1.5 ${room.clientCount >= room.maxClients
                    ? 'bg-red-600/90 text-white'
                    : 'bg-green-600/90 text-white'
                    }`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${room.clientCount >= room.maxClients ? 'bg-red-300' : 'bg-green-300'} animate-pulse`}></span>
                    {room.clientCount}/{room.maxClients}
                  </div>

                  {room.isPrivate && (
                    <div className="absolute top-2 right-2 bg-black/70 p-1.5 rounded-full text-[#E50914] border border-gray-700 shadow-md">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                    </div>
                  )}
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
      </main>
    </div>
  );
};

export default Lobby;
