import request from 'supertest';
import express from 'express';
import axios from 'axios';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'dubbing_test_jwt_secret_key';
import dubbingRoutes from '../routes/dubbingRoutes';
import {
  isAllowedSubtitleUrl,
  parseSrtContent,
  detectSubtitleReleaseInfo,
  inferViSpeakerGender,
  inferRolesForBatch,
} from '../controllers/dubbingController';
import setupSocket from '../socket/socketHandler';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

// Mock blacklistService cho socket tests để không phụ thuộc kết nối DB thật
jest.mock('../services/blacklistService', () => ({
  isBlacklistedGlobally: jest.fn().mockResolvedValue(false),
  isBlacklistedPersonally: jest.fn().mockResolvedValue(false),
}));

describe('Dubbing & AI Voiceover Module Tests (REQ-DUB-005..011)', () => {
  let app: express.Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/api/dubbing', dubbingRoutes);
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ============================================================
  // 1. SRT / VTT Parser Unit Tests (REQ-DUB-008)
  // ============================================================
  describe('[REQ-DUB-008] parseSrtContent — Subtitle Parser', () => {
    it('should parse valid SRT cues, strip HTML/ASS tags and ignore sound-effect-only cues', () => {
      const sampleSrt = `\uFEFF1
00:00:05,500 --> 00:00:08,200
<i>Xin chào</i> mọi người!

2
00:00:09,000 --> 00:00:11,000
[Tiếng nhạc dạo đầu]

3
00:01:02,100 --> 00:01:05,750
{\\an8}- Chúng ta bắt đầu
trò chơi thôi.`;

      const cues = parseSrtContent(sampleSrt);
      expect(cues).toHaveLength(2);
      expect(cues[0]).toEqual({
        index: 1,
        start: 5.5,
        end: 8.2,
        text: 'Xin chào mọi người!',
      });
      expect(cues[1]).toEqual({
        index: 2,
        start: 62.1,
        end: 65.75,
        text: 'Chúng ta bắt đầu trò chơi thôi.',
      });
    });

    it('should parse WebVTT content with mm:ss.mmm timestamps', () => {
      const sampleVtt = `WEBVTT

00:12.000 --> 00:15.500 align:start position:0%
Câu thoại chuẩn VTT đầu tiên.`;

      const cues = parseSrtContent(sampleVtt);
      expect(cues).toHaveLength(1);
      expect(cues[0].start).toBe(12);
      expect(cues[0].end).toBe(15.5);
      expect(cues[0].text).toBe('Câu thoại chuẩn VTT đầu tiên.');
    });
  });

  // ============================================================
  // 2. SSRF Protection & Input Validation (REQ-DUB-011)
  // ============================================================
  describe('[REQ-DUB-011] SSRF Whitelist & Endpoint Validation', () => {
    it('should ALLOW only trusted HTTPS OpenSubtitles/Stremio hosts', () => {
      expect(isAllowedSubtitleUrl('https://subs5.strem.io/en/download/subencoding-stremio-utf8/file/123')).toBe(true);
      expect(isAllowedSubtitleUrl('https://opensubtitles-v3.strem.io/subtitles/movie/tt1375666.json')).toBe(true);
      expect(isAllowedSubtitleUrl('https://dl.opensubtitles.org/en/download/sub/123')).toBe(true);
    });

    it('should REJECT SSRF targets (localhost, metadata IP, HTTP, evil domains, credentials)', () => {
      expect(isAllowedSubtitleUrl('http://subs5.strem.io/file/123')).toBe(false);
      expect(isAllowedSubtitleUrl('https://127.0.0.1:5000/api/admin')).toBe(false);
      expect(isAllowedSubtitleUrl('http://169.254.169.254/latest/meta-data/')).toBe(false);
      expect(isAllowedSubtitleUrl('https://evil.com/subs5.strem.io')).toBe(false);
      expect(isAllowedSubtitleUrl('https://user:pass@subs5.strem.io/file')).toBe(false);
      expect(isAllowedSubtitleUrl('file:///etc/passwd')).toBe(false);
    });

    it('should REJECT invalid imdbId on GET /api/dubbing/subtitles (400)', async () => {
      const res = await request(app).get('/api/dubbing/subtitles?imdbId=invalid_id');
      expect(res.status).toBe(400);
    });

    it('should REJECT untrusted URL on GET /api/dubbing/subtitles/load (400)', async () => {
      const res = await request(app).get('/api/dubbing/subtitles/load?url=https://evil.example.com/hack.srt');
      expect(res.status).toBe(400);
    });

    it('should REJECT empty or oversized array on POST /api/dubbing/translate-cues (400)', async () => {
      const emptyRes = await request(app).post('/api/dubbing/translate-cues').send({ texts: [] });
      expect(emptyRes.status).toBe(400);

      const hugeArray = Array.from({ length: 85 }, (_, i) => `Line ${i}`);
      const hugeRes = await request(app).post('/api/dubbing/translate-cues').send({ texts: hugeArray });
      expect(hugeRes.status).toBe(400);
    });

    it('should REJECT missing or >260 chars text on GET /api/dubbing/tts (400)', async () => {
      const emptyRes = await request(app).get('/api/dubbing/tts?text=');
      expect(emptyRes.status).toBe(400);

      const longText = 'A'.repeat(270);
      const longRes = await request(app).get(`/api/dubbing/tts?text=${longText}`);
      expect(longRes.status).toBe(400);
    });
  });

  // ============================================================
  // 3. Auto Subtitle Lookup, Translation & TTS Caching (REQ-DUB-007, REQ-DUB-009)
  // ============================================================
  describe('[REQ-DUB-007 & REQ-DUB-009] Subtitle Lookup, Batch Translate & TTS Proxy', () => {
    it('should prioritize Vietnamese subtitle track when available', async () => {
      mockedAxios.get
        .mockResolvedValueOnce({
          data: {
            subtitles: [
              { id: 'eng1', lang: 'eng', url: 'https://subs5.strem.io/file/eng1' },
              { id: 'vie1', lang: 'vie', url: 'https://subs5.strem.io/file/vie1' },
            ],
          },
        } as any)
        .mockResolvedValueOnce({
          data: '1\n00:00:10,000 --> 00:00:12,500\nXin chào Việt Nam!\n',
        } as any);

      const res = await request(app).get('/api/dubbing/subtitles?imdbId=tt9990001&type=movie');
      expect(res.status).toBe(200);
      expect(res.body.found).toBe(true);
      expect(res.body.lang).toBe('vie');
      expect(res.body.needsTranslation).toBe(false);
      expect(res.body.cues[0].text).toBe('Xin chào Việt Nam!');
    });

    it('should rank WEB-DL subtitle above HDTS/CAM for FHD movies and reverse for CAM movies', async () => {
      expect(
        detectSubtitleReleaseInfo({ subtitleFileName: 'Obsession.2026.720p.VI.HDTS.srt' }, 'FHD').score
      ).toBeLessThan(0);
      expect(
        detectSubtitleReleaseInfo({ subtitleFileName: 'Obsession.1080p.MA.WEB-DL.vi.srt' }, 'FHD').score
      ).toBeGreaterThan(100);

      mockedAxios.get
        .mockResolvedValueOnce({
          data: {
            subtitles: [
              {
                id: 'cam-sub',
                lang: 'vie',
                subtitleFileName: 'Obsession.2026.720p.VI.HDTS.x264-DKS.srt',
                url: 'https://subs5.strem.io/file/cam',
              },
              {
                id: 'webdl-sub',
                lang: 'vie',
                subtitleFileName: 'Obsession.2025.1080p.MA.WEB-DL.DDP5.1.vi.srt',
                url: 'https://subs5.strem.io/file/webdl',
              },
            ],
          },
        } as any)
        .mockResolvedValueOnce({
          data: '1\n00:02:34,354 --> 00:02:36,423\nTôi sẽ chọn bạn hơn tất cả mọi thứ.\n',
        } as any);

      const res = await request(app).get('/api/dubbing/subtitles?imdbId=tt9990009&type=movie&quality=FHD');
      expect(res.status).toBe(200);
      expect(res.body.selectedTrackId).toBe('webdl-sub');
      expect(res.body.tracks[0].label).toContain('WEB-DL');
      expect(res.body.tracks[1].label).toContain('HDTS/CAM');
    });

    it('should fallback to English subtitle with needsTranslation=true if VIE is absent', async () => {
      mockedAxios.get
        .mockResolvedValueOnce({
          data: {
            subtitles: [{ id: 'engOnly', lang: 'eng', url: 'https://subs5.strem.io/file/engOnly' }],
          },
        } as any)
        .mockResolvedValueOnce({
          data: '1\n00:00:03,000 --> 00:00:05,000\nWelcome to the game.\n',
        } as any);

      const res = await request(app).get('/api/dubbing/subtitles?imdbId=tt9990002&type=series&season=1&episode=2');
      expect(res.status).toBe(200);
      expect(res.body.found).toBe(true);
      expect(res.body.lang).toBe('eng');
      expect(res.body.needsTranslation).toBe(true);
      expect(res.body.cues[0].text).toBe('Welcome to the game.');
    });

    it('should batch translate English cues to Vietnamese via POST and cache results', async () => {
      mockedAxios.post.mockResolvedValueOnce({
        data: [[['Chào mừng đến với trò chơi.\n', 'Welcome to the game.\n'], ['Chạy ngay đi!', 'Run away!']]],
      } as any);

      const res1 = await request(app)
        .post('/api/dubbing/translate-cues')
        .send({ texts: ['Welcome to the game.', 'Run away!'] });

      expect(res1.status).toBe(200);
      expect(res1.body.translations).toEqual(['Chào mừng đến với trò chơi.', 'Chạy ngay đi!']);
      expect(mockedAxios.post).toHaveBeenCalledTimes(1);

      // Gọi lần 2 với cùng câu thoại phải lấy từ RAM cache (không gọi axios lần nữa)
      const res2 = await request(app)
        .post('/api/dubbing/translate-cues')
        .send({ texts: ['Welcome to the game.'] });
      expect(res2.status).toBe(200);
      expect(res2.body.translations).toEqual(['Chào mừng đến với trò chơi.']);
      expect(mockedAxios.post).toHaveBeenCalledTimes(1);
    });

    it('should automatically fallback to secondary translation gateway when primary returns 429', async () => {
      mockedAxios.post
        .mockRejectedValueOnce(new Error('Request failed with status code 429'))
        .mockResolvedValueOnce({
          data: [['Hoàng hậu đã trở lại!\nĐừng cử động.', 'en']],
        } as any);

      const res = await request(app)
        .post('/api/dubbing/translate-cues')
        .send({ texts: ['The Empress has returned!', 'Do not move.'] });

      expect(res.status).toBe(200);
      expect(res.body.translations).toEqual(['Hoàng hậu đã trở lại!', 'Đừng cử động.']);
      expect(mockedAxios.post).toHaveBeenCalledTimes(2);
    });

    it('should stream audio/mpeg with CORP header and serve subsequent requests from LRU cache', async () => {
      const fakeMp3 = Buffer.from([0x49, 0x44, 0x33, 0x04, 0x00]);
      mockedAxios.get.mockResolvedValueOnce({ data: fakeMp3 } as any);

      const res1 = await request(app).get('/api/dubbing/tts?text=Xin%20chao%20cac%20ban');
      expect(res1.status).toBe(200);
      expect(res1.headers['content-type']).toContain('audio/mpeg');
      expect(res1.headers['cross-origin-resource-policy']).toBe('cross-origin');
      expect(mockedAxios.get).toHaveBeenCalledTimes(1);

      // Lần 2 phục vụ trực tiếp từ cache RAM
      const res2 = await request(app).get('/api/dubbing/tts?text=Xin%20chao%20cac%20ban');
      expect(res2.status).toBe(200);
      expect(mockedAxios.get).toHaveBeenCalledTimes(1);
    });
  });

  // ============================================================
  // 4. Socket Room Seamless Audio Server Switch & AI Sync (REQ-DUB-005, REQ-DUB-009, REQ-DUB-010)
  // ============================================================
  describe('[REQ-DUB-005 & REQ-DUB-010] Socket change-server & sync-ai-dubbing behavior', () => {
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

    it('should preserve epIndex & broadcast currentTime on object change-server payload, while staying backward-compatible with numeric payload', async () => {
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

      let guestJoinRes: any;
      await guest.trigger(
        'join-room',
        { roomId: 'room-dub-1', username: 'bob', displayName: 'Bob', movieSlug: 'test-phim' },
        (res: any) => {
          guestJoinRes = res;
        }
      );
      expect(guestJoinRes.success).toBe(true);

      // Host đổi sang nguồn Thuyết Minh (serverIndex=1) ở Tập 5 (epIndex=4) tại giây 842.5
      await host.trigger('change-server', { serverIndex: 1, epIndex: 4, currentTime: 842.5 });

      const guestServerEvent = guest.received.find((e: any) => e.event === 'change-server');
      expect(guestServerEvent?.payload).toEqual({
        serverIndex: 1,
        epIndex: 4,
        currentTime: 842.5,
      });

      // Đồng bộ AI Thuyết Minh
      await guest.trigger('sync-ai-dubbing', { enabled: true, offset: -0.5 });
      const hostAiEvent = host.received.find((e: any) => e.event === 'sync-ai-dubbing');
      expect(hostAiEvent?.payload).toEqual({
        enabled: true,
        offset: -0.5,
        updatedBy: 'Bob',
      });

      // Thành viên thứ 3 vào sau phải nhận đúng currentServerIndex=1, currentEpIndex=4 và aiDubbing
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
      expect(lateRes.aiDubbing).toEqual({ enabled: true, offset: -0.5 });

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

    it('[REQ-MVD-005] should sync valid voiceMode across room members and strip invalid voiceMode', async () => {
      const { connectClient } = createMockSocketEnv();
      const host = connectClient('sock-mvd-host', 'alice', 'Alice');
      const guest = connectClient('sock-mvd-guest', 'bob', 'Bob');

      await host.trigger(
        'join-room',
        { roomId: 'room-mvd-1', username: 'alice', displayName: 'Alice', movieSlug: 'test-phim' },
        () => {}
      );
      await guest.trigger(
        'join-room',
        { roomId: 'room-mvd-1', username: 'bob', displayName: 'Bob', movieSlug: 'test-phim' },
        () => {}
      );

      await host.trigger('sync-ai-dubbing', {
        enabled: true,
        offset: 1.5,
        voiceMode: 'male',
      });

      const syncedEvt = guest.received.find((e: any) => e.event === 'sync-ai-dubbing');
      expect(syncedEvt?.payload).toEqual({
        enabled: true,
        offset: 1.5,
        voiceMode: 'male',
        updatedBy: 'Alice',
      });

      // Invalid voiceMode should be ignored safely
      guest.received.length = 0;
      await host.trigger('sync-ai-dubbing', {
        enabled: true,
        offset: 0,
        voiceMode: 'invalid-hacked-voice',
      });
      const sanitizedEvt = guest.received.find((e: any) => e.event === 'sync-ai-dubbing');
      expect(sanitizedEvt?.payload).toEqual({
        enabled: true,
        offset: 0,
        updatedBy: 'Alice',
      });
    });
  });

  // ============================================================
  // 5. Multi-Voice & Context AI Dubbing V2 (REQ-MVD-001..004)
  // ============================================================
  describe('[REQ-MVD-001..004] Multi-Voice & Context AI Dubbing V2', () => {
    const origGeminiKey = process.env.GEMINI_API_KEY;
    const origGoogleTtsKey = process.env.GOOGLE_TTS_API_KEY;

    afterEach(() => {
      if (origGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = origGeminiKey;

      if (origGoogleTtsKey === undefined) delete process.env.GOOGLE_TTS_API_KEY;
      else process.env.GOOGLE_TTS_API_KEY = origGoogleTtsKey;
    });

    it('[REQ-MVD-001 & REQ-MVD-002] should infer Vietnamese speaker gender (M/F) accurately from cinematic pronouns', () => {
      expect(inferViSpeakerGender('Trẫm đã quyết định rồi, không ai được cãi!')).toBe('M');
      expect(inferViSpeakerGender('Anh sẽ bảo vệ em đến hơi thở cuối cùng.')).toBe('M');
      expect(inferViSpeakerGender('Thần thiếp xin tuân lệnh bệ hạ.')).toBe('F');
      expect(inferViSpeakerGender('Em không tin anh nữa đâu!')).toBe('F');

      const batchRoles = inferRolesForBatch([
        'Anh yêu em nhiều lắm.',
        'Em cũng yêu anh.',
      ]);
      expect(batchRoles).toEqual(['M', 'F']);
    });

    it('[REQ-MVD-001 & REQ-MVD-003] should report server AI capabilities accurately via GET /api/dubbing/capabilities', async () => {
      delete process.env.GEMINI_API_KEY;
      delete process.env.GOOGLE_TTS_API_KEY;
      const resDefault = await request(app).get('/api/dubbing/capabilities');
      expect(resDefault.status).toBe(200);
      expect(resDefault.body).toEqual({ contextAI: false, studioMultiVoice: false });

      process.env.GEMINI_API_KEY = 'fake_gemini_key';
      process.env.GOOGLE_TTS_API_KEY = 'fake_gcloud_key';
      const resEnabled = await request(app).get('/api/dubbing/capabilities');
      expect(resEnabled.status).toBe(200);
      expect(resEnabled.body).toEqual({ contextAI: true, studioMultiVoice: true });
    });

    it('[REQ-MVD-001] should translate with Gemini Context AI & return speaker roles when GEMINI_API_KEY is configured', async () => {
      process.env.GEMINI_API_KEY = 'test_gemini_key';
      mockedAxios.post.mockResolvedValueOnce({
        data: {
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify([
                      { v: 'Ái khanh hãy đứng dậy đi.', r: 'M' },
                      { v: 'Thần thiếp tạ ơn Bệ hạ.', r: 'F' },
                    ]),
                  },
                ],
              },
            },
          ],
        },
      } as any);

      const res = await request(app)
        .post('/api/dubbing/translate-cues')
        .send({
          texts: ['Rise, my dear.', 'Thank you, Your Majesty.'],
          sourceLang: 'eng',
          movieContext: {
            title: 'Hoàng Cung Bí Sử',
            genre: 'Cổ Trang, Tình Cảm',
            plot: 'Chuyện tình hoàng đế và hoàng hậu.',
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.engine).toBe('gemini-context');
      expect(res.body.translations).toEqual([
        'Ái khanh hãy đứng dậy đi.',
        'Thần thiếp tạ ơn Bệ hạ.',
      ]);
      expect(res.body.roles).toEqual(['M', 'F']);
    });

    it('[REQ-MVD-001] should gracefully fallback to Google GTX + heuristic roles when Gemini fails (e.g. 429 quota)', async () => {
      process.env.GEMINI_API_KEY = 'test_gemini_key_throttled';
      mockedAxios.post
        .mockRejectedValueOnce(new Error('Gemini 429 Too Many Requests'))
        .mockResolvedValueOnce({
          data: [
            [
              ['Anh sẽ luôn đợi em.\n', 'I will always wait for you.\n'],
              ['Em xin lỗi anh.', 'I am sorry.'],
            ],
          ],
        } as any);

      const res = await request(app)
        .post('/api/dubbing/translate-cues')
        .send({
          texts: ['I will always wait for you.', 'I am sorry.'],
          sourceLang: 'eng',
          movieContext: { title: 'Fallback Test Movie' },
        });

      expect(res.status).toBe(200);
      expect(res.body.engine).toBe('standard-gtx');
      expect(res.body.translations).toEqual(['Anh sẽ luôn đợi em.', 'Em xin lỗi anh.']);
      expect(res.body.roles).toEqual(['M', 'F']);
    });

    it('[REQ-MVD-002] should tag speaker roles for existing Vietnamese subtitles (sourceLang=vie) without altering text', async () => {
      delete process.env.GEMINI_API_KEY;
      const res = await request(app)
        .post('/api/dubbing/translate-cues')
        .send({
          texts: ['Trẫm không cho phép nàng rời đi!', 'Thần thiếp đã hiểu rồi.'],
          sourceLang: 'vie',
        });

      expect(res.status).toBe(200);
      expect(res.body.engine).toBe('heuristic-roles');
      expect(res.body.translations).toEqual([
        'Trẫm không cho phép nàng rời đi!',
        'Thần thiếp đã hiểu rồi.',
      ]);
      expect(res.body.roles).toEqual(['M', 'F']);
    });

    it('[REQ-MVD-003] should synthesize distinct Male/Female Google Cloud WaveNet voices when GOOGLE_TTS_API_KEY is set, and expose X-Voice-Engine header', async () => {
      process.env.GOOGLE_TTS_API_KEY = 'test_gcloud_tts_key';
      const fakeWaveNetMp3 = Buffer.from([0x49, 0x44, 0x33, 0x04, 0x99]);
      mockedAxios.post.mockResolvedValueOnce({
        data: { audioContent: fakeWaveNetMp3.toString('base64') },
      } as any);

      const maleRes = await request(app).get(
        '/api/dubbing/tts?text=Tram%20da%20quyet%20dinh&voice=male'
      );
      expect(maleRes.status).toBe(200);
      expect(maleRes.headers['x-voice-engine']).toBe('google-wavenet');
      expect(maleRes.headers['access-control-expose-headers']).toContain('X-Voice-Engine');
      expect(mockedAxios.post).toHaveBeenCalledWith(
        expect.stringContaining('texttospeech.googleapis.com/v1/text:synthesize'),
        expect.objectContaining({
          voice: { languageCode: 'vi-VN', name: 'vi-VN-Wavenet-D' },
        }),
        expect.any(Object)
      );

      // Khi không có GOOGLE_TTS_API_KEY -> trả X-Voice-Engine: standard-dsp để kích hoạt Web Audio DSP phía Client
      delete process.env.GOOGLE_TTS_API_KEY;
      mockedAxios.get.mockResolvedValueOnce({ data: fakeWaveNetMp3 } as any);
      const stdRes = await request(app).get(
        '/api/dubbing/tts?text= Cau%20thoai%20DSP%200d&voice=male'
      );
      expect(stdRes.status).toBe(200);
      expect(stdRes.headers['x-voice-engine']).toBe('standard-dsp');
    });
  });
});
