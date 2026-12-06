import request from 'supertest';
import express from 'express';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { EventEmitter } from 'events';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_sync_12345';
process.env.ADMIN_JWT_SECRET = 'test_admin_jwt_secret_sync_12345';
process.env.ADMIN_USERNAME = 'testadmin';
process.env.ADMIN_PASSWORD = 'TestAdmin@123';

import setupSocket from '../socket/socketHandler';
import authRoutes from '../routes/authRoutes';
import userRoutes from '../routes/userRoutes';
import User from '../models/User';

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

const makeUserCookie = (username: string, displayName = username, id = `id_${username}`) => {
  const token = jwt.sign(
    { user: { id, username, displayName } },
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
  app.use('/api/users', userRoutes);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

// ============================================================================
// PHASE 1 TESTS: REQ-ROOM-015, REQ-ROOM-016, REQ-ROOM-017
// ============================================================================
describe('Phase 1: Co-watching Room Sync (REQ-ROOM-015, REQ-ROOM-016, REQ-ROOM-017)', () => {
  test('REQ-ROOM-015 & REQ-ROOM-016: Late-joiner receives currentTime, isPlaying, and full movie metadata without ?slug=', async () => {
    const host = connectClient('p1-host-1', makeUserCookie('host_p1', 'Host P1'));
    const createRes: any = await new Promise((resolve) => {
      host.emit(
        'join-room',
        {
          roomId: 'room_p1_sync',
          movieSlug: 'luu-thuy-dieu-dieu',
          movieName: 'Lưu Thủy Điều Điều',
          moviePoster: 'https://img.example.com/poster.jpg',
        },
        resolve
      );
    });
    expect(createRes.success).toBe(true);
    expect(createRes.isHost).toBe(true);
    expect(createRes.currentTime).toBe(0);
    expect(createRes.isPlaying).toBe(false);
    expect(createRes.movie.slug).toBe('luu-thuy-dieu-dieu');

    // Host seeks and starts playing at 716.5s (11:56)
    host.emit('play', 716.5);

    // Guest joins via short URL (no movieSlug in payload)
    const guest = connectClient('p1-guest-1', makeUserCookie('guest_p1', 'Guest P1'));
    const joinRes: any = await new Promise((resolve) => {
      guest.emit('join-room', { roomId: 'room_p1_sync' }, resolve);
    });

    expect(joinRes.success).toBe(true);
    expect(joinRes.isHost).toBe(false);
    expect(joinRes.isPlaying).toBe(true);
    expect(joinRes.currentTime).toBeGreaterThanOrEqual(716.5);
    expect(joinRes.currentTime).toBeLessThan(720);
    expect(joinRes.movie).toEqual(
      expect.objectContaining({
        slug: 'luu-thuy-dieu-dieu',
        name: 'Lưu Thủy Điều Điều',
        poster: 'https://img.example.com/poster.jpg',
      })
    );

    // Host can send exact frame sync-playback-state targeted to guest
    host.emit('sync-playback-state', {
      targetSocketId: guest.id,
      currentTime: 718.2,
      isPlaying: true,
    });
    const exactSyncEvent = guest.received.find((e: any) => e.event === 'sync-playback-state');
    expect(exactSyncEvent).toBeDefined();
    expect(exactSyncEvent.args[0]).toEqual({
      targetSocketId: guest.id,
      currentTime: 718.2,
      isPlaying: true,
    });

    // Non-host trying to spoof sync-playback-state is ignored
    guest.emit('sync-playback-state', {
      targetSocketId: host.id,
      currentTime: 0,
      isPlaying: false,
    });
    const spoofedOnHost = host.received.find((e: any) => e.event === 'sync-playback-state');
    expect(spoofedOnHost).toBeUndefined();

    // Episode switch resets playbackState to 0 / paused
    host.emit('change-episode', 2);
    const guest2 = connectClient('p1-guest-2', makeUserCookie('guest_p2', 'Guest P2'));
    const joinAfterEpSwitch: any = await new Promise((resolve) => {
      guest2.emit('join-room', { roomId: 'room_p1_sync' }, resolve);
    });
    expect(joinAfterEpSwitch.currentEpIndex).toBe(2);
    expect(joinAfterEpSwitch.currentTime).toBe(0);
    expect(joinAfterEpSwitch.isPlaying).toBe(false);

    host.disconnect();
    guest.disconnect();
    guest2.disconnect();
  });

  test('REQ-ROOM-017: Room keeps bounded 50-message RAM chatHistory across F5 reload and clears on room close', async () => {
    const host = connectClient('p1-chat-host', makeUserCookie('chat_host', 'Chat Host'));
    await new Promise((resolve) => {
      host.emit('join-room', { roomId: 'room_p1_chat', movieSlug: 'test-chat-movie' }, resolve);
    });

    // Send 3 messages within rate limit (<= 5 per 3s)
    host.emit('chat-message', { text: 'Message 1 from Host' });
    host.emit('chat-message', { text: 'Message 2 from Host' });
    host.emit('chat-message', { text: 'Message 3 from Host' });

    // Guest joins (or user presses F5) -> receives chatHistory with senderUsername
    const guest = connectClient('p1-chat-guest', makeUserCookie('chat_guest', 'Chat Guest'));
    const joinRes: any = await new Promise((resolve) => {
      guest.emit('join-room', { roomId: 'room_p1_chat' }, resolve);
    });

    expect(joinRes.success).toBe(true);
    expect(Array.isArray(joinRes.chatHistory)).toBe(true);
    expect(joinRes.chatHistory).toHaveLength(3);
    expect(joinRes.chatHistory[0].text).toBe('Message 1 from Host');
    expect(joinRes.chatHistory[0].senderUsername).toBe('chat_host');
    expect(joinRes.chatHistory[2].text).toBe('Message 3 from Host');

    // Both leave -> room closes -> recreating same roomId has empty chatHistory
    host.disconnect();
    guest.disconnect();

    const newHost = connectClient('p1-chat-newhost', makeUserCookie('chat_host', 'Chat Host'));
    const recreateRes: any = await new Promise((resolve) => {
      newHost.emit('join-room', { roomId: 'room_p1_chat', movieSlug: 'test-chat-movie' }, resolve);
    });
    expect(recreateRes.chatHistory).toEqual([]);
    newHost.disconnect();
  });
});

// ============================================================================
// PHASE 2 TESTS: REQ-AUTH-013, REQ-AUTH-014
// ============================================================================
describe('Phase 2: Cross-Device Watch History Sync & Removal (REQ-AUTH-013, REQ-AUTH-014)', () => {
  let historyUserCookie = '';

  beforeAll(async () => {
    const userDoc = await User.create({
      username: 'p2_hist_user',
      password: 'hashed_password_123456',
      displayName: 'Phase 2 User',
    });
    historyUserCookie = makeUserCookie('p2_hist_user', 'Phase 2 User', String(userDoc._id));
  });

  test('REQ-AUTH-013: POST /api/auth/history stores duration & episodeName and preserves duration on legacy payload', async () => {
    // 1. Sync with full cross-device fields (duration + episodeName)
    const res1 = await request(app)
      .post('/api/auth/history')
      .set('Cookie', [historyUserCookie])
      .send({
        slug: 'luu-thuy-dieu-dieu',
        name: 'Lưu Thủy Điều Điều',
        thumb_url: 'https://img.example.com/ltdd.jpg',
        episodeIndex: 1,
        episodeName: 'Tập 02',
        time: 650,
        duration: 2644,
      });

    expect(res1.status).toBe(200);
    expect(res1.body.watchHistory).toHaveLength(1);
    expect(res1.body.watchHistory[0]).toEqual(
      expect.objectContaining({
        slug: 'luu-thuy-dieu-dieu',
        episodeIndex: 1,
        episodeName: 'Tập 02',
        time: 650,
        duration: 2644,
      })
    );

    // 2. Legacy client sends payload WITHOUT duration/episodeName on SAME episode -> preserves duration & episodeName
    const res2 = await request(app)
      .post('/api/auth/history')
      .set('Cookie', [historyUserCookie])
      .send({
        slug: 'luu-thuy-dieu-dieu',
        name: 'Lưu Thủy Điều Điều',
        thumb_url: 'https://img.example.com/ltdd.jpg',
        episodeIndex: 1,
        time: 900,
      });

    expect(res2.status).toBe(200);
    expect(res2.body.watchHistory[0].time).toBe(900);
    expect(res2.body.watchHistory[0].duration).toBe(2644);
    expect(res2.body.watchHistory[0].episodeName).toBe('Tập 02');

    // 3. Episode changes without duration -> resets stale duration to 0
    const res3 = await request(app)
      .post('/api/auth/history')
      .set('Cookie', [historyUserCookie])
      .send({
        slug: 'luu-thuy-dieu-dieu',
        episodeIndex: 2,
        time: 45,
      });
    expect(res3.status).toBe(200);
    expect(res3.body.watchHistory[0].episodeIndex).toBe(2);
    expect(res3.body.watchHistory[0].duration).toBe(0);
  });

  test('REQ-AUTH-014: DELETE /api/auth/history/:slug removes entry cleanly from MongoDB and GET /api/auth/me', async () => {
    const delRes = await request(app)
      .delete('/api/auth/history/luu-thuy-dieu-dieu')
      .set('Cookie', [historyUserCookie]);
    expect(delRes.status).toBe(200);
    expect(delRes.body.watchHistory).toHaveLength(0);

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Cookie', [historyUserCookie]);
    expect(meRes.status).toBe(200);
    expect(meRes.body.watchHistory).toEqual([]);
  });
});

// ============================================================================
// PHASE 3 TESTS: REQ-USER-006, REQ-SOLO-001
// ============================================================================
describe('Phase 3: Profile JWT Cookie Refresh & Solo Watch Lifecycle (REQ-USER-006, REQ-SOLO-001)', () => {
  test('REQ-USER-006: PUT /api/users/profile re-issues JWT cookie with updated displayName & avatarUrl and preserves rememberMe', async () => {
    const userDoc = await User.create({
      username: 'p3_profile_user',
      password: 'hashed_password_123456',
      displayName: 'Old Name',
      avatarUrl: 'https://api.dicebear.com/7.x/avataaars/svg?seed=old',
    });

    // Sign a 30-day rememberMe cookie
    const rememberToken = jwt.sign(
      {
        user: {
          id: String(userDoc._id),
          username: 'p3_profile_user',
          displayName: 'Old Name',
          avatarUrl: 'https://api.dicebear.com/7.x/avataaars/svg?seed=old',
        },
      },
      process.env.JWT_SECRET!,
      { expiresIn: '30d' }
    );

    const newAvatar = 'https://api.dicebear.com/7.x/bottts/svg?seed=newavatar';
    const updateRes = await request(app)
      .put('/api/users/profile')
      .set('Cookie', [`token=${rememberToken}`])
      .send({
        displayName: 'New Display Name',
        avatarUrl: newAvatar,
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.displayName).toBe('New Display Name');
    expect(updateRes.body.avatarUrl).toBe(newAvatar);

    const setCookieHeader = updateRes.headers['set-cookie'];
    expect(setCookieHeader).toBeDefined();
    const rawCookieStr = Array.isArray(setCookieHeader) ? setCookieHeader[0] : String(setCookieHeader);
    expect(rawCookieStr).toContain('token=');
    expect(rawCookieStr).toContain('Max-Age='); // Preserved rememberMe

    const tokenMatch = rawCookieStr.match(/token=([^;]+)/);
    expect(tokenMatch).not.toBeNull();
    const refreshedJwt = tokenMatch![1];
    const decoded: any = jwt.verify(refreshedJwt, process.env.JWT_SECRET!);
    expect(decoded.user.displayName).toBe('New Display Name');
    expect(decoded.user.avatarUrl).toBe(newAvatar);

    // Connecting a new socket with the refreshed cookie immediately carries the new displayName
    const refreshedClient = connectClient('p3-prof-sock', `token=${refreshedJwt}`);
    expect(refreshedClient.displayName).toBe('New Display Name');
    refreshedClient.disconnect();
  });

  test('REQ-SOLO-001: leave-solo-watch releases solo watcher count on idle/ended and join-solo-watch restores it on resume/reconnect', async () => {
    const soloSock = connectClient('p3-solo-1', makeUserCookie('solo_p3_user', 'Solo P3'));
    expect(mockIo.getSoloStats().count).toBe(0);

    const joinRes: any = await new Promise((resolve) => {
      soloSock.emit('join-solo-watch', 'luu-thuy-dieu-dieu', resolve);
    });
    expect(joinRes.success).toBe(true);
    expect(mockIo.getSoloStats()).toEqual({ count: 1, movies: 1 });

    // Idle/ended triggers leave-solo-watch without disconnecting socket
    soloSock.emit('leave-solo-watch');
    expect(mockIo.getSoloStats()).toEqual({ count: 0, movies: 0 });

    // User clicks Play again -> join-solo-watch restores count immediately
    const resumeRes: any = await new Promise((resolve) => {
      soloSock.emit('join-solo-watch', 'luu-thuy-dieu-dieu', resolve);
    });
    expect(resumeRes.success).toBe(true);
    expect(mockIo.getSoloStats()).toEqual({ count: 1, movies: 1 });

    soloSock.disconnect();
    expect(mockIo.getSoloStats()).toEqual({ count: 0, movies: 0 });
  });
});
