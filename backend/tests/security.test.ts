import request from 'supertest';
import express from 'express';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

// Set env vars BEFORE importing modules that depend on them
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_12345';
process.env.ADMIN_JWT_SECRET = 'test_admin_jwt_secret_12345';
process.env.ADMIN_USERNAME = 'testadmin';
process.env.ADMIN_PASSWORD = 'TestAdmin@123';

import authMiddleware from '../middleware/authMiddleware';
import adminAuthMiddleware from '../middleware/adminAuthMiddleware';
import authRoutes from '../routes/authRoutes';
import adminRoutes from '../routes/adminRoutes';
import userRoutes from '../routes/userRoutes';
import User from '../models/User';
import setupSocket from '../socket/socketHandler';
import {
  isAllowedCorsOrigin,
  constantTimeCompare,
} from '../utils/securityHelpers';

let mongoServer: MongoMemoryServer;
let app: express.Application;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create({ spawn: { timeout: 60000 } });
  const mongoUri = mongoServer.getUri();
  await mongoose.connect(mongoUri);

  app = express();
  app.use(cookieParser());
  app.use(express.json());

  // Mock io for admin routes that access socket data
  app.set('io', {
    getPublicRooms: () => [],
    getAllRoomsCount: () => 0,
    getTotalOnlineUsers: () => 0,
    getSoloStats: () => ({ count: 0, movies: 0 }),
    getAllRooms: () => [],
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/users', userRoutes);

  // Test endpoints using raw middleware
  app.get('/api/test/user-protected', authMiddleware, (req: any, res) => {
    res.json({ message: 'Access granted', user: req.user });
  });

  app.get('/api/test/admin-protected', adminAuthMiddleware, (req: any, res) => {
    res.json({ message: 'Admin access granted', admin: req.admin });
  });
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

// ============================================================
// TEST SUITE 1: Auth Middleware — Cookie-only authentication
// ============================================================
describe('Auth Middleware — Cookie-only authentication', () => {
  test('should REJECT request without any token (401)', async () => {
    const res = await request(app).get('/api/test/user-protected');
    expect(res.status).toBe(401);
    expect(res.body.message).toContain('token');
  });

  test('should REJECT request with invalid cookie token (401)', async () => {
    const res = await request(app)
      .get('/api/test/user-protected')
      .set('Cookie', ['token=this_is_an_invalid_jwt_token']);
    expect(res.status).toBe(401);
  });

  test('should REJECT request with token in x-auth-token header — header auth disabled (401)', async () => {
    const validToken = jwt.sign(
      { user: { id: 'test123', username: 'testuser' } },
      process.env.JWT_SECRET!,
      { expiresIn: '1h' }
    );
    // Token sent via header, NOT cookie — must be rejected
    const res = await request(app)
      .get('/api/test/user-protected')
      .set('x-auth-token', validToken);
    expect(res.status).toBe(401);
  });

  test('should ACCEPT request with valid token in cookie (200)', async () => {
    const validToken = jwt.sign(
      { user: { id: 'test123', username: 'testuser' } },
      process.env.JWT_SECRET!,
      { expiresIn: '1h' }
    );
    const res = await request(app)
      .get('/api/test/user-protected')
      .set('Cookie', [`token=${validToken}`]);
    expect(res.status).toBe(200);
    expect(res.body.user.username).toBe('testuser');
  });
});

// ============================================================
// TEST SUITE 2: Admin Auth Middleware — Cookie-only + role check
// ============================================================
describe('Admin Auth Middleware — Cookie-only + role check', () => {
  test('should REJECT request without admin token (401)', async () => {
    const res = await request(app).get('/api/test/admin-protected');
    expect(res.status).toBe(401);
  });

  test('should REJECT request with token in x-admin-token header — header auth disabled (401)', async () => {
    const validToken = jwt.sign(
      { role: 'admin', username: 'testadmin' },
      process.env.ADMIN_JWT_SECRET!,
      { expiresIn: '1h' }
    );
    const res = await request(app)
      .get('/api/test/admin-protected')
      .set('x-admin-token', validToken);
    expect(res.status).toBe(401);
  });

  test('should REJECT admin token signed with USER JWT secret — wrong secret (401)', async () => {
    const wrongToken = jwt.sign(
      { role: 'admin', username: 'testadmin' },
      process.env.JWT_SECRET!, // User secret, NOT admin secret
      { expiresIn: '1h' }
    );
    const res = await request(app)
      .get('/api/test/admin-protected')
      .set('Cookie', [`admin_token=${wrongToken}`]);
    expect(res.status).toBe(401);
  });

  test('should REJECT token with wrong role (403)', async () => {
    const wrongRoleToken = jwt.sign(
      { role: 'user', username: 'testadmin' },
      process.env.ADMIN_JWT_SECRET!,
      { expiresIn: '1h' }
    );
    const res = await request(app)
      .get('/api/test/admin-protected')
      .set('Cookie', [`admin_token=${wrongRoleToken}`]);
    expect(res.status).toBe(403);
  });

  test('should ACCEPT valid admin token in cookie (200)', async () => {
    const validToken = jwt.sign(
      { role: 'admin', username: 'testadmin' },
      process.env.ADMIN_JWT_SECRET!,
      { expiresIn: '1h' }
    );
    const res = await request(app)
      .get('/api/test/admin-protected')
      .set('Cookie', [`admin_token=${validToken}`]);
    expect(res.status).toBe(200);
    expect(res.body.admin.role).toBe('admin');
  });
});

// ============================================================
// TEST SUITE 3: Admin Login API
// ============================================================
describe('Admin Login API — No token in response body', () => {
  test('should REJECT wrong credentials (401)', async () => {
    const res = await request(app)
      .post('/api/admin/login')
      .send({ username: 'wronguser', password: 'wrongpass' });
    expect(res.status).toBe(401);
  });

  test('should login successfully — HttpOnly cookie set, NO token in body', async () => {
    const res = await request(app)
      .post('/api/admin/login')
      .send({ username: 'testadmin', password: 'TestAdmin@123' });
    expect(res.status).toBe(200);
    expect(res.body.username).toBe('testadmin');
    // CRITICAL: Token must NOT be in response body
    expect(res.body.token).toBeUndefined();

    // HttpOnly cookie must be set
    const cookies = res.headers['set-cookie'];
    expect(cookies).toBeDefined();
    const adminCookie = Array.isArray(cookies)
      ? cookies.find((c: string) => c.startsWith('admin_token='))
      : cookies.startsWith('admin_token=') ? cookies : undefined;
    expect(adminCookie).toBeDefined();
    expect(adminCookie).toMatch(/HttpOnly/i);
  });

  test('should verify admin session via /api/admin/verify', async () => {
    const validToken = jwt.sign(
      { role: 'admin', username: 'testadmin' },
      process.env.ADMIN_JWT_SECRET!,
      { expiresIn: '1h' }
    );
    const res = await request(app)
      .get('/api/admin/verify')
      .set('Cookie', [`admin_token=${validToken}`]);
    expect(res.status).toBe(200);
    expect(res.body.authenticated).toBe(true);
    expect(res.body.username).toBe('testadmin');
  });
});

// ============================================================
// TEST SUITE 4: User Login API
// ============================================================
describe('User Login API — No token in response body', () => {
  // Register a test user first
  beforeAll(async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ username: 'securitytestuser', password: 'TestPass123' });
  });

  test('should REJECT wrong password (400)', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'securitytestuser', password: 'wrongpassword' });
    expect(res.status).toBe(400);
  });

  test('should login successfully — HttpOnly cookie set, NO token in body', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'securitytestuser', password: 'TestPass123' });
    expect(res.status).toBe(200);
    expect(res.body.user).toBeDefined();
    expect(res.body.user.username).toBe('securitytestuser');
    // CRITICAL: Token must NOT be in response body
    expect(res.body.token).toBeUndefined();

    // HttpOnly cookie must be set
    const cookies = res.headers['set-cookie'];
    expect(cookies).toBeDefined();
    const tokenCookie = Array.isArray(cookies)
      ? cookies.find((c: string) => c.startsWith('token='))
      : cookies.startsWith('token=') ? cookies : undefined;
    expect(tokenCookie).toBeDefined();
    expect(tokenCookie).toMatch(/HttpOnly/i);
  });

  test('should NOT accept token signed with old hardcoded fallback secret', async () => {
    const fakeToken = jwt.sign(
      { user: { id: 'fake123', username: 'hacker' } },
      'fallback_secret_key_sook_movie', // The OLD hardcoded secret
      { expiresIn: '1h' }
    );
    const res = await request(app)
      .get('/api/test/user-protected')
      .set('Cookie', [`token=${fakeToken}`]);
    expect(res.status).toBe(401);
  });
});

// ============================================================
// TEST SUITE 5: Security Hardening Audit (REQ-SEC-001..006)
// ============================================================
describe('Full-Stack Security Hardening (REQ-SEC-001..006)', () => {
  test('[REQ-SEC-001 & REQ-DOM-001] CORS strict whitelist allows sook-prv-9x4m7k.vercel.app and rejects old/foreign *.vercel.app domains', () => {
    expect(isAllowedCorsOrigin('https://sook-prv-9x4m7k.vercel.app', { nodeEnv: 'production' })).toBe(true);
    expect(
      isAllowedCorsOrigin('https://sook-movie-web-git-main-lmtrung1606s-projects.vercel.app', {
        nodeEnv: 'production',
      })
    ).toBe(true);
    expect(
      isAllowedCorsOrigin('https://sook-movie-4vimmuroi-lmtrung1606s-projects.vercel.app', {
        nodeEnv: 'production',
      })
    ).toBe(true);

    // Chặn tuyệt đối các domain cũ (sookk-web, sook-movie-web), các trang lạ trên Vercel và localhost khi đang ở môi trường production
    expect(isAllowedCorsOrigin('https://sookk-web.vercel.app', { nodeEnv: 'production' })).toBe(false);
    expect(isAllowedCorsOrigin('https://sook-movie-web.vercel.app', { nodeEnv: 'production' })).toBe(false);
    expect(isAllowedCorsOrigin('https://evil-attacker.vercel.app', { nodeEnv: 'production' })).toBe(false);
    expect(isAllowedCorsOrigin('https://sook-prv-9x4m7k.vercel.app.evil.com', { nodeEnv: 'production' })).toBe(false);
    expect(isAllowedCorsOrigin('http://localhost:5173', { nodeEnv: 'production' })).toBe(false);

    // Vẫn cho phép localhost ở môi trường dev
    expect(isAllowedCorsOrigin('http://localhost:5173', { nodeEnv: 'development' })).toBe(true);
  });

  test('[REQ-SEC-004] Cross-site HTTPS logout clears cookies with SameSite=None and Secure, and prevents username enumeration', async () => {
    const logoutUserRes = await request(app)
      .post('/api/auth/logout')
      .set('Origin', 'https://sook-prv-9x4m7k.vercel.app');
    expect(logoutUserRes.status).toBe(200);
    const userSetCookie = String(logoutUserRes.headers['set-cookie'] || '');
    expect(userSetCookie).toMatch(/SameSite=None/i);
    expect(userSetCookie).toMatch(/Secure/i);

    const logoutAdminRes = await request(app)
      .post('/api/admin/logout')
      .set('Origin', 'https://sook-prv-9x4m7k.vercel.app');
    expect(logoutAdminRes.status).toBe(200);
    const adminSetCookie = String(logoutAdminRes.headers['set-cookie'] || '');
    expect(adminSetCookie).toMatch(/SameSite=None/i);
    expect(adminSetCookie).toMatch(/Secure/i);

    // Kiểm tra chống dò tài khoản (Username Enumeration): 2 lỗi trả cùng 1 nội dung thông báo
    const nonExistRes = await request(app)
      .post('/api/auth/login')
      .send({ username: 'ghost_user_999', password: 'wrongpassword' });
    const wrongPassRes = await request(app)
      .post('/api/auth/login')
      .send({ username: 'securitytestuser', password: 'wrongpassword' });
    expect(nonExistRes.body.message).toBe(wrongPassRes.body.message);

    // Kiểm tra constantTimeCompare an toàn với chuỗi khác độ dài
    expect(constantTimeCompare('short', 'very_long_password_12345')).toBe(false);
    expect(constantTimeCompare('ExactMatch@1', 'ExactMatch@1')).toBe(true);
  });

  test('[REQ-SEC-005] Personal Blacklist ignores spoofed x-user-id header and honors only signed JWT cookie', async () => {
    const victim = await User.findOne({ username: 'securitytestuser' });
    expect(victim).toBeTruthy();
    victim!.personalBlacklist = {
      movieSlugs: ['phim-bi-chan-rieng'],
      categorySlugs: [],
      countrySlugs: [],
    } as any;
    await victim!.save();

    // Kẻ lạ gắn x-user-id giả mạo không có JWT cookie -> KHÔNG được lộ phim-bi-chan-rieng
    const spoofedRes = await request(app)
      .get('/api/admin/blacklist/public')
      .set('x-user-id', String(victim!._id));
    expect(spoofedRes.status).toBe(200);
    expect(spoofedRes.body.movieSlugs).not.toContain('phim-bi-chan-rieng');

    // Chính chủ có JWT cookie hợp lệ -> nhận đúng danh sách chặn cá nhân
    const validToken = jwt.sign(
      { user: { id: String(victim!._id), username: victim!.username } },
      process.env.JWT_SECRET!,
      { expiresIn: '1h' }
    );
    const authRes = await request(app)
      .get('/api/admin/blacklist/public')
      .set('Cookie', [`token=${validToken}`]);
    expect(authRes.status).toBe(200);
    expect(authRes.body.movieSlugs).toContain('phim-bi-chan-rieng');
  });

  test('[REQ-SEC-006] Profile update rejects javascript:/HTTP avatarUrl and HTML tags in displayName', async () => {
    const victim = await User.findOne({ username: 'securitytestuser' });
    const validToken = jwt.sign(
      { user: { id: String(victim!._id), username: victim!.username } },
      process.env.JWT_SECRET!,
      { expiresIn: '1h' }
    );

    const jsAvatarRes = await request(app)
      .put('/api/users/profile')
      .set('Cookie', [`token=${validToken}`])
      .send({ displayName: 'CleanName', avatarUrl: 'javascript:alert(1)' });
    expect(jsAvatarRes.status).toBe(400);

    const htmlNameRes = await request(app)
      .put('/api/users/profile')
      .set('Cookie', [`token=${validToken}`])
      .send({ displayName: '<img src=x onerror=alert(1)>' });
    expect(htmlNameRes.status).toBe(400);

    const validProfileRes = await request(app)
      .put('/api/users/profile')
      .set('Cookie', [`token=${validToken}`])
      .send({
        displayName: 'Minh Trung',
        avatarUrl: 'https://api.dicebear.com/7.x/avataaars/svg?seed=trung',
      });
    expect(validProfileRes.status).toBe(200);
  });

  test('[REQ-SEC-002 & REQ-SEC-006] Socket.IO rejects unauthenticated join-room, prevents username spoofing, and strips untrusted gifUrl', async () => {
    let connectionHandler: ((s: any) => void) | null = null;
    const rooms = new Map<string, Set<any>>();
    const fakeIo: any = {
      sockets: { sockets: new Map() },
      on: (ev: string, cb: any) => {
        if (ev === 'connection') connectionHandler = cb;
      },
      to: (roomId: string) => ({
        emit: (ev: string, payload: any) => {
          (rooms.get(roomId) || new Set()).forEach((m) => m.received.push({ ev, payload }));
        },
      }),
      emit: jest.fn(),
    };
    setupSocket(fakeIo);

    const makeSock = (id: string, cookieStr?: string) => {
      const handlers: Record<string, any> = {};
      const sock: any = {
        id,
        handshake: { headers: cookieStr ? { cookie: cookieStr } : {} },
        received: [],
        disconnect: jest.fn(),
        on: (ev: string, fn: any) => {
          handlers[ev] = fn;
        },
        join: (r: string) => {
          if (!rooms.has(r)) rooms.set(r, new Set());
          rooms.get(r)!.add(sock);
        },
        to: (r: string) => ({
          emit: (ev: string, payload: any) => {
            (rooms.get(r) || new Set()).forEach((m) => {
              if (m !== sock) m.received.push({ ev, payload });
            });
          },
        }),
        emit: (ev: string, payload: any) => sock.received.push({ ev, payload }),
        trigger: async (ev: string, ...args: any[]) => handlers[ev]?.(...args),
      };
      fakeIo.sockets.sockets.set(id, sock);
      connectionHandler!(sock);
      return sock;
    };

    // 1. Socket không có JWT cookie cố tình join-room giả danh 'alice' -> PHẢI bị từ chối!
    const unauthSock = makeSock('unauth-1');
    let unauthRes: any;
    await unauthSock.trigger(
      'join-room',
      { roomId: 'sec-room', username: 'alice', displayName: 'Fake Alice' },
      (r: any) => {
        unauthRes = r;
      }
    );
    expect(unauthRes.success).toBe(false);

    // 2. Alice thật vào phòng với JWT cookie hợp lệ
    const aliceToken = jwt.sign(
      { user: { id: 'u1', username: 'alice', displayName: 'Alice' } },
      process.env.JWT_SECRET!
    );
    const aliceSock = makeSock('alice-sock', `token=${aliceToken}`);
    let aliceJoin: any;
    await aliceSock.trigger('join-room', { roomId: 'sec-room' }, (r: any) => {
      aliceJoin = r;
    });
    expect(aliceJoin.success).toBe(true);

    // 3. Mallory có tài khoản riêng nhưng cố tình truyền username='alice' để đá Alice khỏi phòng -> KHÔNG đá được Alice!
    const malloryToken = jwt.sign(
      { user: { id: 'u2', username: 'mallory', displayName: 'Mallory' } },
      process.env.JWT_SECRET!
    );
    const mallorySock = makeSock('mallory-sock', `token=${malloryToken}`);
    await mallorySock.trigger(
      'join-room',
      { roomId: 'sec-room', username: 'alice' },
      () => {}
    );
    expect(aliceSock.disconnect).not.toHaveBeenCalled();

    // 4. Mallory gửi link ảnh theo dõi IP ngoài Giphy -> gifUrl không hợp lệ bị loại bỏ
    await mallorySock.trigger('chat-message', {
      text: 'Hello',
      gifUrl: 'https://evil-ip-logger.example.com/pixel.gif',
    });
    const chatEvent = aliceSock.received.find((x: any) => x.ev === 'chat-message');
    expect(chatEvent.payload.gifUrl).toBeNull();
    expect(chatEvent.payload.text).toBe('Hello');
  });
});
