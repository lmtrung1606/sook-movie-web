import { isEnabled, getState } from '../middleware/maintenanceState';
import { isBlacklistedGlobally, isBlacklistedPersonally } from '../services/blacklistService';
import { verifySocketJwtCookie } from '../utils/securityHelpers';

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

export default (io) => {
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
    // Thông báo cho tất cả client trong phòng
    io.to(roomId).emit('room-closed', {
      message: '⚠️ Phòng đã bị đóng bởi Admin'
    });

    // Đợi 500ms để đảm bảo event room-closed được gửi đi trước khi kick socket
    setTimeout(() => {
      io.in(roomId).socketsLeave(roomId);
    }, 500);
    delete activeRooms[roomId];
    console.log(`🔨 Admin đã force đóng phòng ${roomId}`);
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
    console.log(`🔧 Broadcast maintenance-mode (enabled=${enabled}) to all sockets`);
  };

  io.on('connection', (socket) => {
    console.log(`🟢 User kết nối: ${socket.id}`);

    // Giải mã danh tính chính chủ từ JWT HttpOnly Cookie trong handshake (REQ-SEC-002)
    socket.authUser = verifySocketJwtCookie(socket.handshake?.headers?.cookie);
    const chatTimestamps: number[] = [];
    const reactionTimestamps: number[] = [];

    // Nếu maintenance đang bật → thông báo cho socket mới biết ngay
    if (isEnabled()) {
      const state = getState();
      socket.emit('maintenance-mode', {
        enabled: true,
        message: state.message,
      });
    }

    // === JOIN ROOM ===
    socket.on('join-room', async (data, callback) => {
      // Chặn tham gia phòng khi đang bảo trì
      if (isEnabled()) {
        if (callback) callback({ success: false, message: 'Hệ thống đang bảo trì, không thể tham gia phòng.' });
        return;
      }

      if (!data || typeof data !== 'object' || typeof data.roomId !== 'string' || !/^[a-zA-Z0-9_-]{2,40}$/.test(data.roomId.trim())) {
        if (callback) callback({ success: false, message: 'Mã phòng không hợp lệ!' });
        return;
      }

      // Bắt buộc xác thực JWT Cookie cho mọi kết nối vào phòng xem chung (REQ-SEC-002: Chống mạo danh & kick user thật)
      if (!socket.authUser || !socket.authUser.username) {
        if (callback) callback({ success: false, message: 'Phiên đăng nhập không hợp lệ, vui lòng đăng nhập lại!' });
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
      let targetCategories = movieCategories || [];
      let targetCountry = movieCountry || [];

      if (activeRooms[roomId]) {
        targetMovieSlug = activeRooms[roomId].movieSlug;
        targetCategories = activeRooms[roomId].movieCategories;
        targetCountry = activeRooms[roomId].movieCountry;
      }

      if (targetMovieSlug) {
        const isBlockedGlobally = await isBlacklistedGlobally(targetMovieSlug, targetCategories, targetCountry);
        if (isBlockedGlobally) {
          if (callback) callback({ success: false, message: 'Phim này đã bị cấm trên toàn hệ thống!' });
          return;
        }

        if (username) {
          const isBlockedPersonally = await isBlacklistedPersonally(username, targetMovieSlug, targetCategories, targetCountry);
          if (isBlockedPersonally) {
            if (callback) callback({ success: false, message: 'Phim này không thể hiển thị với tài khoản của bạn!' });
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
            setTimeout(() => {
              oldSocket.disconnect(true);
            }, 500);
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
          movieCategories: movieCategories || [],
          movieCountry: movieCountry || [],
          isPrivate: isPrivate || false,
          password: roomPassword || '',
          clients: [{ id: socket.id, username, displayName, avatarUrl }],
          createdAt: new Date(),
          currentEpIndex: 0,
          currentServerIndex: 0
        };

        socket.join(roomId);
        socket.roomId = roomId;
        socket.displayName = displayName || username || 'Ai đó';
        socket.avatarUrl = avatarUrl || '';

        console.log(`👑 Host ${socket.displayName} đã tạo phòng ${roomId}`);
        if (callback) callback({ success: true, isHost: true, message: 'Tạo phòng thành công!', currentEpIndex: 0, currentServerIndex: 0 });
        io.to(roomId).emit('room-users-update', { clients: activeRooms[roomId].clients, hostId: activeRooms[roomId].hostId });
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
        if (callback) callback({ success: false, message: 'Phòng đã đầy (tối đa 5 người)!' });
        return;
      }

      // Kiểm tra mật khẩu nếu phòng Private
      if (room.isPrivate && room.password) {
        if (!password || password !== room.password) {
          if (callback) callback({ success: false, needPassword: true, message: 'Phòng này yêu cầu mật khẩu!' });
          return;
        }
      }

      // Thêm khách vào phòng
      room.clients.push({ id: socket.id, username, displayName, avatarUrl });
      socket.join(roomId);
      socket.roomId = roomId;
      socket.displayName = displayName || username || 'Ai đó';
      socket.avatarUrl = avatarUrl || '';

      if (wasHost) {
        room.hostId = socket.id; // Cập nhật lại hostId cho đúng socket mới
        console.log(`👑 Host ${socket.displayName} đã reconnect phòng ${roomId}`);
        if (callback) callback({ success: true, isHost: true, message: 'Tham gia phòng thành công!', currentEpIndex: room.currentEpIndex || 0, currentServerIndex: room.currentServerIndex || 0, aiDubbing: room.aiDubbing || null });
        io.to(roomId).emit('room-users-update', { clients: room.clients, hostId: room.hostId });
        return;
      }

      if (callback) callback({ success: true, isHost: false, message: 'Tham gia phòng thành công!', currentEpIndex: room.currentEpIndex || 0, currentServerIndex: room.currentServerIndex || 0, aiDubbing: room.aiDubbing || null });

      // Thông báo cho cả phòng
      io.to(roomId).emit('notification', {
        type: 'join',
        message: `${socket.displayName} đã tham gia phòng`,
        avatarUrl: socket.avatarUrl
      });

      // Gửi event user-joined
      socket.to(roomId).emit('user-joined', socket.id);
      io.to(roomId).emit('room-users-update', { clients: room.clients, hostId: room.hostId });
      console.log(`👤 Guest ${socket.displayName} đã vào phòng ${roomId}`);
    });

    // === JOIN SOLO WATCH ===
    socket.on('join-solo-watch', async (movieSlug, callback) => {
      if (movieSlug) {
        const isBlockedGlobally = await isBlacklistedGlobally(movieSlug);
        if (isBlockedGlobally) {
          if (callback) callback({ success: false, message: 'Phim này đã bị cấm trên toàn hệ thống!' });
          return;
        }

        if (socket.username) {
          const isBlockedPersonally = await isBlacklistedPersonally(socket.username, movieSlug);
          if (isBlockedPersonally) {
            if (callback) callback({ success: false, message: 'Phim này không thể hiển thị với tài khoản của bạn!' });
            return;
          }
        }
      }

      soloWatchers[socket.id] = {
        movieSlug: movieSlug
      };
      console.log(`👁️ User ${socket.id} đang xem solo phim ${movieSlug}`);
      if (callback) callback({ success: true });
    });

    // === PLAY ===
    socket.on('play', (currentTime) => {
      if (!socket.roomId) return;
      socket.to(socket.roomId).emit('play', currentTime);
    });

    // === PAUSE ===
    socket.on('pause', () => {
      if (!socket.roomId) return;
      socket.to(socket.roomId).emit('pause');
    });

    // === SEEK ===
    socket.on('seek', (currentTime) => {
      if (!socket.roomId) return;
      socket.to(socket.roomId).emit('seek', currentTime);
    });

    // === CHANGE EPISODE ===
    socket.on('change-episode', (epIndex) => {
      if (!socket.roomId) return;
      if (activeRooms[socket.roomId]) {
        activeRooms[socket.roomId].currentEpIndex = epIndex;
      }
      socket.to(socket.roomId).emit('change-episode', epIndex);
    });

    // === CHANGE SERVER (REQ-DUB-005: Hỗ trợ cả payload số cũ và object { serverIndex, epIndex, currentTime }) ===
    socket.on('change-server', (payload) => {
      if (!socket.roomId) return;
      const isObjectPayload = payload !== null && typeof payload === 'object';
      const serverIndex = isObjectPayload ? Number(payload.serverIndex) || 0 : Number(payload) || 0;
      const epIndex = isObjectPayload && typeof payload.epIndex === 'number' ? payload.epIndex : undefined;

      if (activeRooms[socket.roomId]) {
        activeRooms[socket.roomId].currentServerIndex = serverIndex;
        if (epIndex !== undefined && epIndex >= 0) {
          activeRooms[socket.roomId].currentEpIndex = epIndex;
        } else if (!isObjectPayload) {
          // Tương thích ngược nếu client cũ chỉ gửi số serverIndex
          activeRooms[socket.roomId].currentEpIndex = 0;
        }
      }
      socket.to(socket.roomId).emit('change-server', payload);
    });

    // === SYNC AI DUBBING (REQ-DUB-009, REQ-DUB-010, REQ-MVD-005: Đồng bộ cài đặt & chế độ giọng đọc trong phòng) ===
    socket.on('sync-ai-dubbing', (dubState) => {
      if (!socket.roomId || !dubState || typeof dubState !== 'object') return;
      const validVoiceModes = ['auto-duet', 'female', 'male'];
      const syncedVoiceMode =
        typeof dubState.voiceMode === 'string' && validVoiceModes.includes(dubState.voiceMode)
          ? dubState.voiceMode
          : undefined;

      const storedState: any = {
        enabled: Boolean(dubState.enabled),
        offset: Number(dubState.offset) || 0,
      };
      if (syncedVoiceMode) {
        storedState.voiceMode = syncedVoiceMode;
      }

      if (activeRooms[socket.roomId]) {
        activeRooms[socket.roomId].aiDubbing = storedState;
      }

      socket.to(socket.roomId).emit('sync-ai-dubbing', {
        ...storedState,
        updatedBy: socket.displayName || 'Thành viên',
      });
    });

    // === BUFFERING ===
    socket.on('buffering', () => {
      if (socket.roomId) {
        socket.to(socket.roomId).emit('partner-buffering');
        io.to(socket.roomId).emit('notification', {
          type: 'buffering',
          message: `${socket.displayName} đang tải video...`
        });
      }
    });

    socket.on('buffering-complete', () => {
      if (socket.roomId) {
        socket.to(socket.roomId).emit('partner-buffering-complete');
      }
    });

    // === CHAT MESSAGE (REQ-SEC-002, REQ-SEC-006: Gắn danh tính đã xác thực, lọc Giphy URL & giới hạn tốc độ) ===
    socket.on('chat-message', (data) => {
      if (!socket.roomId || !socket.authUser) return;

      const now = Date.now();
      while (chatTimestamps.length > 0 && now - chatTimestamps[0] > 3000) {
        chatTimestamps.shift();
      }
      if (chatTimestamps.length >= 5) {
        return; // Chặn spam quá 5 tin nhắn / 3 giây
      }

      const safeText = typeof data?.text === 'string' ? data.text.trim().slice(0, 500) : '';
      const rawGif = typeof data?.gifUrl === 'string' ? data.gifUrl.trim() : '';
      const safeGifUrl =
        rawGif && rawGif.length <= 500 && GIPHY_URL_REGEX.test(rawGif) ? rawGif : null;

      if (!safeText && !safeGifUrl) return;
      chatTimestamps.push(now);

      socket.to(socket.roomId).emit('chat-message', {
        senderId: socket.displayName || socket.authUser.username || 'Thành viên',
        avatarUrl:
          socket.avatarUrl || 'https://api.dicebear.com/7.x/avataaars/svg?seed=fallback',
        text: safeText,
        gifUrl: safeGifUrl,
        timestamp: new Date(),
      });
    });

    // === REACTION (REQ-SEC-006: Giới hạn chống spam thả tim gây giật UI) ===
    socket.on('reaction', () => {
      if (!socket.roomId) return;
      const now = Date.now();
      while (reactionTimestamps.length > 0 && now - reactionTimestamps[0] > 2000) {
        reactionTimestamps.shift();
      }
      if (reactionTimestamps.length >= 10) return;
      reactionTimestamps.push(now);
      socket.to(socket.roomId).emit('reaction');
    });

    // === DISCONNECT ===
    socket.on('disconnect', () => {
      console.log(`🔴 User ngắt kết nối: ${socket.id}`);

      // Xóa khỏi userSocketMap nếu socket này đang nắm giữ quyền
      if (socket.username && userSocketMap[socket.username] === socket.id) {
        delete userSocketMap[socket.username];
      }

      // Xóa khỏi soloWatchers nếu có
      if (soloWatchers[socket.id]) {
        delete soloWatchers[socket.id];
      }

      const roomId = socket.roomId;
      if (!roomId || !activeRooms[roomId]) return;

      const room = activeRooms[roomId];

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
        console.log(`👑 Host mới của phòng ${roomId}: ${room.hostName}`);
      }

      // Nếu không còn ai -> Xóa phòng
      if (room.clients.length === 0) {
        delete activeRooms[roomId];
        console.log(`🗑️ Phòng ${roomId} đã bị xóa (không còn ai)`);
      }
    });
  });
};
