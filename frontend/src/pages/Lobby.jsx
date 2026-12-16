import React, { useState, useEffect, useContext, useCallback, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import apiClient from '../utils/apiClient';
import socket from '../services/socket';
import { AuthContext } from '../context/AuthContext';
import { getMovieImageUrl } from '../utils/imageHelper';
import { useSeasonalTheme } from '../context/SeasonalThemeContext';
import { SookSeasonalWordmark } from '../components/seasonal/SeasonalIcons';
import SeasonalEditorialPill from '../components/seasonal/SeasonalEditorialPill';
import SeasonalHeaderGarland from '../components/seasonal/SeasonalHeaderGarland';

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Chọn phim yêu thích',
    desc: 'Duyệt kho phim trên Trang chủ và mở trang chi tiết bộ phim bạn muốn xem.',
  },
  {
    step: '02',
    title: 'Mở phòng chiếu riêng',
    desc: 'Bấm "Xem chung", tùy chọn phòng Công khai hoặc đặt Mật khẩu riêng tư.',
  },
  {
    step: '03',
    title: 'Đồng bộ từng khung hình',
    desc: 'Chia sẻ link cho bạn bè — tự động khớp Play/Pause/Tua, Chat & AI Thuyết Minh.',
  },
];

const Lobby = () => {
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const { effectiveTheme, themeMeta } = useSeasonalTheme();
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const searchQueryRef = useRef(searchQuery);
  searchQueryRef.current = searchQuery;

  const fetchRooms = useCallback(
    async (query = searchQueryRef.current, isManualRefresh = false) => {
      if (isManualRefresh) setRefreshing(true);
      try {
        const trimmed = String(query || '').trim();
        const res = await apiClient.get('/api/rooms', {
          params: trimmed ? { search: trimmed } : {},
        });
        setRooms(Array.isArray(res.data) ? res.data : []);
        setAppliedQuery(trimmed);
      } catch (err) {
        console.error('Lỗi lấy danh sách phòng:', err);
      } finally {
        setLoading(false);
        if (isManualRefresh) setRefreshing(false);
      }
    },
    [user?.id]
  );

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

  const handleClearSearch = () => {
    setSearchQuery('');
    searchQueryRef.current = '';
    fetchRooms('', true);
  };

  return (
    <div className="min-h-screen bg-[#141414] text-white font-sans flex flex-col">
      {/* Sticky Netflix Glass Header */}
      <header className="relative bg-[#141414]/95 backdrop-blur-md border-b border-white/[0.08] px-4 md:px-8 py-4 flex items-center justify-between sticky top-0 z-50">
        {effectiveTheme !== 'none' && themeMeta.hairlineClass && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r ${themeMeta.hairlineClass}`}
          />
        )}
        <SeasonalHeaderGarland />
        <div className="flex items-center gap-3.5">
          <Link to="/" className="font-black text-[#E50914] tracking-wider hover:opacity-90 transition flex items-center">
            <SookSeasonalWordmark theme={effectiveTheme} />
          </Link>
          <span className="h-4 w-[1px] bg-white/15 hidden sm:inline-block" />
          <h1 className="text-sm md:text-base font-bold text-neutral-200 tracking-tight hidden sm:inline">
            Sảnh Chờ Xem Chung
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/"
            className="bg-[#E50914] hover:bg-[#f40612] text-white font-bold px-4 py-2 rounded-md text-xs md:text-sm transition shadow-lg shadow-[#E50914]/20 flex items-center gap-1.5"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.2}
                d="M12 4v16m8-8H4"
              />
            </svg>
            <span>Tạo phòng mới</span>
          </Link>
          <Link
            to="/"
            className="text-neutral-300 hover:text-white bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs md:text-sm font-semibold transition px-3.5 py-2 rounded-md"
          >
            Trang chủ
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-8 pt-9 pb-8 md:py-10 flex flex-col">
        {/* Cinema Command Bar: Title + Live Badge + Integrated Search & Refresh */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-7 mb-8 border-b border-white/[0.07]">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="w-1 h-6 bg-[#E50914] rounded-full shrink-0" />
              <h2 className="text-xl md:text-2xl font-black tracking-tight text-white">
                Các phòng đang mở
              </h2>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/[0.05] border border-white/[0.1] text-neutral-300">
                <span className="w-1.5 h-1.5 rounded-full bg-[#46d369] animate-pulse" />
                {loading ? 'Đang đồng bộ...' : `${rooms.length} phòng trực tuyến`}
              </span>
            </div>
            <p className="text-neutral-400 text-xs md:text-sm mt-1.5 pl-4">
              Tham gia phòng chiếu công khai hoặc nhập đúng mã phòng riêng tư để vào xem cùng bạn bè.
            </p>
            {effectiveTheme !== 'none' && (
              <div className="mt-2.5 pl-4">
                <SeasonalEditorialPill variant="lobby" />
              </div>
            )}
          </div>

          {/* Integrated Search & Refresh Bar */}
          <form
            onSubmit={handleSearch}
            className="flex flex-col sm:flex-row w-full lg:w-auto items-stretch sm:items-center gap-2.5"
          >
            <div className="flex items-center bg-[#181818] border border-white/[0.12] hover:border-white/25 focus-within:border-white/50 rounded-lg pl-3.5 pr-1.5 py-1 transition w-full sm:w-80">
              <svg
                className="w-4 h-4 text-neutral-400 shrink-0 mr-2"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              <input
                type="text"
                placeholder="Nhập mã phòng hoặc tên phim..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-transparent text-white text-base sm:text-sm outline-none flex-1 min-w-0 placeholder-neutral-500 py-1.5"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  aria-label="Xóa từ khóa"
                  className="text-neutral-400 hover:text-white p-1 mr-1 transition cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
              <button
                type="submit"
                className="bg-white hover:bg-neutral-200 text-[#141414] text-xs font-bold px-3.5 py-1.5 rounded-md transition shrink-0 cursor-pointer"
              >
                Tìm
              </button>
            </div>

            <button
              type="button"
              onClick={() => fetchRooms(searchQuery, true)}
              disabled={refreshing}
              title="Làm mới danh sách phòng"
              className="bg-[#181818] hover:bg-[#242424] border border-white/[0.12] hover:border-white/25 text-neutral-200 hover:text-white text-xs md:text-sm font-semibold px-3.5 py-2.5 rounded-lg transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer shrink-0"
            >
              <svg
                className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
              <span>Làm mới</span>
            </button>
          </form>
        </div>

        {/* Center Content: Skeleton / Cinema Spotlight Empty State / Active Room Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="bg-[#181818] border border-white/[0.06] rounded-xl overflow-hidden"
              >
                <div className="aspect-video w-full skeleton-shimmer" />
                <div className="p-4 space-y-2.5">
                  <div className="h-4 w-3/4 rounded skeleton-shimmer" />
                  <div className="h-3 w-1/2 rounded skeleton-shimmer" />
                </div>
              </div>
            ))}
          </div>
        ) : rooms.length === 0 ? (
          <div className="flex-1 flex items-center justify-center py-4 md:py-8">
            <div className="relative w-full max-w-3xl overflow-hidden rounded-2xl bg-gradient-to-b from-[#1c1c1c] to-[#151515] border border-white/[0.08] px-6 py-10 md:px-12 md:py-12 text-center shadow-2xl">
              {/* Subtle Netflix Red Ambient Spotlight */}
              <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-96 h-44 bg-[#E50914]/15 blur-3xl rounded-full" />
              <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent" />

              {/* Monochrome Vector Cinema Screen Emblem (replaces Windows cartoon emoji) */}
              <div className="relative mx-auto mb-5 w-16 h-16 rounded-2xl bg-white/[0.04] border border-white/[0.1] flex items-center justify-center shadow-inner">
                <svg
                  className="w-8 h-8 text-neutral-100"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect width="20" height="14" x="2" y="3" rx="2.5" />
                  <path d="m10 7.5 5 2.5-5 2.5V7.5Z" fill="#E50914" stroke="#E50914" />
                  <path d="M8 21h8" />
                  <path d="M12 17v4" />
                </svg>
              </div>

              {appliedQuery ? (
                <>
                  <h3 className="relative text-lg md:text-2xl font-extrabold text-white tracking-tight mb-2">
                    Không tìm thấy phòng chiếu phù hợp
                  </h3>
                  <p className="relative text-neutral-400 text-xs md:text-sm max-w-md mx-auto mb-7 leading-relaxed">
                    Không có phòng đang mở nào khớp với từ khóa{' '}
                    <span className="text-white font-semibold">“{appliedQuery}”</span>. Hãy kiểm tra lại mã phòng riêng tư hoặc xem tất cả các phòng hiện có.
                  </p>
                  <div className="relative flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={handleClearSearch}
                      className="bg-white hover:bg-neutral-200 text-[#141414] font-bold px-6 py-2.5 rounded-md text-xs md:text-sm transition shadow-md cursor-pointer"
                    >
                      Xem tất cả phòng
                    </button>
                    <Link
                      to="/"
                      className="bg-white/[0.08] hover:bg-white/[0.14] text-white border border-white/[0.12] font-semibold px-5 py-2.5 rounded-md text-xs md:text-sm transition"
                    >
                      Về Trang chủ tạo phòng
                    </Link>
                  </div>
                </>
              ) : (
                <>
                  <h3 className="relative text-lg md:text-2xl font-extrabold text-white tracking-tight mb-2">
                    Hiện chưa có phòng chiếu nào đang mở
                  </h3>
                  <p className="relative text-neutral-400 text-xs md:text-sm max-w-lg mx-auto mb-7 leading-relaxed">
                    Hãy là người đầu tiên mở rạp xem chung trực tuyến — thưởng thức phim đồng bộ mượt mà và trò chuyện trực tiếp cùng bạn bè ngay bây giờ.
                  </p>

                  <div className="relative flex flex-wrap items-center justify-center gap-3">
                    <Link
                      to="/"
                      className="bg-white hover:bg-neutral-200 text-[#141414] font-bold px-7 py-2.5 rounded-md text-xs md:text-sm transition shadow-lg inline-flex items-center gap-2"
                    >
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                      <span>Khám phá phim &amp; Tạo phòng</span>
                    </Link>
                  </div>

                  {/* 3-Step Co-Watching Guide Strip */}
                  <div className="relative grid grid-cols-1 sm:grid-cols-3 gap-3 mt-9 pt-7 border-t border-white/[0.07] text-left">
                    {HOW_IT_WORKS_STEPS.map((item) => (
                      <div
                        key={item.step}
                        className="rounded-xl bg-black/35 border border-white/[0.06] p-3.5"
                      >
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="text-[10px] font-mono font-extrabold tracking-wider px-1.5 py-0.5 rounded bg-[#E50914]/20 text-[#ff6b72] border border-[#E50914]/30">
                            {item.step}
                          </span>
                          <span className="text-xs font-bold text-neutral-100">
                            {item.title}
                          </span>
                        </div>
                        <p className="text-[11px] text-neutral-400 leading-relaxed">
                          {item.desc}
                        </p>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {rooms.map((room) => {
              const isFull = room.clientCount >= room.maxClients;
              return (
                <div
                  key={room.roomId}
                  className={`bg-[#181818] border border-white/[0.08] rounded-xl overflow-hidden transition-all duration-300 group ${
                    isFull
                      ? 'opacity-75 cursor-not-allowed'
                      : 'hover:-translate-y-1 hover:border-white/25 hover:shadow-2xl hover:shadow-black/70 cursor-pointer'
                  }`}
                  onClick={() => {
                    if (isFull) return;
                    navigate(
                      `/room/${room.roomId}?slug=${room.movieSlug}&movieName=${encodeURIComponent(
                        room.movieName
                      )}&moviePoster=${encodeURIComponent(room.moviePoster || '')}`
                    );
                  }}
                >
                  {/* Poster 16:9 */}
                  <div className="relative aspect-video overflow-hidden bg-[#111111]">
                    <img
                      src={getMovieImageUrl(
                        room.moviePoster,
                        'https://via.placeholder.com/400x225/1a1a1a/555?text=No+Poster'
                      )}
                      alt={room.movieName}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      onError={(e) => {
                        e.target.src =
                          'https://via.placeholder.com/400x225/1a1a1a/555?text=No+Poster';
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#181818] via-black/20 to-transparent" />

                    {/* Hover Play Overlay */}
                    {!isFull && (
                      <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                        <span className="bg-white text-[#141414] font-bold text-xs px-4 py-2 rounded-full shadow-lg inline-flex items-center gap-1.5 transform scale-95 group-hover:scale-100 transition-transform">
                          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M8 5v14l11-7z" />
                          </svg>
                          <span>Tham gia phòng</span>
                        </span>
                      </div>
                    )}

                    {/* Viewer Count Glass Badge */}
                    <div
                      className={`absolute top-2.5 left-2.5 px-2.5 py-1 rounded-md text-[11px] font-bold backdrop-blur-md border flex items-center gap-1.5 ${
                        isFull
                          ? 'bg-[#E50914]/90 border-[#E50914] text-white'
                          : 'bg-black/75 border-white/15 text-white'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isFull ? 'bg-red-200' : 'bg-[#46d369] animate-pulse'
                        }`}
                      />
                      <span>
                        {room.clientCount}/{room.maxClients}
                      </span>
                    </div>

                    {/* Room ID & Private Lock */}
                    <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                      <span className="bg-black/75 backdrop-blur-md border border-white/15 text-neutral-300 font-mono text-[10px] px-2 py-0.5 rounded">
                        #{room.roomId}
                      </span>
                      {room.isPrivate && (
                        <div
                          className="bg-black/80 backdrop-blur-md p-1.5 rounded-md text-[#E50914] border border-white/15 shadow-md"
                          title="Phòng riêng tư có mật khẩu"
                        >
                          <svg
                            className="w-3.5 h-3.5"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                            />
                          </svg>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Info */}
                  <div className="p-4">
                    <h3 className="text-white font-bold text-sm md:text-base line-clamp-1 mb-2.5 group-hover:text-neutral-200 transition">
                      {room.movieName}
                    </h3>
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        {room.hostAvatar ? (
                          <img
                            src={room.hostAvatar}
                            alt="host"
                            className="w-5 h-5 rounded-full bg-neutral-800 border border-white/15 shrink-0"
                          />
                        ) : (
                          <span className="w-5 h-5 rounded-full bg-white/10 text-[10px] font-bold flex items-center justify-center shrink-0">
                            {(room.hostName || 'H')[0].toUpperCase()}
                          </span>
                        )}
                        <span className="text-neutral-400 text-xs truncate">
                          Host: <span className="text-neutral-200 font-medium">{room.hostName}</span>
                        </span>
                      </div>

                      {isFull && (
                        <span className="text-[11px] text-[#ff6b72] font-semibold bg-[#E50914]/15 border border-[#E50914]/30 px-2 py-0.5 rounded shrink-0">
                          Đã đầy
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};

export default Lobby;
