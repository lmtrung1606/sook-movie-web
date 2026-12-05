import request from 'supertest';
import express from 'express';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { EventEmitter } from 'events';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_opt_12345';
process.env.ADMIN_JWT_SECRET = 'test_admin_jwt_secret_opt_12345';
process.env.ADMIN_USERNAME = 'testadmin';
process.env.ADMIN_PASSWORD = 'TestAdmin@123';

import setupSocket from '../socket/socketHandler';
import authRoutes from '../routes/authRoutes';
import adminRoutes from '../routes/adminRoutes';
import roomRoutes from '../routes/roomRoutes';
import { isBlacklistedGlobally, invalidateGlobalBlacklistCache } from '../services/blacklistService';

// Helper tạo mock Socket.IO in-memory chuẩn xác để kiểm thử các kịch bản crash, spam và kênh lobby
function createMockSocketServer() {
  const rooms: Record<string, Set<MockSocket>> = {};
  const socketsMap = new Map<string, MockSocket>();
  let connectionHandler: ((socket: MockSocket) => void) | null = null;

  class MockSocket extends EventEmitter {
    id: string;
    handshake: { headers: Record<string, string>; auth?: Record<string, any> };
    joinedRooms = new Set<string>();
    received: Array<{ event: string; args: any[] }> = [];
    roomId?: string;
    username?: string;
    displayName?: string;
    avatarUrl?: string;

    constructor(id: string, cookieHeader = '', authPayload: Record<string, any> = {}) {
      super();
      this.id = id;
      this.handshake = {
        headers: cookieHeader ? { cookie: cookieHeader } : {},
        auth: authPayload,
      };
    }

    join(room: string) {
      this.joinedRooms.add(room);
      if (!rooms[room]) rooms[room] = new Set();
      rooms[room].add(this);
    }

    leave(room: string) {
      this.joinedRooms.delete(room);
      rooms[room]?.delete(this);
    }

    to(room: string) {
      const sender = this;
      return {
        emit(event: string, ...args: any[]) {
          rooms[room]?.forEach((peer) => {
            if (peer.id !== sender.id) {
              peer.received.push({ event, args });
            }
          });
        },
      };
    }

    disconnect() {
      this.emit('disconnect');
      this.joinedRooms.forEach((r) => rooms[r]?.delete(this));
      this.joinedRooms.clear();
      socketsMap.delete(this.id);
    }
  }

  const io: any = {
    sockets: { sockets: socketsMap },
    on(event: string, cb: (socket: MockSocket) => void) {
      if (event === 'connection') connectionHandler = cb;
    },
    emit(event: string, ...args: any[]) {
      socketsMap.forEach((s) => s.received.push({ event, args }));
    },
    to(room: string) {
      return {
        emit(event: string, ...args: any[]) {
          rooms[room]?.forEach((s) => s.received.push({ event, args }));
        },
      };
    },
    in(room: string) {
      return {
        socketsLeave(targetRoom: string) {
          rooms[room]?.forEach((s) => s.leave(targetRoom));
        },
      };
    },
  };

  setupSocket(io);

  const connectClient = (id: string, cookieHeader = '', authPayload: Record<string, any> = {}) => {
    const sock = new MockSocket(id, cookieHeader, authPayload);
    socketsMap.set(id, sock);
    if (connectionHandler) connectionHandler(sock);
    return sock;
  };

  return { io, connectClient };
}

let mongoServer: MongoMemoryServer;
let app: express.Application;
let mockIo: any;
let connectClient: (id: string, cookieHeader?: string, authPayload?: Record<string, any>) => any;

const makeUserCookie = (username: string, displayName = username) => {
  const token = jwt.sign(
    { user: { id: `id_${username}`, username, displayName } },
    process.env.JWT_SECRET!,
    { expiresIn: '1h' }
  );
  return `token=${token}`;
};

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create({ spawn: { timeout: 60000 } });
  await mongoose.connect(mongoServer.getUri());

  const socketEnv = createMockSocketServer();
  mockIo = socketEnv.io;
  connectClient = socketEnv.connectClient;

  app = express();
  app.use(cookieParser());
  app.use(express.json());
  app.set('io', mockIo);

  app.use('/api/auth', authRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/rooms', roomRoutes);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

// ============================================================================
// SUITE 1: REQ-OPT-001 — Chống sập Server khi Socket nhận payload thiếu/lỗi
// ============================================================================
describe('REQ-OPT-001: Socket.IO malformed & null payload resilience', () => {
  test('REQ-OPT-001: join-room with undefined, null, or empty roomId should NOT throw or crash', async () => {
    const client = connectClient('crash-test-1');

    const resUndefined: any = await new Promise((resolve) => {
      client.emit('join-room', undefined, resolve);
    });
    expect(resUndefined.success).toBe(false);

    const resNull: any = await new Promise((resolve) => {
      client.emit('join-room', null, resolve);
    });
    expect(resNull.success).toBe(false);

    const resEmptyRoom: any = await new Promise((resolve) => {
      client.emit('join-room', { roomId: '   ' }, resolve);
    });
    expect(resEmptyRoom.success).toBe(false);

    // Không truyền callback cũng không được throw lỗi
    expect(() => client.emit('join-room', undefined)).not.toThrow();

    client.disconnect();
  });

  test('REQ-OPT-001: join-solo-watch, chat-message, play, seek with invalid payloads should NOT throw', async () => {
    const host = connectClient('crash-test-host', makeUserCookie('crashhost'));
    await new Promise((resolve) => {
      host.emit('join-room', { roomId: 'safe-room-1', movieSlug: 'test-movie' }, resolve);
    });

    const soloRes: any = await new Promise((resolve) => {
      host.emit('join-solo-watch', null, resolve);
    });
    expect(soloRes.success).toBe(false);

    expect(() => {
      host.emit('chat-message');
      host.emit('chat-message', null);
      host.emit('chat-message', { text: '   ' });
      host.emit('play', 'not-a-number');
      host.emit('seek', -50);
      host.emit('seek', NaN);
      host.emit('change-episode', 'invalid');
      host.emit('change-server', -1);
    }).not.toThrow();

    host.disconnect();
  });
});

// ============================================================================
// SUITE 2: REQ-OPT-002 — Chống spam Socket & cắt giới hạn độ dài tin nhắn
// ============================================================================
describe('REQ-OPT-002: Per-socket rate limiting & chat message sanitization', () => {
  test('REQ-OPT-002: reaction spam > 5 events/sec should be throttled and long chat truncated to 500 chars', async () => {
    const host = connectClient('spam-host', makeUserCookie('spamhost'));
    const guest = connectClient('spam-guest', makeUserCookie('spamguest'));

    await new Promise((r) => host.emit('join-room', { roomId: 'spam-room', movieSlug: 'safe-slug' }, r));
    await new Promise((r) => guest.emit('join-room', { roomId: 'spam-room', movieSlug: 'safe-slug' }, r));
    guest.received = [];

    // Bắn dồn dập 20 reaction liên tiếp trong < 1s -> chỉ tối đa 5 sự kiện được chuyển tiếp
    for (let i = 0; i < 20; i++) {
      host.emit('reaction');
    }
    const reactionsReceived = guest.received.filter((e: any) => e.event === 'reaction');
    expect(reactionsReceived.length).toBe(5);

    // Gửi tin nhắn dài 1000 ký tự và spam 10 tin liên tiếp -> chỉ nhận tối đa 5 tin, độ dài <= 500
    guest.received = [];
    const hugeText = 'A'.repeat(1000);
    for (let i = 0; i < 10; i++) {
      host.emit('chat-message', { username: 'host', text: hugeText });
    }
    const chatsReceived = guest.received.filter((e: any) => e.event === 'chat-message');
    expect(chatsReceived.length).toBe(5);
    expect(chatsReceived[0].args[0].text.length).toBe(500);

    host.disconnect();
    guest.disconnect();
  });
});

// ============================================================================
// SUITE 3: REQ-OPT-003 & REQ-OPT-004 — Kênh Socket Push cho Sảnh chờ (Lobby)
// ============================================================================
describe('REQ-OPT-003 & REQ-OPT-004: Real-time Lobby channel push & throttle', () => {
  test('REQ-OPT-004: lobby watcher receives throttled lobby-updated on public room changes, NOT private rooms', async () => {
    // Chờ timer throttle 500ms tồn đọng từ test suite trước xả hết
    await new Promise((r) => setTimeout(r, 550));

    const lobbyViewer = connectClient('lobby-viewer-1');
    lobbyViewer.emit('join-lobby');
    lobbyViewer.received = [];

    // Tạo phòng Private -> KHÔNG phát lobby-updated
    const privateHost = connectClient('priv-host', makeUserCookie('privhost'));
    await new Promise((r) =>
      privateHost.emit('join-room', { roomId: 'priv-1', isPrivate: true, roomPassword: '123' }, r)
    );
    await new Promise((r) => setTimeout(r, 600));
    expect(lobbyViewer.received.filter((e: any) => e.event === 'lobby-updated').length).toBe(0);

    // Tạo liên tiếp 3 phòng Public trong 50ms -> được gom (throttle 500ms) thành đúng 1 tín hiệu lobby-updated
    const pubHost1 = connectClient('pub-host-1', makeUserCookie('pubhost1'));
    const pubHost2 = connectClient('pub-host-2', makeUserCookie('pubhost2'));
    const pubHost3 = connectClient('pub-host-3', makeUserCookie('pubhost3'));
    await new Promise((r) => pubHost1.emit('join-room', { roomId: 'pub-1', isPrivate: false }, r));
    await new Promise((r) => pubHost2.emit('join-room', { roomId: 'pub-2', isPrivate: false }, r));
    await new Promise((r) => pubHost3.emit('join-room', { roomId: 'pub-3', isPrivate: false }, r));

    await new Promise((r) => setTimeout(r, 650));
    const updates = lobbyViewer.received.filter((e: any) => e.event === 'lobby-updated');
    expect(updates.length).toBe(1);

    // Rời kênh lobby -> không nhận thêm thông báo nữa
    lobbyViewer.emit('leave-lobby');
    lobbyViewer.received = [];
    pubHost1.disconnect();
    pubHost2.disconnect();
    pubHost3.disconnect();
    privateHost.disconnect();

    await new Promise((r) => setTimeout(r, 650));
    expect(lobbyViewer.received.filter((e: any) => e.event === 'lobby-updated').length).toBe(0);
    lobbyViewer.disconnect();
  });
});

// ============================================================================
// SUITE 4: REQ-OPT-007 — Hợp nhất Cache Blacklist (REST + Socket xóa tức thì)
// ============================================================================
describe('REQ-OPT-007: Unified Global Blacklist Cache invalidation', () => {
  test('REQ-OPT-007: Admin adding/removing blacklist immediately updates both public API, room filter, and socket check', async () => {
    invalidateGlobalBlacklistCache();

    const adminToken = jwt.sign(
      { role: 'admin', username: 'testadmin' },
      process.env.ADMIN_JWT_SECRET!,
      { expiresIn: '1h' }
    );

    // Mở sẵn 1 phòng chiếu phim 'phim-sap-bi-cam'
    const host = connectClient('bl-room-host', makeUserCookie('blhost'));
    await new Promise((r) =>
      host.emit('join-room', { roomId: 'room-bl-test', movieSlug: 'phim-sap-bi-cam', isPrivate: false }, r)
    );

    // Lần 1: Warm-up cả 2 luồng đọc cache
    const pubBefore = await request(app).get('/api/admin/blacklist/public');
    expect(pubBefore.body.movieSlugs).not.toContain('phim-sap-bi-cam');
    expect(await isBlacklistedGlobally('phim-sap-bi-cam')).toBe(false);

    const roomsBefore = await request(app).get('/api/rooms');
    expect(roomsBefore.body.some((r: any) => r.roomId === 'room-bl-test')).toBe(true);

    // Admin thêm 'phim-sap-bi-cam' vào Global Blacklist
    const addRes = await request(app)
      .post('/api/admin/blacklist')
      .set('Cookie', [`admin_token=${adminToken}`])
      .send({ type: 'movie', slug: 'phim-sap-bi-cam', name: 'Phim Bị Cấm' });
    expect(addRes.status).toBe(201);
    const createdId = addRes.body._id;

    // Ngay lập tức (không bị trễ 5 phút): cả Socket service, Public API và GET /api/rooms đều chặn
    expect(await isBlacklistedGlobally('phim-sap-bi-cam')).toBe(true);

    const pubAfterAdd = await request(app).get('/api/admin/blacklist/public');
    expect(pubAfterAdd.body.movieSlugs).toContain('phim-sap-bi-cam');

    const roomsAfterAdd = await request(app).get('/api/rooms');
    expect(roomsAfterAdd.body.some((r: any) => r.roomId === 'room-bl-test')).toBe(false);

    // Admin gỡ khỏi Global Blacklist -> Mở chặn ngay lập tức
    const delRes = await request(app)
      .delete(`/api/admin/blacklist/${createdId}`)
      .set('Cookie', [`admin_token=${adminToken}`]);
    expect(delRes.status).toBe(200);

    expect(await isBlacklistedGlobally('phim-sap-bi-cam')).toBe(false);
    host.disconnect();
  });
});

// ============================================================================
// SUITE 5: REQ-OPT-006 — Tối ưu lưu Lịch sử xem & Bảo toàn giới hạn 50 phim
// ============================================================================
describe('REQ-OPT-006: Lean Watch History sync & 50-item pruning', () => {
  let userCookie: string;

  beforeAll(async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ username: 'historyoptuser', password: 'Password123' });

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ username: 'historyoptuser', password: 'Password123' });

    const cookies = loginRes.headers['set-cookie'];
    userCookie = Array.isArray(cookies) ? cookies[0] : cookies;
  });

  test('REQ-OPT-006: syncs new history, updates existing movie time, and prunes > 50 movies', async () => {
    // 1. Thêm phim đầu tiên
    const res1 = await request(app)
      .post('/api/auth/history')
      .set('Cookie', [userCookie])
      .send({ slug: 'movie-0', name: 'Movie 0', thumb_url: 'thumb0.jpg', episodeIndex: 0, time: 65 });
    expect(res1.status).toBe(200);
    expect(res1.body.watchHistory).toHaveLength(1);
    expect(res1.body.watchHistory[0].time).toBe(65);

    // 2. Cập nhật tiến trình phim đã có
    const resUpdate = await request(app)
      .post('/api/auth/history')
      .set('Cookie', [userCookie])
      .send({ slug: 'movie-0', name: 'Movie 0', thumb_url: 'thumb0.jpg', episodeIndex: 1, time: 180 });
    expect(resUpdate.status).toBe(200);
    expect(resUpdate.body.watchHistory).toHaveLength(1);
    expect(resUpdate.body.watchHistory[0].episodeIndex).toBe(1);
    expect(resUpdate.body.watchHistory[0].time).toBe(180);

    // 3. Đẩy 52 bộ phim khác nhau -> đảm bảo cắt tỉa giữ đúng tối đa 50 phim (REQ-AUTH-008)
    for (let i = 1; i <= 52; i++) {
      await request(app)
        .post('/api/auth/history')
        .set('Cookie', [userCookie])
        .send({ slug: `movie-${i}`, name: `Movie ${i}`, thumb_url: 't.jpg', episodeIndex: 0, time: 30 + i });
    }

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Cookie', [userCookie]);
    expect(meRes.status).toBe(200);
    expect(meRes.body.watchHistory).toHaveLength(50);
  });
});

// ============================================================================
// SUITE 6: REQ-OPT-008 — Kiểm chứng ngưỡng Rate Limiter Production (300 req/15m)
// ============================================================================
describe('REQ-OPT-008: Production API Rate Limiter threshold', () => {
  test('REQ-OPT-008: apiLimiter uses 300 max requests per 15m in production while preserving strict login/register limits', async () => {
    const prevEnv = process.env.NODE_ENV;
    try {
      jest.resetModules();
      process.env.NODE_ENV = 'production';
      const prodLimiterModule = await import('../middleware/rateLimiter');

      const probeApp = express();
      probeApp.use('/api', prodLimiterModule.apiLimiter, (_req, res) => res.json({ ok: true }));

      const res = await request(probeApp).get('/api/ping');
      expect(res.status).toBe(200);
      // Standard RateLimit-Limit header must reflect 300 on production
      expect(res.headers['ratelimit-limit']).toBe('300');
    } finally {
      process.env.NODE_ENV = prevEnv;
      jest.resetModules();
    }
  });
});

// ============================================================================
// SUITE 7: REQ-OPT-010 — Kiểm chứng Log Quản trị, Vòng đời & Không log rác
// ============================================================================
describe('REQ-OPT-010: Structured [ADMIN]/[LOBBY]/[SOLO]/[ROOM] logging & zero high-freq spam', () => {
  test('REQ-OPT-010: logs failed/successful admin login & logout without leaking password, and does NOT log playback/chat/stats', async () => {
    const logSpy = jest.spyOn(console, 'log');
    const warnSpy = jest.spyOn(console, 'warn');

    try {
      // 1. Sai mật khẩu Admin -> ghi cảnh báo [ADMIN], KHÔNG lộ chuỗi mật khẩu gửi lên
      await request(app)
        .post('/api/admin/login')
        .send({ username: 'hacker_probe', password: 'SuperSecretAttempt999' });

      const warnMessages = warnSpy.mock.calls.map((c) => String(c[0]));
      expect(warnMessages.some((m) => m.includes('[ADMIN]') && m.includes('hacker_probe'))).toBe(true);
      expect(warnMessages.some((m) => m.includes('SuperSecretAttempt999'))).toBe(false);

      // 2. Đăng nhập & Đăng xuất Admin hợp lệ -> ghi rõ [ADMIN]
      const okRes = await request(app)
        .post('/api/admin/login')
        .send({ username: 'testadmin', password: 'TestAdmin@123' });
      expect(okRes.status).toBe(200);
      const adminCookie = Array.isArray(okRes.headers['set-cookie'])
        ? okRes.headers['set-cookie'][0]
        : okRes.headers['set-cookie'];

      // Gọi API đọc lặp lại (stats / verify / maintenance) -> KHÔNG sinh log rác
      logSpy.mockClear();
      await request(app).get('/api/admin/stats').set('Cookie', [adminCookie]);
      await request(app).get('/api/admin/verify').set('Cookie', [adminCookie]);
      await request(app).get('/api/admin/maintenance');
      expect(logSpy).not.toHaveBeenCalled();

      // Đăng xuất Admin -> có log [ADMIN]
      await request(app).post('/api/admin/logout');
      expect(logSpy.mock.calls.map((c) => String(c[0])).some((m) => m.includes('[ADMIN]') && m.includes('Đăng xuất'))).toBe(true);

      // 3. Vòng đời Socket (Lobby -> Phòng -> Play/Seek/Chat/Reaction -> Thoát)
      logSpy.mockClear();
      const viewer = connectClient('log-check-1', makeUserCookie('trung', 'Trung'));
      viewer.emit('join-lobby');
      viewer.emit('leave-lobby');
      await new Promise((r) =>
        viewer.emit('join-room', { roomId: 'log-room', movieSlug: 'conan-movie', displayName: 'Trung' }, r)
      );

      const lifecycleLogs = logSpy.mock.calls.map((c) => String(c[0]));
      expect(lifecycleLogs.some((m) => m.includes('[LOBBY]') && m.includes('Online:'))).toBe(true);
      expect(lifecycleLogs.some((m) => m.includes('[ROOM]') && m.includes('conan-movie') && m.includes('PUBLIC'))).toBe(true);

      // Các thao tác tần suất cao (play, pause, seek, reaction, chat) -> 0 dòng log!
      logSpy.mockClear();
      viewer.emit('play', 12);
      viewer.emit('pause');
      viewer.emit('seek', 45);
      viewer.emit('reaction');
      viewer.emit('chat-message', { displayName: 'Trung', text: 'Phim hay quá!' });
      expect(logSpy).not.toHaveBeenCalled();

      // Ngắt kết nối -> báo rõ rời từ Phòng #log-room kèm tổng kết nối còn lại
      viewer.disconnect();
      const disconnectLogs = logSpy.mock.calls.map((c) => String(c[0]));
      expect(disconnectLogs.some((m) => m.includes('[SOCKET]') && m.includes('từ Phòng #log-room') && m.includes('Online:'))).toBe(true);

      // 4. User đã đăng nhập kết nối qua cookie JWT vào xem Solo -> hiển thị đúng tên User trên log [SOLO]
      logSpy.mockClear();
      const signedUserJwt = jwt.sign(
        { user: { id: 'u1', username: 'minh1606', displayName: 'Minh Trung' } },
        process.env.JWT_SECRET!,
        { expiresIn: '1h' }
      );
      const authSoloViewer = connectClient('solo-auth-1', `token=${signedUserJwt}`);
      await new Promise((r) => authSoloViewer.emit('join-solo-watch', 'dao-hai-tac', r));
      authSoloViewer.disconnect();

      const soloLogs = logSpy.mock.calls.map((c) => String(c[0]));
      expect(soloLogs.some((m) => m.includes('[SOLO]') && m.includes('minh1606') && m.includes('dao-hai-tac'))).toBe(true);
      expect(soloLogs.some((m) => m.includes('[SOCKET]') && m.includes('Minh Trung') && m.includes('từ Solo: dao-hai-tac'))).toBe(true);
    } finally {
      logSpy.mockRestore();
      warnSpy.mockRestore();
    }
  });
});

// ============================================================================
// SUITE 8: REQ-AUTH-010..012 — Chạy mượt trên Chrome Ẩn danh & Safari ITP (Vé Socket 60s)
// ============================================================================
describe('REQ-AUTH-010..012: Short-lived Socket Auth Ticket when Third-Party Cookies are blocked', () => {
  test('REQ-AUTH-011 & REQ-AUTH-012: issues 60s socket-ticket via First-Party cookie and authenticates join-room/chat WITHOUT any cookie on WebSocket', async () => {
    // 1. Chưa đăng nhập gọi /api/auth/socket-ticket -> phải bị từ chối 401
    const unauthTicketRes = await request(app).get('/api/auth/socket-ticket');
    expect(unauthTicketRes.status).toBe(401);

    // 2. Đăng ký & đăng nhập nhận First-Party cookie
    await request(app)
      .post('/api/auth/register')
      .send({ username: 'incognitouser', password: 'Password123' });
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ username: 'incognitouser', password: 'Password123' });
    const cookie = Array.isArray(loginRes.headers['set-cookie'])
      ? loginRes.headers['set-cookie'][0]
      : loginRes.headers['set-cookie'];

    // 3. Lấy vé ngắn hạn 60s qua First-Party /api/auth/socket-ticket
    const ticketRes = await request(app)
      .get('/api/auth/socket-ticket')
      .set('Cookie', [cookie]);
    expect(ticketRes.status).toBe(200);
    expect(typeof ticketRes.body.ticket).toBe('string');

    // Kiểm tra payload vé có purpose='socket-ticket' và thời hạn đúng 60s
    const decodedTicket: any = jwt.verify(ticketRes.body.ticket, process.env.JWT_SECRET!);
    expect(decodedTicket.purpose).toBe('socket-ticket');
    expect(decodedTicket.exp - decodedTicket.iat).toBe(60);

    // 4. Giả lập Chrome Ẩn danh / Safari iOS: cookieHeader RỖNG '', chỉ gửi handshake.auth.ticket
    const incognitoHost = connectClient('incog-1', '', { ticket: ticketRes.body.ticket });
    const joinRes: any = await new Promise((r) =>
      incognitoHost.emit(
        'join-room',
        { roomId: 'incog-room-1', movieSlug: 'hiep-si-mat-na', username: 'spoofed_other' },
        r
      )
    );
    expect(joinRes.success).toBe(true);
    expect(joinRes.isHost).toBe(true);
    // Đảm bảo danh tính gắn cứng theo ticket ('incognitouser'), không bị mạo danh
    expect(incognitoHost.username).toBe('incognitouser');

    // 5. Kiểm tra bảo mật: Không chấp nhận token thường (thiếu purpose='socket-ticket') nhét vào auth.ticket
    const normalToken = jwt.sign(
      { user: { id: 'u99', username: 'wrongpurpose' } },
      process.env.JWT_SECRET!,
      { expiresIn: '1d' }
    );
    const badTicketSock = connectClient('bad-ticket-1', '', { ticket: normalToken });
    const badJoinRes: any = await new Promise((r) =>
      badTicketSock.emit('join-room', { roomId: 'incog-room-2' }, r)
    );
    expect(badJoinRes.success).toBe(false);

    incognitoHost.disconnect();
    badTicketSock.disconnect();
  });
});


