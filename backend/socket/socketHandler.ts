import { isEnabled, getState } from '../middleware/maintenanceState';
import { isBlacklistedGlobally, isBlacklistedPersonally } from '../services/blacklistService';
import { verifySocketJwtCookie, verifySocketAuthTicket } from '../utils/securityHelpers';

const GIPHY_URL_REGEX = /^https:\/\/(?:[a-z0-9-]+\.)?giphy\.com\//i;
const SAFE_HTTPS_URL_REGEX = /^https:\/\/[^\s"'<>]+$/i;

const sanitizeHttpsUrl = (raw: unknown, fallback = ''): string => {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500 || !SAFE_HTTPS_URL_REGEX.test(trimmed)) {
    return fallback;
  }
  return trimmed;
};

// Lưu trữ trạng thái tất cả phòng đang hoạt động (in-memory)
const activeRooms: Record<string, any> = {};
// Lưu trữ người đang xem solo
const soloWatchers: Record<string, any> = {};
// Bản đồ lưu trữ socket id theo username để đảm bảo 1 user - 1 kết nối
const userSocketMap: Record<string, string> = {};
// Bộ giới hạn tần suất sự kiện theo từng kết nối Socket (REQ-OPT-002)
const socketActionBuckets: Record<string, Record<string, { count: number; resetAt: number }>> = {};

const allowSocketAction = (socketId: string, bucket: string, maxCount: number, windowMs: number): boolean => {
  const now = Date.now();
  if (!socketActionBuckets[socketId]) {
    socketActionBuckets[socketId] = {};
  }
  const state = socketActionBuckets[socketId][bucket];
  if (!state || now >= state.resetAt) {
    socketActionBuckets[socketId][bucket] = { count: 1, resetAt: now + windowMs };
    return true;
  }
  if (state.count >= maxCount) {
    return false;
  }
  state.count += 1;
  return true;
};

const MAX_ROOM_CHAT_HISTORY = 50;

const getEffectivePlaybackState = (room: any) => {
  const state = room?.playbackState || { currentTime: 0, isPlaying: false, updatedAt: Date.now() };
  let effectiveTime = Number(state.currentTime) || 0;
  if (state.isPlaying && state.updatedAt) {
    effectiveTime += Math.max(0, (Date.now() - state.updatedAt) / 1000);
  }
  return {
    currentTime: Math.max(0, Math.round(effectiveTime * 100) / 100),
    isPlaying: Boolean(state.isPlaying),
  };
};

const getRoomMoviePayload = (room: any) => ({
  slug: room?.movieSlug || '',
  name: room?.movieName || '',
  poster: room?.moviePoster || '',
  categories: Array.isArray(room?.movieCategories) ? room.movieCategories : [],
  country: Array.isArray(room?.movieCountry) ? room.movieCountry : [],
});

export default (io) => {
  const shortId = (id: string) => String(id || '').slice(0, 6);
  const getOnlineSummary = (excludeSocketId?: string) => {
    const rawSockets = io.sockets?.sockets;
    let totalConnected = rawSockets?.size || 0;
    if (excludeSocketId && rawSockets?.has?.(excludeSocketId)) {
      totalConnected = Math.max(0, totalConnected - 1);
    }
    const soloCount = Object.keys(soloWatchers).length;
    const roomCount = Object.keys(activeRooms).length;
    return `Online: ${totalConnected} (Solo: ${soloCount} | Phòng: ${roomCount})`;
  };

  // Throttle thông báo cập nhật danh sách phòng công khai cho kênh 'lobby' (REQ-OPT-004)
  let lobbyBroadcastTimer: ReturnType<typeof setTimeout> | null = null;
  const scheduleLobbyUpdate = () => {
    if (lobbyBroadcastTimer) return;
    lobbyBroadcastTimer = setTimeout(() => {
      lobbyBroadcastTimer = null;
      io.to('lobby').emit('lobby-updated');
    }, 500);
    if ((lobbyBroadcastTimer as any)?.unref) {
      (lobbyBroadcastTimer as any).unref();
    }
  };
  // Hàm helper: Lấy danh sách phòng public (và private nếu nhập đúng ID)
  const getPublicRooms = (searchQuery = '') => {
    const allRooms = Object.entries(activeRooms);

    const formatRoom = ([id, r]: [string, any]) => ({
      roomId: id,
      hostName: r.hostName,
      hostAvatar: r.hostAvatar,
      movieName: r.movieName,
      movieSlug: r.movieSlug,
      moviePoster: r.moviePoster,
      movieCategories: r.movieCategories || [],
      movieCountry: r.movieCountry || [],
      clientCount: r.clients.length,
      maxClients: 5,
      createdAt: r.createdAt,
      isPrivate: r.isPrivate
    });

    if (!searchQuery) {
      return allRooms
        .filter(([_, room]) => !room.isPrivate)
        .map(formatRoom);
    }

    const query = searchQuery.trim().toLowerCase();

    // Chỉ tìm kiếm theo CHÍNH XÁC mã phòng (cả public và private)
    const exactMatch = allRooms.find(([id, room]) => id.toLowerCase() === query);

    if (exactMatch) {
      return [formatRoom(exactMatch)];
    }

    return [];
  };

  // Expose getPublicRooms cho REST API dùng
  io.getPublicRooms = getPublicRooms;

  // Admin helpers
  io.getAllRoomsCount = () => Object.keys(activeRooms).length;
  io.getTotalOnlineUsers = () => {
    const uniqueUsers = new Set();
    Object.values(activeRooms).forEach(room => {
      room.clients.forEach(client => {
        if (client.username) uniqueUsers.add(client.username);
      });
    });
    return uniqueUsers.size;
  };

  io.getSoloStats = () => {
    const watchersCount = Object.keys(soloWatchers).length;
    const uniqueMovies = new Set(Object.values(soloWatchers).map(w => w.movieSlug));
    return {
      count: watchersCount,
      movies: uniqueMovies.size
    };
  };

  // Lấy tất cả phòng (cả private) cho Admin
  io.getAllRooms = () => {
    return Object.entries(activeRooms).map(([roomId, room]) => ({
      roomId,
      hostName: room.hostName,
      hostAvatar: room.hostAvatar,
      movieName: room.movieName,
      movieSlug: room.movieSlug,
      moviePoster: room.moviePoster,
      isPrivate: room.isPrivate,
      clientCount: room.clients.length,
      maxClients: 5,
      clients: room.clients.map(c => ({ displayName: c.displayName, username: c.username })),
      createdAt: room.createdAt
    }));
  };

  // Force đóng phòng từ Admin
  io.forceCloseRoom = (roomId) => {
    if (!activeRooms[roomId]) return false;
    const wasPublic = !activeRooms[roomId].isPrivate;
    // Thông báo cho tất cả client trong phòng
    io.to(roomId).emit('room-closed', {
      message: '⚠️ Phòng đã bị đóng bởi Admin'
    });

    // Đợi 500ms để đảm bảo event room-closed được gửi đi trước khi kick socket
    const kickTimer = setTimeout(() => {
      io.in(roomId).socketsLeave(roomId);
    }, 500);
    if ((kickTimer as any)?.unref) (kickTimer as any).unref();

    const closedMovie = activeRooms[roomId].movieSlug || activeRooms[roomId].movieName || '';
    delete activeRooms[roomId];
    if (wasPublic) scheduleLobbyUpdate();
    console.log(`🔨 [ADMIN] Đã ép đóng phòng #${roomId}${closedMovie ? ` (Phim: "${closedMovie}")` : ''} | ${getOnlineSummary()}`);
    return true;
  };

  // Broadcast maintenance mode đến TẤT CẢ socket đang kết nối
  // Gọi từ adminController khi admin bật/tắt maintenance
  io.broadcastMaintenance = (enabled: boolean, message: string) => {
    const state = getState();
    io.emit('maintenance-mode', {
      enabled,
      message: message || state.message,
    });
    console.log(`🔧 [ADMIN] Broadcast maintenance-mode (enabled=${enabled}) tới tất cả kết nối`);
  };

  io.on('connection', (socket) => {
    // Giải mã danh tính chính chủ từ JWT Cookie HOẶC Vé ngắn hạn 60s trong handshake.auth (REQ-SEC-002 & REQ-AUTH-012)
    socket.authUser =
      verifySocketJwtCookie(socket.handshake?.headers?.cookie) ||
      verifySocketAuthTicket(socket.handshake?.auth?.ticket);
    if (socket.authUser?.username) {
      socket.username = socket.authUser.username;
      socket.displayName = socket.authUser.displayName || socket.authUser.username;
    }

    const connectActor = socket.username ? `User "${socket.username}"` : 'Khách';
    console.log(`🟢 [SOCKET] ${connectActor} kết nối (${shortId(socket.id)}) | ${getOnlineSummary()}`);

    const chatTimestamps: number[] = [];

    // Nếu maintenance đang bật → thông báo cho socket mới biết ngay
    if (isEnabled()) {
      const state = getState();
      socket.emit('maintenance-mode', {
        enabled: true,
        message: state.message,
      });
    }

    // === LOBBY REAL-TIME CHANNEL (REQ-OPT-004 & REQ-OPT-010) ===
    socket.on('join-lobby', () => {
      socket.join('lobby');
      if (!socket.inLobby) {
        socket.inLobby = true;
        console.log(`🏛️ [LOBBY] ${socket.username || 'Khách'} (${shortId(socket.id)}) vào Sảnh chờ | ${getOnlineSummary()}`);
      }
    });

    socket.on('leave-lobby', () => {
      socket.leave('lobby');
      socket.inLobby = false;
    });

    // === JOIN ROOM ===
    socket.on('join-room', async (data, callback) => {
      const safeCallback = typeof callback === 'function' ? callback : null;
      try {
        // Chặn tham gia phòng khi đang bảo trì
        if (isEnabled()) {
          if (safeCallback) safeCallback({ success: false, message: 'Hệ thống đang bảo trì, không thể tham gia phòng.' });
          return;
        }

        // Kiểm tra dữ liệu đầu vào chống crash server (REQ-OPT-001)
        if (!data || typeof data !== 'object' || typeof data.roomId !== 'string' || !/^[a-zA-Z0-9_-]{2,40}$/.test(data.roomId.trim())) {
          if (safeCallback) safeCallback({ success: false, message: 'Mã phòng không hợp lệ!' });
          return;
        }

        // Bắt buộc xác thực JWT Cookie cho mọi kết nối vào phòng xem chung (REQ-SEC-002)
        if (!socket.authUser || !socket.authUser.username) {
          if (safeCallback) safeCallback({ success: false, message: 'Phiên đăng nhập không hợp lệ, vui lòng đăng nhập lại!' });
          return;
        }

        const roomId = data.roomId.trim();
        const { password, movieName, movieSlug, moviePoster, movieCategories, movieCountry, isPrivate, roomPassword } = data;
        const username = socket.authUser.username;
        const displayName =
          String(data.displayName || socket.authUser.displayName || username)
            .replace(/[<>]/g, '')
            .trim()
            .slice(0, 40) || username;
        const avatarUrl = sanitizeHttpsUrl(
          data.avatarUrl || socket.authUser.avatarUrl,
          `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(username)}`
        );

        // --- BLACKLIST CHECK ---
        let targetMovieSlug = movieSlug;
        let targetCategories = Array.isArray(movieCategories) ? movieCategories : [];
        let targetCountry = Array.isArray(movieCountry) ? movieCountry : [];

        if (activeRooms[roomId]) {
          targetMovieSlug = activeRooms[roomId].movieSlug;
          targetCategories = activeRooms[roomId].movieCategories;
          targetCountry = activeRooms[roomId].movieCountry;
        }

        if (targetMovieSlug) {
          const isBlockedGlobally = await isBlacklistedGlobally(targetMovieSlug, targetCategories, targetCountry);
          if (isBlockedGlobally) {
            if (safeCallback) safeCallback({ success: false, message: 'Phim này đã bị cấm trên toàn hệ thống!' });
            return;
          }

          if (username) {
            const isBlockedPersonally = await isBlacklistedPersonally(username, targetMovieSlug, targetCategories, targetCountry);
            if (isBlockedPersonally) {
              if (safeCallback) safeCallback({ success: false, message: 'Phim này không thể hiển thị với tài khoản của bạn!' });
              return;
            }
          }
        }
        // ------------------------

        // Đảm bảo mỗi user (đã đăng nhập) chỉ có 1 kết nối duy nhất ở bất kỳ phòng nào
        if (username) {
          const oldSocketId = userSocketMap[username];
          if (oldSocketId && oldSocketId !== socket.id) {
            const oldSocket = io.sockets.sockets.get(oldSocketId);
            if (oldSocket) {
              oldSocket.emit('room-closed', { message: 'Tài khoản của bạn đã tham gia phòng ở một nơi khác!' });
              // Đợi 500ms cho thông báo tới nơi rồi ngắt kết nối
              const disconnectTimer = setTimeout(() => {
                oldSocket.disconnect(true);
              }, 500);
              if ((disconnectTimer as any)?.unref) (disconnectTimer as any).unref();
            }
          }
          userSocketMap[username] = socket.id;
          socket.username = username; // Gắn cờ để dọn dẹp khi disconnect
        }

        // Nếu phòng chưa tồn tại -> Người này là Host, tạo phòng mới
        if (!activeRooms[roomId]) {
          activeRooms[roomId] = {
            hostId: socket.id,
            hostName: displayName || username || 'Host',
            hostAvatar: avatarUrl || '',
            movieName: movieName || 'Không rõ',
            movieSlug: movieSlug || '',
            moviePoster: moviePoster || '',
            movieCategories: Array.isArray(movieCategories) ? movieCategories : [],
            movieCountry: Array.isArray(movieCountry) ? movieCountry : [],
            isPrivate: Boolean(isPrivate),
            password: roomPassword || '',
            clients: [{ id: socket.id, username, displayName, avatarUrl }],
            createdAt: new Date(),
            currentEpIndex: 0,
            currentServerIndex: 0,
            aiDubbing: null,
            playbackState: {
              currentTime: 0,
              isPlaying: false,
              updatedAt: Date.now(),
            },
            chatHistory: [],
          };

          socket.join(roomId);
          socket.roomId = roomId;
          socket.displayName = displayName || username || 'Ai đó';
          socket.avatarUrl = avatarUrl || '';

          const modeLabel = activeRooms[roomId].isPrivate ? 'PRIVATE' : 'PUBLIC';
          console.log(`👑 [ROOM] Host "${socket.displayName}" (${shortId(socket.id)}) tạo phòng ${modeLabel} #${roomId} — Phim: "${movieSlug || movieName || 'Không rõ'}" (1/5) | ${getOnlineSummary()}`);
          if (safeCallback) {
            safeCallback({
              success: true,
              isHost: true,
              message: 'Tạo phòng thành công!',
              currentEpIndex: 0,
              currentServerIndex: 0,
              currentTime: 0,
              isPlaying: false,
              aiDubbing: null,
              movie: getRoomMoviePayload(activeRooms[roomId]),
              chatHistory: [],
            });
          }
          io.to(roomId).emit('room-users-update', { clients: activeRooms[roomId].clients, hostId: activeRooms[roomId].hostId });
          if (!activeRooms[roomId].isPrivate) scheduleLobbyUpdate();
          return;
        }

        // Phòng đã tồn tại
        const room = activeRooms[roomId];

        // Nếu user đã có trong phòng (cùng username) -> xóa socket cũ để tránh trùng lặp
        let wasHost = false;
        if (username) {
          const existingIndex = room.clients.findIndex(c => c.username === username);
          if (existingIndex !== -1) {
            if (room.hostId === room.clients[existingIndex].id) {
              wasHost = true;
            }
            room.clients.splice(existingIndex, 1);
          }
        }

        // Kiểm tra phòng đầy
        if (room.clients.length >= 5) {
          if (safeCallback) safeCallback({ success: false, message: 'Phòng đã đầy (tối đa 5 người)!' });
          return;
        }

        // Kiểm tra mật khẩu nếu phòng Private
        if (room.isPrivate && room.password) {
          if (!password || password !== room.password) {
            if (safeCallback) safeCallback({ success: false, needPassword: true, message: 'Phòng này yêu cầu mật khẩu!' });
            return;
          }
        }

        // Thêm khách vào phòng
        room.clients.push({ id: socket.id, username, displayName, avatarUrl });
        socket.join(roomId);
        socket.roomId = roomId;
        socket.displayName = displayName || username || 'Ai đó';
        socket.avatarUrl = avatarUrl || '';

        const effectivePlayback = getEffectivePlaybackState(room);
        const roomMovie = getRoomMoviePayload(room);
        const roomChatHistory = Array.isArray(room.chatHistory) ? room.chatHistory : [];

        if (wasHost) {
          room.hostId = socket.id; // Cập nhật lại hostId cho đúng socket mới
          console.log(`👑 [ROOM] Host "${socket.displayName}" (${shortId(socket.id)}) kết nối lại phòng #${roomId} (${room.clients.length}/5) | ${getOnlineSummary()}`);
          if (safeCallback) {
            safeCallback({
              success: true,
              isHost: true,
              message: 'Tham gia phòng thành công!',
              currentEpIndex: room.currentEpIndex || 0,
              currentServerIndex: room.currentServerIndex || 0,
              currentTime: effectivePlayback.currentTime,
              isPlaying: effectivePlayback.isPlaying,
              aiDubbing: room.aiDubbing || null,
              movie: roomMovie,
              chatHistory: roomChatHistory,
            });
          }
          io.to(roomId).emit('room-users-update', { clients: room.clients, hostId: room.hostId });
          if (!room.isPrivate) scheduleLobbyUpdate();
          return;
        }

        if (safeCallback) {
          safeCallback({
            success: true,
            isHost: false,
            message: 'Tham gia phòng thành công!',
            currentEpIndex: room.currentEpIndex || 0,
            currentServerIndex: room.currentServerIndex || 0,
            currentTime: effectivePlayback.currentTime,
            isPlaying: effectivePlayback.isPlaying,
            aiDubbing: room.aiDubbing || null,
            movie: roomMovie,
            chatHistory: roomChatHistory,
          });
        }

        // Thông báo cho cả phòng
        io.to(roomId).emit('notification', {
          type: 'join',
          message: `${socket.displayName} đã tham gia phòng`,
          avatarUrl: socket.avatarUrl
        });

        // Gửi event user-joined
        socket.to(roomId).emit('user-joined', socket.id);
        io.to(roomId).emit('room-users-update', { clients: room.clients, hostId: room.hostId });
        if (!room.isPrivate) scheduleLobbyUpdate();
        console.log(`👤 [ROOM] Guest "${socket.displayName}" (${shortId(socket.id)}) vào phòng #${roomId} — Phim: "${room.movieSlug || room.movieName}" (${room.clients.length}/5) | ${getOnlineSummary()}`);
      } catch (error) {
        console.error('Socket join-room error:', error);
        if (safeCallback) safeCallback({ success: false, message: 'Lỗi xử lý tham gia phòng.' });
      }
    });

    // === JOIN SOLO WATCH ===
    socket.on('join-solo-watch', async (movieSlug, callback) => {
      const safeCallback = typeof callback === 'function' ? callback : null;
      try {
        if (typeof movieSlug !== 'string' || !movieSlug.trim()) {
          if (safeCallback) safeCallback({ success: false, message: 'Mã phim không hợp lệ.' });
          return;
        }

        const isBlockedGlobally = await isBlacklistedGlobally(movieSlug);
        if (isBlockedGlobally) {
          if (safeCallback) safeCallback({ success: false, message: 'Phim này đã bị cấm trên toàn hệ thống!' });
          return;
        }

        if (socket.username) {
          const isBlockedPersonally = await isBlacklistedPersonally(socket.username, movieSlug);
          if (isBlockedPersonally) {
            if (safeCallback) safeCallback({ success: false, message: 'Phim này không thể hiển thị với tài khoản của bạn!' });
            return;
          }
        }

        const normalizedMovieSlug = movieSlug.trim();
        const wasAlreadyWatchingSame = soloWatchers[socket.id]?.movieSlug === normalizedMovieSlug;
        soloWatchers[socket.id] = {
          movieSlug: normalizedMovieSlug,
          updatedAt: new Date(),
        };
        if (!wasAlreadyWatchingSame) {
          console.log(`👁️ [SOLO] ${socket.username || 'Khách'} (${shortId(socket.id)}) xem phim "${normalizedMovieSlug}" | ${getOnlineSummary()}`);
        }
        if (safeCallback) safeCallback({ success: true });
      } catch (error) {
        console.error('Socket join-solo-watch error:', error);
        if (safeCallback) safeCallback({ success: false, message: 'Lỗi kiểm tra trạng thái phim.' });
      }
    });

    // === LEAVE SOLO WATCH (REQ-SOLO-001: Giải phóng khi hết phim hoặc treo tab ẩn > 15 phút) ===
    socket.on('leave-solo-watch', () => {
      if (soloWatchers[socket.id]) {
        const endedSlug = soloWatchers[socket.id].movieSlug;
        delete soloWatchers[socket.id];
        console.log(`⏸️ [SOLO] ${socket.username || 'Khách'} (${shortId(socket.id)}) tạm nhả Solo "${endedSlug}" | ${getOnlineSummary()}`);
      }
    });

    // === PLAY ===
    socket.on('play', (currentTime) => {
      if (!socket.roomId) return;
      if (!allowSocketAction(socket.id, 'playback', 12, 1000)) return;
      const time = Number(currentTime ?? 0);
      if (!Number.isFinite(time) || time < 0) return;
      if (activeRooms[socket.roomId]) {
        activeRooms[socket.roomId].playbackState = {
          currentTime: time,
          isPlaying: true,
          updatedAt: Date.now(),
        };
      }
      socket.to(socket.roomId).emit('play', time);
    });

    // === PAUSE ===
    socket.on('pause', (currentTime) => {
      if (!socket.roomId) return;
      if (!allowSocketAction(socket.id, 'playback', 12, 1000)) return;
      if (activeRooms[socket.roomId]) {
        const prev = getEffectivePlaybackState(activeRooms[socket.roomId]);
        const explicitTime =
          typeof currentTime === 'number' && Number.isFinite(currentTime) && currentTime >= 0
            ? currentTime
            : prev.currentTime;
        activeRooms[socket.roomId].playbackState = {
          currentTime: explicitTime,
          isPlaying: false,
          updatedAt: Date.now(),
        };
      }
      socket.to(socket.roomId).emit('pause');
    });

    // === SEEK ===
    socket.on('seek', (currentTime) => {
      if (!socket.roomId) return;
      if (!allowSocketAction(socket.id, 'playback', 12, 1000)) return;
      const time = Number(currentTime);
      if (!Number.isFinite(time) || time < 0) return;
      if (activeRooms[socket.roomId]) {
        const wasPlaying = Boolean(activeRooms[socket.roomId].playbackState?.isPlaying);
        activeRooms[socket.roomId].playbackState = {
          currentTime: time,
          isPlaying: wasPlaying,
          updatedAt: Date.now(),
        };
      }
      socket.to(socket.roomId).emit('seek', time);
    });

    // === SYNC PLAYBACK STATE TỪ HOST CHO THÀNH VIÊN MỚI (REQ-ROOM-015) ===
    socket.on('sync-playback-state', (payload) => {
      if (!socket.roomId || !payload || typeof payload !== 'object') return;
      if (!allowSocketAction(socket.id, 'playback-sync', 10, 1000)) return;
      const room = activeRooms[socket.roomId];
      if (!room || room.hostId !== socket.id) return;
      const time = Number(payload.currentTime);
      if (!Number.isFinite(time) || time < 0) return;
      const isPlaying = Boolean(payload.isPlaying);
      room.playbackState = {
        currentTime: time,
        isPlaying,
        updatedAt: Date.now(),
      };
      const targetSocketId = typeof payload.targetSocketId === 'string' ? payload.targetSocketId.trim() : '';
      if (targetSocketId && room.clients.some((c: any) => c.id === targetSocketId)) {
        socket.to(socket.roomId).emit('sync-playback-state', {
          targetSocketId,
          currentTime: time,
          isPlaying,
        });
      }
    });

    // === CHANGE EPISODE ===
    socket.on('change-episode', (epIndex) => {
      if (!socket.roomId) return;
      if (!allowSocketAction(socket.id, 'playback', 12, 1000)) return;
      const idx = Number(epIndex);
      if (!Number.isInteger(idx) || idx < 0) return;
      if (activeRooms[socket.roomId]) {
        activeRooms[socket.roomId].currentEpIndex = idx;
        activeRooms[socket.roomId].playbackState = {
          currentTime: 0,
          isPlaying: false,
          updatedAt: Date.now(),
        };
      }
      socket.to(socket.roomId).emit('change-episode', idx);
    });

    // === CHANGE SERVER (REQ-DUB-005: Hỗ trợ cả payload số cũ và object { serverIndex, epIndex, currentTime }) ===
    socket.on('change-server', (payload) => {
      if (!socket.roomId) return;
      if (!allowSocketAction(socket.id, 'playback', 12, 1000)) return;
      const isObjectPayload = payload !== null && typeof payload === 'object';
      const rawServerIdx = isObjectPayload ? Number(payload.serverIndex) : Number(payload);
      if (!Number.isInteger(rawServerIdx) || rawServerIdx < 0) return;
      const epIndex = isObjectPayload && typeof payload.epIndex === 'number' ? payload.epIndex : undefined;

      if (activeRooms[socket.roomId]) {
        activeRooms[socket.roomId].currentServerIndex = rawServerIdx;
        if (epIndex !== undefined && Number.isInteger(epIndex) && epIndex >= 0) {
          activeRooms[socket.roomId].currentEpIndex = epIndex;
        } else if (!isObjectPayload) {
          // Tương thích ngược nếu client cũ chỉ gửi số serverIndex
          activeRooms[socket.roomId].currentEpIndex = 0;
        }
        const nextTime =
          isObjectPayload && Number.isFinite(Number(payload.currentTime)) && Number(payload.currentTime) >= 0
            ? Number(payload.currentTime)
            : 0;
        activeRooms[socket.roomId].playbackState = {
          currentTime: nextTime,
          isPlaying: false,
          updatedAt: Date.now(),
        };
      }
      socket.to(socket.roomId).emit('change-server', payload);
    });

    // === SYNC AI DUBBING (REQ-DUB-009, REQ-DUB-010: Đồng bộ cài đặt AI Thuyết Minh trong phòng) ===
    socket.on('sync-ai-dubbing', (dubState) => {
      if (!socket.roomId || !dubState || typeof dubState !== 'object') return;
      if (!allowSocketAction(socket.id, 'dub-sync', 10, 1000)) return;
      if (activeRooms[socket.roomId]) {
        activeRooms[socket.roomId].aiDubbing = {
          enabled: Boolean(dubState.enabled),
          offset: Number(dubState.offset) || 0,
        };
      }
      socket.to(socket.roomId).emit('sync-ai-dubbing', {
        enabled: Boolean(dubState.enabled),
        offset: Number(dubState.offset) || 0,
        updatedBy: socket.displayName || 'Thành viên',
      });
    });

    // === BUFFERING ===
    socket.on('buffering', () => {
      if (!socket.roomId) return;
      if (!allowSocketAction(socket.id, 'buffering', 6, 2000)) return;
      socket.to(socket.roomId).emit('partner-buffering');
      io.to(socket.roomId).emit('notification', {
        type: 'buffering',
        message: `${socket.displayName} đang tải video...`
      });
    });

    socket.on('buffering-complete', () => {
      if (!socket.roomId) return;
      if (!allowSocketAction(socket.id, 'buffering-end', 6, 2000)) return;
      socket.to(socket.roomId).emit('partner-buffering-complete');
    });

    // === CHAT MESSAGE (REQ-SEC-002, REQ-SEC-006, REQ-OPT-001, REQ-OPT-002) ===
    socket.on('chat-message', (data) => {
      try {
        if (!socket.roomId || !socket.authUser) return;
        if (!data || typeof data !== 'object') return;

        const now = Date.now();
        while (chatTimestamps.length > 0 && now - chatTimestamps[0] > 3000) {
          chatTimestamps.shift();
        }
        if (chatTimestamps.length >= 5) {
          return; // Chặn spam quá 5 tin nhắn / 3 giây
        }

        const safeText = typeof data.text === 'string' ? data.text.trim().slice(0, 500) : '';
        const rawGif = typeof data.gifUrl === 'string' ? data.gifUrl.trim() : '';
        const safeGifUrl =
          rawGif && rawGif.length <= 500 && GIPHY_URL_REGEX.test(rawGif) ? rawGif : null;

        if (!safeText && !safeGifUrl) return;
        chatTimestamps.push(now);

        const messagePayload = {
          id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
          senderUsername: socket.authUser.username || '',
          senderId: socket.displayName || socket.authUser.username || 'Thành viên',
          avatarUrl:
            socket.avatarUrl || 'https://api.dicebear.com/7.x/avataaars/svg?seed=fallback',
          text: safeText,
          gifUrl: safeGifUrl,
          timestamp: new Date(),
        };

        const room = activeRooms[socket.roomId];
        if (room) {
          if (!Array.isArray(room.chatHistory)) {
            room.chatHistory = [];
          }
          room.chatHistory.push(messagePayload);
          if (room.chatHistory.length > MAX_ROOM_CHAT_HISTORY) {
            room.chatHistory.shift();
          }
        }

        socket.to(socket.roomId).emit('chat-message', messagePayload);
      } catch (error) {
        console.error('Socket chat-message error:', error);
      }
    });

    // === REACTION (REQ-SEC-006 & REQ-OPT-002: Giới hạn chống spam thả tim gây giật UI) ===
    socket.on('reaction', () => {
      if (!socket.roomId) return;
      if (!allowSocketAction(socket.id, 'reaction', 5, 1000)) return;
      socket.to(socket.roomId).emit('reaction');
    });

    // === DISCONNECT ===
    socket.on('disconnect', () => {
      const actorLabel = socket.displayName || socket.username || 'Khách';
      const soloMovie = soloWatchers[socket.id]?.movieSlug;
      const roomId = socket.roomId;
      const contextLabel = roomId
        ? `từ Phòng #${roomId}`
        : soloMovie
          ? `từ Solo: ${soloMovie}`
          : socket.inLobby
            ? 'từ Sảnh chờ'
            : 'chưa vào trang xem';

      // Giải phóng bộ đếm rate-limit của socket
      delete socketActionBuckets[socket.id];

      // Xóa khỏi userSocketMap nếu socket này đang nắm giữ quyền
      if (socket.username && userSocketMap[socket.username] === socket.id) {
        delete userSocketMap[socket.username];
      }

      // Xóa khỏi soloWatchers nếu có
      if (soloWatchers[socket.id]) {
        delete soloWatchers[socket.id];
      }

      if (!roomId || !activeRooms[roomId]) {
        console.log(`🔴 [SOCKET] ${actorLabel} (${shortId(socket.id)}) ngắt kết nối (${contextLabel}) | ${getOnlineSummary(socket.id)}`);
        return;
      }

      const room = activeRooms[roomId];
      const wasPublic = !room.isPrivate;

      // Xóa user khỏi danh sách clients
      room.clients = room.clients.filter(c => c.id !== socket.id);

      // Thông báo cho cả phòng
      io.to(roomId).emit('notification', {
        type: 'leave',
        message: `${socket.displayName || 'Ai đó'} đã rời phòng`
      });

      socket.to(roomId).emit('user-left', socket.id);
      io.to(roomId).emit('room-users-update', { clients: room.clients, hostId: room.hostId });

      // Nếu Host rời phòng -> Chuyển Host cho người tiếp theo
      if (socket.id === room.hostId && room.clients.length > 0) {
        const newHost = room.clients[0];
        room.hostId = newHost.id;
        room.hostName = newHost.displayName || newHost.username || 'Host mới';
        room.hostAvatar = newHost.avatarUrl || '';

        io.to(roomId).emit('host-changed', {
          newHostId: newHost.id,
          hostName: room.hostName
        });
        io.to(roomId).emit('notification', {
          type: 'host',
          message: `${room.hostName} bây giờ là chủ phòng`
        });
        io.to(roomId).emit('room-users-update', { clients: room.clients, hostId: room.hostId });
        console.log(`👑 [ROOM] Host mới của phòng #${roomId}: "${room.hostName}" (${room.clients.length}/5)`);
      }

      // Nếu không còn ai -> Xóa phòng
      if (room.clients.length === 0) {
        delete activeRooms[roomId];
        console.log(`🗑️ [ROOM] Phòng #${roomId} đã đóng (không còn người xem)`);
      }

      console.log(`🔴 [SOCKET] ${actorLabel} (${shortId(socket.id)}) ngắt kết nối (${contextLabel}) | ${getOnlineSummary(socket.id)}`);

      if (wasPublic) {
        scheduleLobbyUpdate();
      }
    });
  });
};
