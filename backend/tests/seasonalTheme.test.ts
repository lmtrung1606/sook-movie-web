import request from 'supertest';
import express from 'express';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { EventEmitter } from 'events';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_seasonal_12345';
process.env.ADMIN_JWT_SECRET = 'test_admin_jwt_secret_seasonal_12345';
process.env.ADMIN_USERNAME = 'testadmin';
process.env.ADMIN_PASSWORD = 'TestAdmin@123';

import setupSocket from '../socket/socketHandler';
import adminRoutes from '../routes/adminRoutes';
import SystemSetting from '../models/SystemSetting';
import {
  resolveEffectiveTheme,
  normalizeReactionKind,
  resetSeasonalThemeCacheForTests,
} from '../services/seasonalThemeService';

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

  const connectClient = (id: string, cookieHeader = '') => {
    const sock = new MockSocket(id, cookieHeader);
    socketsMap.set(id, sock);
    if (connectionHandler) connectionHandler(sock);
    return sock;
  };

  return { io, connectClient };
}

const makeAdminCookie = (username = 'testadmin') => {
  const token = jwt.sign(
    { role: 'admin', username },
    process.env.ADMIN_JWT_SECRET!,
    { expiresIn: '2h' }
  );
  return `admin_token=${token}`;
};

const makeUserCookie = (username: string, displayName = username) => {
  const token = jwt.sign(
    { user: { id: `id_${username}`, username, displayName } },
    process.env.JWT_SECRET!,
    { expiresIn: '1h' }
  );
  return `token=${token}`;
};

describe('Seasonal Holiday Theme Engine & Vector Reactions (REQ-THEME-001, REQ-THEME-002, REQ-THEME-005)', () => {
  let mongoServer: MongoMemoryServer;
  let app: express.Application;
  let connectClient: (id: string, cookieHeader?: string) => any;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
  });

  beforeEach(async () => {
    await SystemSetting.deleteMany({});
    resetSeasonalThemeCacheForTests();

    const mockServer = createMockSocketServer();
    connectClient = mockServer.connectClient;

    app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.set('io', mockServer.io);
    app.use('/api/admin', adminRoutes);
  });

  test('REQ-THEME-002: resolveEffectiveTheme accurately maps Vietnam (UTC+7) Christmas, New Year, Lunar Tết (2026 & 2027), and ordinary days', () => {
    // Giáng Sinh: 15/12 -> 26/12 theo giờ VN
    expect(resolveEffectiveTheme('auto', new Date('2026-12-15T00:30:00+07:00'))).toBe('christmas');
    expect(resolveEffectiveTheme('auto', new Date('2026-12-24T21:00:00+07:00'))).toBe('christmas');
    expect(resolveEffectiveTheme('auto', new Date('2026-12-26T23:59:00+07:00'))).toBe('christmas');

    // Ngày đệm 27/12 -> none
    expect(resolveEffectiveTheme('auto', new Date('2026-12-27T12:00:00+07:00'))).toBe('none');

    // Giao Thừa & Năm Mới: 28/12 -> 03/01
    expect(resolveEffectiveTheme('auto', new Date('2026-12-31T23:59:50+07:00'))).toBe('new-year');
    expect(resolveEffectiveTheme('auto', new Date('2027-01-01T00:00:05+07:00'))).toBe('new-year');
    expect(resolveEffectiveTheme('auto', new Date('2027-01-03T20:00:00+07:00'))).toBe('new-year');

    // Tết Nguyên Đán 2026 (Mùng 1 = 17/02/2026 -> cửa sổ 10/02/2026 đến 23/02/2026)
    expect(resolveEffectiveTheme('auto', new Date('2026-02-10T08:00:00+07:00'))).toBe('lunar-tet');
    expect(resolveEffectiveTheme('auto', new Date('2026-02-17T00:10:00+07:00'))).toBe('lunar-tet');
    expect(resolveEffectiveTheme('auto', new Date('2026-02-23T22:00:00+07:00'))).toBe('lunar-tet');
    expect(resolveEffectiveTheme('auto', new Date('2026-02-24T10:00:00+07:00'))).toBe('none');

    // Tết Nguyên Đán 2027 (Mùng 1 = 06/02/2027 -> cửa sổ 30/01/2027 đến 12/02/2027)
    expect(resolveEffectiveTheme('auto', new Date('2027-01-30T09:00:00+07:00'))).toBe('lunar-tet');
    expect(resolveEffectiveTheme('auto', new Date('2027-02-06T12:00:00+07:00'))).toBe('lunar-tet');

    // Ngày thường giữa năm -> none
    expect(resolveEffectiveTheme('auto', new Date('2026-06-15T12:00:00+07:00'))).toBe('none');

    // Chế độ thủ công ghi đè lịch
    expect(resolveEffectiveTheme('lunar-tet', new Date('2026-06-15T12:00:00+07:00'))).toBe('lunar-tet');
    expect(resolveEffectiveTheme('none', new Date('2026-12-24T21:00:00+07:00'))).toBe('none');
  });

  test('REQ-THEME-001: GET /api/admin/theme is public while PUT /api/admin/theme enforces adminAuth, validates mode, persists to MongoDB, and broadcasts seasonal-theme-updated', async () => {
    // 1. Public GET works without cookie
    const initialRes = await request(app).get('/api/admin/theme');
    expect(initialRes.status).toBe(200);
    expect(initialRes.body.mode).toBe('auto');

    // 2. Unauthenticated PUT is rejected with 401
    const unauthPut = await request(app)
      .put('/api/admin/theme')
      .send({ mode: 'christmas' });
    expect([401, 403]).toContain(unauthPut.status);

    // 3. Invalid mode is rejected with 400
    const badModeRes = await request(app)
      .put('/api/admin/theme')
      .set('Cookie', [makeAdminCookie()])
      .send({ mode: 'halloween-invalid' });
    expect(badModeRes.status).toBe(400);

    // 4. Connected socket receives real-time broadcast when Admin switches to 'lunar-tet'
    const viewerSocket = connectClient('sock_viewer_1', makeUserCookie('alice'));
    const updateRes = await request(app)
      .put('/api/admin/theme')
      .set('Cookie', [makeAdminCookie('superadmin')])
      .send({ mode: 'lunar-tet' });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.mode).toBe('lunar-tet');
    expect(updateRes.body.effectiveTheme).toBe('lunar-tet');
    expect(updateRes.body.updatedBy).toBe('superadmin');

    const broadcastEvents = viewerSocket.received.filter(
      (e: any) => e.event === 'seasonal-theme-updated'
    );
    expect(broadcastEvents.length).toBe(1);
    expect(broadcastEvents[0].args[0]).toMatchObject({
      mode: 'lunar-tet',
      effectiveTheme: 'lunar-tet',
      updatedBy: 'superadmin',
    });

    // 5. Cold-start simulation: reset RAM cache and verify MongoDB persistence rehydrates 'lunar-tet'
    resetSeasonalThemeCacheForTests();
    const afterColdStart = await request(app).get('/api/admin/theme');
    expect(afterColdStart.status).toBe(200);
    expect(afterColdStart.body.mode).toBe('lunar-tet');
    expect(afterColdStart.body.effectiveTheme).toBe('lunar-tet');
  });

  test('REQ-THEME-005: Socket reaction whitelists seasonal vector kinds and falls back safely to heart for legacy/invalid payloads', async () => {
    expect(normalizeReactionKind(undefined)).toBe('heart');
    expect(normalizeReactionKind({ kind: 'envelope' })).toBe('envelope');
    expect(normalizeReactionKind('firework')).toBe('firework');
    expect(normalizeReactionKind({ kind: '<script>xss</script>' })).toBe('heart');

    const host = connectClient('sock_host', makeUserCookie('host_user', 'Host'));
    const guest = connectClient('sock_guest', makeUserCookie('guest_user', 'Guest'));

    await new Promise<void>((resolve) => {
      host.emit(
        'join-room',
        {
          roomId: 'festive01',
          movieName: 'Home Alone',
          movieSlug: 'o-nha-mot-minh',
          isPrivate: false,
        },
        () => resolve()
      );
    });

    await new Promise<void>((resolve) => {
      guest.emit(
        'join-room',
        {
          roomId: 'festive01',
          movieName: 'Home Alone',
          movieSlug: 'o-nha-mot-minh',
        },
        () => resolve()
      );
    });

    guest.received = [];

    // 1. Valid seasonal vector reaction ('crystal')
    host.emit('reaction', { kind: 'crystal' });
    // 2. Legacy empty reaction payload -> normalized to { kind: 'heart' }
    host.emit('reaction');
    // 3. Invalid arbitrary payload -> sanitized to { kind: 'heart' }
    host.emit('reaction', { kind: 'malicious_emoji' });

    const reactions = guest.received
      .filter((e: any) => e.event === 'reaction')
      .map((e: any) => e.args[0]);

    expect(reactions).toEqual([
      { kind: 'crystal' },
      { kind: 'heart' },
      { kind: 'heart' },
    ]);
  });
});
