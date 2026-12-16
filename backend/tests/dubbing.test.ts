import jwt from 'jsonwebtoken';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'dubbing_test_jwt_secret_key';
import setupSocket from '../socket/socketHandler';

// Mock blacklistService cho socket tests để không phụ thuộc kết nối DB thật
jest.mock('../services/blacklistService', () => ({
  isBlacklistedGlobally: jest.fn().mockResolvedValue(false),
  isBlacklistedPersonally: jest.fn().mockResolvedValue(false),
}));

describe('Native Audio Server Switching & AI Voiceover Isolation Tests (REQ-DUB-005, REQ-ISO-001)', () => {
  const createMockSocketEnv = () => {
    let connectionHandler: ((socket: any) => void) | null = null;
    const rooms = new Map<string, Set<any>>();

    const fakeIo: any = {
      sockets: { sockets: new Map<string, any>() },
      on: (event: string, cb: (socket: any) => void) => {
        if (event === 'connection') connectionHandler = cb;
      },
      to: (roomId: string) => ({
        emit: (event: string, payload: any) => {
          const members = rooms.get(roomId) || new Set();
          members.forEach((m) => m._deliver(event, payload));
        },
      }),
      emit: jest.fn(),
    };

    setupSocket(fakeIo);

    const connectClient = (id: string, username = id, displayName = username) => {
      const handlers: Record<string, (...args: any[]) => any> = {};
      const received: Array<{ event: string; payload: any }> = [];
      const signedToken = jwt.sign(
        { user: { id: `uid-${username}`, username, displayName } },
        process.env.JWT_SECRET as string,
        { expiresIn: '1h' }
      );
      const sock: any = {
        id,
        handshake: {
          headers: {
            cookie: `token=${signedToken}`,
          },
        },
        on: (ev: string, fn: (...args: any[]) => any) => {
          handlers[ev] = fn;
        },
        join: (roomId: string) => {
          if (!rooms.has(roomId)) rooms.set(roomId, new Set());
          rooms.get(roomId)!.add(sock);
        },
        to: (roomId: string) => ({
          emit: (event: string, payload: any) => {
            const members = rooms.get(roomId) || new Set();
            members.forEach((m) => {
              if (m !== sock) m._deliver(event, payload);
            });
          },
        }),
        emit: (event: string, payload: any) => {
          sock._deliver(event, payload);
        },
        disconnect: jest.fn(),
        _deliver: (event: string, payload: any) => {
          received.push({ event, payload });
        },
        trigger: async (event: string, ...args: any[]) => {
          if (handlers[event]) {
            return await handlers[event](...args);
          }
        },
        received,
      };
      fakeIo.sockets.sockets.set(id, sock);
      connectionHandler!(sock);
      return sock;
    };

    return { fakeIo, connectClient };
  };

  it('[REQ-DUB-005 & REQ-ISO-001] should preserve epIndex & broadcast currentTime on object change-server payload, while sync-ai-dubbing is removed on main', async () => {
    const { connectClient } = createMockSocketEnv();
    const host = connectClient('sock-host', 'alice', 'Alice');
    const guest = connectClient('sock-guest', 'bob', 'Bob');

    let hostJoinRes: any;
    await host.trigger(
      'join-room',
      { roomId: 'room-dub-1', username: 'alice', displayName: 'Alice', movieSlug: 'test-phim' },
      (res: any) => {
        hostJoinRes = res;
      }
    );
    expect(hostJoinRes.success).toBe(true);
    expect(hostJoinRes.aiDubbing).toBeUndefined();

    let guestJoinRes: any;
    await guest.trigger(
      'join-room',
      { roomId: 'room-dub-1', username: 'bob', displayName: 'Bob', movieSlug: 'test-phim' },
      (res: any) => {
        guestJoinRes = res;
      }
    );
    expect(guestJoinRes.success).toBe(true);

    // Host đổi sang nguồn Thuyết Minh gốc (serverIndex=1) ở Tập 5 (epIndex=4) tại giây 842.5
    await host.trigger('change-server', { serverIndex: 1, epIndex: 4, currentTime: 842.5 });

    const guestServerEvent = guest.received.find((e: any) => e.event === 'change-server');
    expect(guestServerEvent?.payload).toEqual({
      serverIndex: 1,
      epIndex: 4,
      currentTime: 842.5,
    });

    // REQ-ISO-001: sync-ai-dubbing không còn được xử lý trên nhánh main
    await guest.trigger('sync-ai-dubbing', { enabled: true, offset: -0.5 });
    const hostAiEvent = host.received.find((e: any) => e.event === 'sync-ai-dubbing');
    expect(hostAiEvent).toBeUndefined();

    // Thành viên thứ 3 vào sau vẫn nhận đúng currentServerIndex=1, currentEpIndex=4
    const lateJoiner = connectClient('sock-late', 'charlie', 'Charlie');
    let lateRes: any;
    await lateJoiner.trigger(
      'join-room',
      { roomId: 'room-dub-1', username: 'charlie', displayName: 'Charlie', movieSlug: 'test-phim' },
      (res: any) => {
        lateRes = res;
      }
    );
    expect(lateRes.currentServerIndex).toBe(1);
    expect(lateRes.currentEpIndex).toBe(4);

    // Tương thích ngược: gửi payload số nguyên cũ sẽ reset currentEpIndex về 0
    await host.trigger('change-server', 0);
    const lateJoiner2 = connectClient('sock-late-2', 'dave', 'Dave');
    let lateRes2: any;
    await lateJoiner2.trigger(
      'join-room',
      { roomId: 'room-dub-1', username: 'dave', displayName: 'Dave', movieSlug: 'test-phim' },
      (res: any) => {
        lateRes2 = res;
      }
    );
    expect(lateRes2.currentServerIndex).toBe(0);
    expect(lateRes2.currentEpIndex).toBe(0);
  });
});
