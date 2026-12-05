import React, { useEffect, useState, useContext, useRef } from 'react';
import { useParams, useSearchParams, Navigate, useLocation, Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import socket from '../services/socket';
import VideoPlayer from '../components/VideoPlayer';
import ChatBox from '../components/ChatBox';
import { AuthContext } from '../context/AuthContext';
import { toast } from 'react-hot-toast';
import { classifyServerAudioType, findMatchingEpisodeIndex } from '../utils/audioHelper';
import { extractEpisodeNumber } from '../utils/srtParser';
import AIVoiceoverPanel from '../components/AIVoiceoverPanel';

const Room = () => {
  const { user, logout } = useContext(AuthContext);
  const location = useLocation();
  const navigate = useNavigate();
  const { roomId } = useParams();
  const [searchParams] = useSearchParams();
  const slug = searchParams.get('slug');
  const movieName = searchParams.get('movieName') || '';
  const moviePoster = searchParams.get('moviePoster') || '';
  // Read sensitive data from state instead of URL to prevent leakage
  const isPrivateInitial = location.state?.isPrivate || false;
  const roomPasswordInitial = location.state?.roomPassword || '';
  const movieCategoriesInitial = location.state?.movieCategories || [];
  const movieCountryInitial = location.state?.movieCountry || [];

  const [videoUrl, setVideoUrl] = useState('');
  const [movieData, setMovieData] = useState(null);
  const [omdbImdbId, setOmdbImdbId] = useState('');
  const [remoteDubSyncEvent, setRemoteDubSyncEvent] = useState(null);
  const [servers, setServers] = useState([]);
  const [episodes, setEpisodes] = useState([]);
  const [currentEpIndex, setCurrentEpIndex] = useState(0);
  const [currentServerIndex, setCurrentServerIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isHost, setIsHost] = useState(false);
  const [usersInRoom, setUsersInRoom] = useState({ clients: [], hostId: null });
  const roomVideoRef = useRef(null);
  const pendingSeekTimeRef = useRef(0);
  const joinedSyncRef = useRef({ synced: false, epIndex: 0, serverIndex: 0 });

  // Password form state
  const [needPassword, setNeedPassword] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');

  // Chống join 2 lần (React StrictMode gọi useEffect 2 lần)
  const hasJoined = useRef(false);

  const attemptJoinRoom = (password) => {
    socket.emit('join-room', {
      roomId,
      password: password || roomPasswordInitial,
      username: user?.username,
      displayName: user?.displayName || user?.username,
      avatarUrl: user?.avatarUrl,
      movieName,
      movieSlug: slug,
      moviePoster,
      movieCategories: movieCategoriesInitial,
      movieCountry: movieCountryInitial,
      isPrivate: isPrivateInitial,
      roomPassword: roomPasswordInitial
    }, (response) => {
      if (!response.success) {
        if (response.needPassword) {
          setNeedPassword(true);
          setLoading(false);
        } else {
          setError(response.message);
          setLoading(false);
        }
        return;
      }
      setIsHost(response.isHost);

      // Khôi phục lại đúng nguồn phát và tập phim phòng đang chiếu (nếu có)
      const syncedEpIdx =
        response.currentEpIndex !== undefined && response.currentEpIndex !== null
          ? response.currentEpIndex
          : 0;
      const syncedSrvIdx =
        response.currentServerIndex !== undefined && response.currentServerIndex !== null
          ? response.currentServerIndex
          : 0;
      joinedSyncRef.current = { synced: true, epIndex: syncedEpIdx, serverIndex: syncedSrvIdx };
      setCurrentServerIndex(syncedSrvIdx);
      setCurrentEpIndex(syncedEpIdx);
      if (response.aiDubbing) {
        setRemoteDubSyncEvent({
          enabled: Boolean(response.aiDubbing.enabled),
          offset: Number(response.aiDubbing.offset) || 0,
          seq: Date.now(),
        });
      }

      setNeedPassword(false);
      setLoading(false);
    });
  };

  useEffect(() => {
    socket.connect();

    const onConnect = () => {
      if (!hasJoined.current) {
        hasJoined.current = true;
        attemptJoinRoom();
      } else {
        // Reconnect sau khi bị ngắt
        attemptJoinRoom(passwordInput);
      }
    };
    socket.on('connect', onConnect);

    // Xử lý lỗi kết nối socket (CORS, network, server down)
    const onConnectError = (err) => {
      console.error('Socket connect error:', err.message);
      if (!hasJoined.current) {
        setError('Không thể kết nối đến server. Vui lòng thử lại sau.');
        setLoading(false);
      }
    };
    socket.on('connect_error', onConnectError);

    // Timeout: nếu sau 20s vẫn chưa connect được
    const connectTimeout = setTimeout(() => {
      if (!socket.connected && !hasJoined.current) {
        setError('Kết nối đến server quá lâu. Vui lòng tải lại trang.');
        setLoading(false);
      }
    }, 20000);

    // Nếu socket đã kết nối sẵn từ trước
    if (socket.connected && !hasJoined.current) {
      hasJoined.current = true;
      attemptJoinRoom();
    }

    // === Định nghĩa tất cả handlers ===
    const netflixStyle = {
      background: '#2b2b2b',
      color: '#fff',
      fontSize: '14px',
      fontWeight: '500',
      borderRadius: '4px',
      borderLeft: '4px solid #E50914',
      boxShadow: '0 10px 25px rgba(0,0,0,0.5)'
    };

    const onUserJoined = () => { };
    const onUserLeft = () => { };

    const onChangeEpisode = (epIndex) => {
      setCurrentEpIndex(epIndex);
    };

    const onNotification = (data) => {
      const { type, message } = data;

      switch (type) {
        case 'join':
          toast(message, { duration: 3000, style: netflixStyle });
          break;
        case 'leave':
          toast(message, { duration: 3000, style: { ...netflixStyle, borderLeft: '4px solid #666' } });
          break;
        case 'control':
          toast(message, { duration: 2500, style: netflixStyle });
          break;
        case 'buffering':
          // Dùng toastId cố định để các toast buffering liên tiếp thay thế nhau
          // thay vì xếp chồng thành một hàng dài
          toast(message, {
            id: 'buffering-notification',
            duration: 3000,
            style: { ...netflixStyle, borderLeft: '4px solid #f5c518' }
          });
          break;
        case 'host':
          toast(message, { duration: 4000, style: { ...netflixStyle, borderLeft: '4px solid #E50914' } });
          break;
        default:
          toast(message, { style: netflixStyle });
      }
    };

    const onHostChanged = (data) => {
      if (data.newHostId === socket.id) {
        setIsHost(true);
      } else {
        setIsHost(false);
      }
    };

    const onRoomUsersUpdate = (data) => {
      setUsersInRoom(data);
    };

    // === Đăng ký listeners (named functions để cleanup chính xác) ===
    socket.on('user-joined', onUserJoined);
    socket.on('user-left', onUserLeft);
    socket.on('change-episode', onChangeEpisode);
    
    const onChangeServer = (payload) => {
      if (payload !== null && typeof payload === 'object') {
        const nextServerIdx = Number(payload.serverIndex) || 0;
        const nextEpIdx = typeof payload.epIndex === 'number' ? payload.epIndex : 0;
        const nextTime = Number(payload.currentTime) || 0;
        pendingSeekTimeRef.current = nextTime;
        setCurrentServerIndex(nextServerIdx);
        setCurrentEpIndex(nextEpIdx);
      } else {
        setCurrentServerIndex(Number(payload) || 0);
        setCurrentEpIndex(0);
      }
    };
    socket.on('change-server', onChangeServer);

    const onSyncAiDubbing = (dubState) => {
      if (!dubState || typeof dubState !== 'object') return;
      const offsetVal = Number(dubState.offset) || 0;
      setRemoteDubSyncEvent({
        enabled: Boolean(dubState.enabled),
        offset: offsetVal,
        seq: Date.now(),
      });
      if (dubState.updatedBy) {
        toast(
          `${dubState.updatedBy} đã ${dubState.enabled ? 'bật' : 'tắt'} AI Thuyết Minh (${
            offsetVal > 0 ? `+${offsetVal.toFixed(1)}` : offsetVal.toFixed(1)
          }s)`,
          { id: 'ai-dub-sync-toast', duration: 2500, style: netflixStyle }
        );
      }
    };
    socket.on('sync-ai-dubbing', onSyncAiDubbing);

    // Xử lý khi Admin force close phòng
    const onRoomClosed = (data) => {
      toast(data.message || 'Phòng đã bị đóng', { duration: 4000, style: netflixStyle });
      setTimeout(() => {
        window.location.href = '/';
      }, 3000);
    };
    socket.on('room-closed', onRoomClosed);
    socket.on('notification', onNotification);
    socket.on('host-changed', onHostChanged);
    socket.on('room-users-update', onRoomUsersUpdate);

    // Fetch phim
    if (slug) {
      const fetchMovieDetail = async () => {
        try {
          const res = await axios.get(`https://phimapi.com/v1/api/phim/${slug}`);
          const item = res.data.data.item;
          setMovieData(item);
          const allServers = item.episodes;

          if (!allServers || allServers.length === 0 || !allServers[0].server_data) {
            setError('Phim này chưa có bản vietsub hoặc đang cập nhật, vui lòng chọn phim khác!');
          } else {
            setServers(allServers);
            const initSrv =
              joinedSyncRef.current.synced &&
              joinedSyncRef.current.serverIndex < allServers.length
                ? joinedSyncRef.current.serverIndex
                : 0;
            const initEps = allServers[initSrv]?.server_data || allServers[0].server_data;
            const initEp =
              joinedSyncRef.current.synced &&
              joinedSyncRef.current.epIndex < initEps.length
                ? joinedSyncRef.current.epIndex
                : 0;
            setEpisodes(initEps);
            setCurrentServerIndex(initSrv);
            setCurrentEpIndex(initEp);
          }
          setLoading(false);
        } catch (err) {
          console.error('Lỗi fetch phim:', err);
          setError('Không thể tải dữ liệu phim.');
          setLoading(false);
        }
      };
      fetchMovieDetail();
    }

    // === CLEANUP: Gỡ chính xác từng listener ===
    return () => {
      clearTimeout(connectTimeout);
      socket.off('user-joined', onUserJoined);
      socket.off('user-left', onUserLeft);
      socket.off('change-episode', onChangeEpisode);
      socket.off('change-server', onChangeServer);
      socket.off('sync-ai-dubbing', onSyncAiDubbing);
      socket.off('room-closed', onRoomClosed);
      socket.off('notification', onNotification);
      socket.off('host-changed', onHostChanged);
      socket.off('room-users-update', onRoomUsersUpdate);
      socket.off('connect', onConnect);
      socket.off('connect_error', onConnectError);
      socket.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    // Intentional: attemptJoinRoom và passwordInput bị exclude để tránh
    // re-register listeners và re-join phòng mỗi khi user gõ password
  }, [roomId, slug]);

  // Tra cứu IMDb ID dự phòng từ OMDB nếu KKPhim chưa gắn sẵn imdb.id
  useEffect(() => {
    if (!movieData) return;
    if (movieData.imdb?.id && /^tt\d+$/i.test(movieData.imdb.id)) {
      setOmdbImdbId(movieData.imdb.id);
      return;
    }
    const query = movieData.origin_name || movieData.name;
    if (!query) return;
    axios
      .get(`https://www.omdbapi.com/?apikey=b6003d8a&t=${encodeURIComponent(query)}`)
      .then((res) => {
        if (res.data?.Response === 'True' && /^tt\d+$/i.test(res.data.imdbID || '')) {
          setOmdbImdbId(res.data.imdbID);
        }
      })
      .catch(() => {});
  }, [movieData]);

  // Update videoUrl when episodes or currentEpIndex changes
  useEffect(() => {
    if (servers.length > 0 && currentServerIndex >= 0 && currentServerIndex < servers.length) {
      const selectedEps = servers[currentServerIndex].server_data;
      setEpisodes(selectedEps);
      if (selectedEps.length > 0 && currentEpIndex >= 0 && currentEpIndex < selectedEps.length) {
        setVideoUrl(selectedEps[currentEpIndex].link_m3u8);
      }
    }
  }, [servers, currentServerIndex, currentEpIndex]);

  const handleChangeEpisode = (idx) => {
    setCurrentEpIndex(idx);
    socket.emit('change-episode', idx);
  };

  const handleChangeServer = (idx) => {
    if (idx === currentServerIndex || !servers[idx]?.server_data?.length) return;
    const targetEpisodes = servers[idx].server_data;
    const currentPos = roomVideoRef.current?.currentTime || 0;
    const { index: matchedEpIdx, matched } = findMatchingEpisodeIndex(
      targetEpisodes,
      episodes[currentEpIndex] || null,
      currentEpIndex
    );
    const syncedTime = matched ? currentPos : 0;

    pendingSeekTimeRef.current = syncedTime;
    setCurrentServerIndex(idx);
    setCurrentEpIndex(matchedEpIdx);
    socket.emit('change-server', {
      serverIndex: idx,
      epIndex: matchedEpIdx,
      currentTime: syncedTime,
    });

    if (matched) {
      toast.success(`Đã chuyển cả phòng sang ${servers[idx].server_name}`);
    } else {
      toast(`Nguồn ${servers[idx].server_name} chưa cập nhật tập này, đã chuyển về tập đầu.`, {
        icon: 'ℹ️',
      });
    }
  };

  const handlePasswordSubmit = (e) => {
    e.preventDefault();
    setLoading(true);
    setNeedPassword(false);
    attemptJoinRoom(passwordInput);
  };

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Password gate
  if (needPassword) {
    return (
      <div className="min-h-screen bg-[#141414] flex items-center justify-center px-4">
        <div className="bg-black/80 p-10 rounded-xl w-full max-w-md border border-gray-700 shadow-2xl">
          <div className="text-center mb-6">
            <div className="flex justify-center mb-4">
              <div className="w-20 h-20 bg-red-900/20 rounded-full flex items-center justify-center border border-red-900/50 shadow-lg shadow-red-900/20">
                <svg className="w-10 h-10 text-[#E50914]" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zM9 6c0-1.66 1.34-3 3-3s3 1.34 3 3v2H9V6zm9 14H6V10h12v10zm-6-3c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2z" />
                </svg>
              </div>
            </div>
            <h2 className="text-white text-3xl font-black mt-2">Phòng Riêng Tư</h2>
            <p className="text-gray-400 mt-2 text-sm">Phòng này yêu cầu mật khẩu để tham gia</p>
          </div>
          <form onSubmit={handlePasswordSubmit}>
            <input
              type="text"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder="Nhập mật khẩu phòng..."
              className="w-full bg-[#333] text-white px-4 py-3 rounded outline-none focus:ring-2 focus:ring-[#E50914] transition mb-4"
              required
              autoFocus
            />
            <button
              type="submit"
              className="w-full bg-[#E50914] hover:bg-red-700 text-white font-bold py-3 rounded transition"
            >
              Tham gia phòng
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (error) {
    const isAuthError = error.includes('Phiên đăng nhập');
    return (
      <div className="min-h-screen bg-[#141414] flex items-center justify-center px-4">
        <div className="bg-[#1a1a1a] border border-gray-800 rounded-xl p-8 max-w-md w-full text-center shadow-2xl">
          <p className="text-red-500 font-bold text-xl mb-6">{error}</p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            {isAuthError && (
              <button
                onClick={() => {
                  logout();
                  navigate('/login', { state: { from: location }, replace: true });
                }}
                className="w-full sm:w-auto bg-[#E50914] hover:bg-red-700 text-white font-bold px-6 py-2.5 rounded-full transition"
              >
                Đăng nhập lại
              </button>
            )}
            <Link
              to="/"
              className="w-full sm:w-auto bg-gray-800 hover:bg-gray-700 text-gray-200 font-semibold px-6 py-2.5 rounded-full transition"
            >
              Về Trang chủ
            </Link>
          </div>
        </div>
      </div>
    );
  }
  if (loading) return (
    <div className="min-h-screen bg-[#141414] p-0 md:p-6 flex flex-col xl:flex-row gap-4 md:gap-6">
      <div className="flex-1 flex flex-col gap-4 md:gap-6 p-4 md:p-0">
        <div className="h-8 skeleton-shimmer rounded w-64"></div>
        <div className="aspect-video w-full skeleton-shimmer rounded-xl"></div>
      </div>
      <div className="w-full xl:w-[400px] skeleton-shimmer rounded-none md:rounded-xl h-[50vh] md:h-[600px] xl:h-[calc(100vh-48px)]"></div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#141414] p-0 md:p-6 flex flex-col xl:flex-row gap-0 md:gap-6">
      <div className="flex-1 flex flex-col gap-4 md:gap-6">
        <div className="flex items-center justify-between border-b border-gray-800 pb-2 md:pb-3 px-4 md:px-0 pt-4 md:pt-0">
          <div>
            <h2 className="text-xl md:text-3xl font-black text-white tracking-wider">
              Phòng: <span className="text-[#E50914]">{roomId}</span>
            </h2>
            <p className="hidden md:block text-gray-400 text-sm mt-1">Gửi link này cho bạn bè để cùng xem nhé! 🍿</p>
          </div>
          <div className="flex items-center gap-2 md:gap-4">
            {/* Eye Icon Tooltip */}
            <div className="relative group cursor-pointer flex items-center justify-center bg-[#2b2b2b] hover:bg-[#3f3f3f] text-gray-300 hover:text-white px-2 md:px-3 py-1.5 md:py-2 rounded transition gap-1 md:gap-2">
              <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
              <span className="text-xs md:text-sm font-bold">{usersInRoom.clients?.length || 0}</span>

              {/* Tooltip Content */}
              <div className="absolute top-full right-0 mt-2 w-56 bg-[#1a1a1a] border border-gray-700 rounded-lg shadow-2xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-[60] overflow-hidden">
                <div className="p-2 border-b border-gray-700 bg-[#222]">
                  <p className="text-xs text-gray-400 font-semibold text-center">Thành viên trong phòng</p>
                </div>
                <ul className="max-h-48 overflow-y-auto scrollbar-hide py-1">
                  {usersInRoom.clients?.map((client) => (
                    <li key={client.id} className="flex items-center gap-3 px-3 py-2 hover:bg-[#333] transition">
                      <div className="w-8 h-8 rounded-full bg-gray-600 overflow-hidden flex-shrink-0 border border-gray-500">
                        {client.avatarUrl ? (
                          <img src={client.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-white text-xs font-bold uppercase">
                            {client.displayName?.charAt(0) || client.username?.charAt(0) || '?'}
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0 flex items-center gap-2">
                        <p className="text-sm font-medium text-white truncate">{client.displayName || client.username}</p>
                        {client.id === usersInRoom.hostId && (
                          <span className="text-xs" title="Chủ phòng">👑</span>
                        )}
                      </div>
                    </li>
                  ))}
                  {(!usersInRoom.clients || usersInRoom.clients.length === 0) && (
                    <li className="px-3 py-4 text-center text-gray-500 text-sm">Chưa có ai...</li>
                  )}
                </ul>
              </div>
            </div>

            <button
              onClick={() => {
                navigator.clipboard.writeText(window.location.href);
                toast.success('Đã copy link phòng!');
              }}
              className="bg-[#2b2b2b] hover:bg-[#3f3f3f] text-white px-3 md:px-4 py-1.5 md:py-2 rounded font-medium transition flex items-center gap-1.5 md:gap-2 text-xs md:text-sm"
            >
              <svg className="w-3.5 h-3.5 md:w-4 md:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
              </svg>
              <span className="hidden sm:inline">Copy Link</span>
              <span className="sm:hidden">Copy</span>
            </button>
          </div>
        </div>

        <div className="sticky top-0 z-50 bg-[#141414] shadow-2xl md:shadow-none md:static">
          <VideoPlayer
            url={videoUrl}
            roomId={roomId}
            pendingSeekTimeRef={pendingSeekTimeRef}
            externalVideoRef={roomVideoRef}
          />
        </div>

        {/* AI Thuyết Minh Tự Động (Beta) đồng bộ phòng xem chung (REQ-DUB-007..010) */}
        <div className="px-4 md:px-0">
          <AIVoiceoverPanel
            videoRef={roomVideoRef}
            imdbId={
              (movieData?.imdb?.id && /^tt\d+$/i.test(movieData.imdb.id)
                ? movieData.imdb.id
                : '') || omdbImdbId
            }
            movieQuality={movieData?.quality || 'FHD'}
            isSeries={
              movieData?.type === 'series' ||
              movieData?.tmdb?.type === 'tv' ||
              episodes.length > 1
            }
            seasonNumber={Number(movieData?.tmdb?.season) || 1}
            episodeNumber={extractEpisodeNumber(episodes[currentEpIndex], currentEpIndex)}
            isNativeDubActive={
              classifyServerAudioType(servers[currentServerIndex]?.server_name) === 'thuyet-minh' ||
              classifyServerAudioType(servers[currentServerIndex]?.server_name) === 'long-tieng'
            }
            onSyncBroadcast={(dubState) => socket.emit('sync-ai-dubbing', dubState)}
            remoteSyncEvent={remoteDubSyncEvent}
          />
        </div>

        {/* Nguồn Phát selector */}
        {servers.length > 1 && (
          <div className="bg-black/50 rounded-none md:rounded-xl border-y md:border border-gray-800 p-3 md:p-5 shadow-2xl mx-0 md:mx-0 mb-4 md:mb-6">
            <h3 className="text-sm md:text-xl font-bold text-white mb-2 md:mb-4 flex items-center gap-2 px-4 md:px-0">
              <span className="w-1 h-4 md:h-6 bg-[#46d369] rounded-full"></span> Nguồn Phát
            </h3>
            <div className="flex flex-wrap gap-2 px-4 md:px-0">
              {servers.map((server, idx) => (
                <button
                  key={idx}
                  onClick={() => handleChangeServer(idx)}
                  className={`py-1.5 px-4 md:py-2 md:px-6 rounded-full text-xs md:text-sm font-bold transition-all shadow-md ${currentServerIndex === idx
                      ? 'bg-[#46d369] text-black shadow-green-900/50 scale-105'
                      : 'bg-[#1a1a1a] text-gray-400 hover:bg-[#333] hover:text-white'
                    }`}
                >
                  {server.server_name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Bảng Chọn Tập Phim */}
        {episodes.length > 1 && (
          <div className="bg-black/50 rounded-none md:rounded-xl border-y md:border border-gray-800 p-3 md:p-5 shadow-2xl mx-0 md:mx-0">
            <h3 className="text-sm md:text-xl font-bold text-white mb-2 md:mb-4 flex items-center gap-2 px-4 md:px-0">
              <span className="w-1 h-4 md:h-6 bg-[#E50914] rounded-full"></span> Chọn Tập Phim
            </h3>
            <div className="flex overflow-x-auto gap-2 pb-2 scrollbar-hide snap-x px-4 md:px-0 md:grid md:grid-cols-8 lg:grid-cols-10 md:overflow-visible md:pb-0">
              {episodes.map((ep, idx) => (
                <button
                  key={idx}
                  onClick={() => handleChangeEpisode(idx)}
                  className={`flex-none snap-start py-1.5 px-3 md:py-2 md:px-1 rounded font-bold text-xs md:text-sm transition-all duration-300 ${currentEpIndex === idx
                    ? 'bg-[#E50914] text-white shadow-lg shadow-red-900/50 md:scale-105'
                    : 'bg-gray-800 text-gray-400 hover:bg-gray-600 hover:text-white'
                    }`}
                >
                  {ep.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="w-full xl:w-[400px] bg-black/60 rounded-none md:rounded-xl border-t md:border border-gray-800 p-3 md:p-4 h-[55vh] md:h-[600px] xl:h-[calc(100vh-48px)] flex flex-col shadow-2xl backdrop-blur-sm mt-2 md:mt-0">
        <div className="flex justify-between items-center mb-4 border-b border-gray-800 pb-3">
          <h3 className="text-xl font-bold text-white tracking-wide">Trò chuyện</h3>
          <div className="flex items-center gap-2 md:gap-4">
            <span className="text-xs text-gray-400">Trạng thái</span>
            <span className="flex h-3 w-3 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
            </span>
          </div>
        </div>
        <ChatBox roomId={roomId} />
      </div>
    </div>
  );
};

export default Room;
