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
