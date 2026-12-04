import { Request, Response } from 'express';
import axios from 'axios';
import https from 'https';

/**
 * Controller xử lý Phụ đề tự động, Dịch thuật & Giọng đọc TTS cho AI Thuyết Minh
 * Refs: REQ-DUB-007, REQ-DUB-009, REQ-DUB-011, REQ-DUB-016
 */

export interface SubtitleCue {
  index: number;
  start: number;
  end: number;
  text: string;
}

export interface SubtitleTrackInfo {
  id: string;
  lang: string;
  label: string;
  url: string;
}

// Bộ nhớ đệm LRU giới hạn kích thước & TTL trên RAM (tránh rò rỉ bộ nhớ)
class SimpleLRUCache<V> {
  private map = new Map<string, { value: V; expiresAt: number }>();
  constructor(private maxEntries: number, private ttlMs: number) {}

  get(key: string): V | undefined {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.map.delete(key);
      return undefined;
    }
    // Đưa lên đầu LRU
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.value;
  }

  set(key: string, value: V): void {
    if (this.map.has(key)) {
      this.map.delete(key);
    } else if (this.map.size >= this.maxEntries) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey !== undefined) {
        this.map.delete(oldestKey);
      }
    }
    this.map.set(key, { value, expiresAt: Date.now() + this.ttlMs });
  }
}

const subtitleCache = new SimpleLRUCache<{
  lang: string;
  needsTranslation: boolean;
  selectedTrackId: string;
  tracks: SubtitleTrackInfo[];
  cues: SubtitleCue[];
}>(60, 30 * 60 * 1000);

const translationCache = new SimpleLRUCache<string>(4000, 60 * 60 * 1000);
const ttsAudioCache = new SimpleLRUCache<Buffer>(800, 30 * 60 * 1000);

// Tái sử dụng kết nối TCP/TLS Keep-Alive để giảm ~180-250ms bắt tay SSL mỗi câu thoại khi tua (REQ-DUB-016)
export const keepAliveHttpsAgent = new https.Agent({
  keepAlive: true,
  maxSockets: 32,
  maxFreeSockets: 12,
  keepAliveMsecs: 30000,
});

// Gộp chung các request TTS trùng nội dung đang bay đồng thời (ví dụ nhiều người trong Phòng Xem Chung cùng tua)
const inFlightTtsMap = new Map<string, Promise<Buffer>>();

const BROWSER_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

const ALLOWED_SUBTITLE_HOST_PATTERNS = [
  /^opensubtitles-v3\.strem\.io$/i,
  /^subs\d*\.strem\.io$/i,
  /^dl\.opensubtitles\.org$/i,
  /^vip\.opensubtitles\.org$/i,
];

/**
 * Kiểm tra chặt chẽ URL phụ đề chống tấn công SSRF (REQ-DUB-011)
 */
export const isAllowedSubtitleUrl = (rawUrl: string): boolean => {
  if (!rawUrl || typeof rawUrl !== 'string' || rawUrl.length > 500) {
    return false;
  }
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_SUBTITLE_HOST_PATTERNS.some((regex) => regex.test(host));
  } catch {
    return false;
  }
};

const parseTimestampToSeconds = (raw: string): number => {
  const clean = raw.trim().replace(',', '.');
  const parts = clean.split(':');
  if (parts.length === 3) {
    return (parseFloat(parts[0]) || 0) * 3600 + (parseFloat(parts[1]) || 0) * 60 + (parseFloat(parts[2]) || 0);
  }
  if (parts.length === 2) {
    return (parseFloat(parts[0]) || 0) * 60 + (parseFloat(parts[1]) || 0);
  }
  return NaN;
};

const cleanCueText = (rawText: string): string => {
  return rawText
    .replace(/\{\\[^}]*\}/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[♪♫♬]/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\([^)]*(nhạc|music|sigh|laugh|applause|tiếng)[^)]*\)/gi, ' ')
    .replace(/(?:^|\s)[-–—]\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

/**
 * Phân tích nội dung file .SRT / .VTT sang danh sách cues chuẩn hóa
 */
export const parseSrtContent = (content: string): SubtitleCue[] => {
  if (!content || typeof content !== 'string') return [];

  const normalized = content
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/^WEBVTT[^\n]*\n+/i, '');

  const blocks = normalized.split(/\n{2,}/);
  const cues: SubtitleCue[] = [];

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) continue;

    const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeLineIdx === -1) continue;

    const [startRaw, endWithSettings] = lines[timeLineIdx].split('-->');
    if (!startRaw || !endWithSettings) continue;

    const endRaw = endWithSettings.trim().split(/\s+/)[0];
    const start = parseTimestampToSeconds(startRaw);
    const end = parseTimestampToSeconds(endRaw);

    if (Number.isNaN(start) || Number.isNaN(end) || end <= start) continue;

    const text = cleanCueText(lines.slice(timeLineIdx + 1).join(' '));
    if (!text || !/[a-zA-ZÀ-ỹ0-9]/.test(text)) continue;

    cues.push({
      index: cues.length + 1,
      start: Math.round(start * 100) / 100,
      end: Math.round(end * 100) / 100,
      text,
    });
  }

  return cues.sort((a, b) => a.start - b.start);
};

/**
 * Nhận diện nguồn bản phát hành (WEB-DL, WEBRip, BluRay, HDTS/CAM) từ metadata của OpenSubtitles
 * để tự động ưu tiên bản sub khớp thời gian với nguồn phim HD/FHD trên KKPhim
 */
export const detectSubtitleReleaseInfo = (
  sub: any,
  movieQuality = 'FHD'
): { tag: string; score: number } => {
  const rawMeta = `${sub?.subtitleFileName || ''} ${sub?.movieReleaseName || ''} ${sub?.releaseOther || ''}`;
  const isCamVideo = /\b(CAM|HDTS|HDCAM|TS|TELESYNC)\b/i.test(movieQuality || '');

  const isCamSub = /\b(HDCAM|HDTS|CAMRIP|CAM|TELESYNC|TS|TELECINE|TC|HDTC|SCR|DVDSCR)\b/i.test(rawMeta);
  const isWebDlSub = /\b(WEB[-\s.]?DL|NF|AMZN|ATVP|DSNP|HMAX|ITUNES|PCOK)\b/i.test(rawMeta);
  const isWebRipSub = /\b(WEBRIP|WEB[-\s.]?RIP|WEB)\b/i.test(rawMeta);
  const isBluRaySub = /\b(BLURAY|BLU[-\s.]?RAY|BDRIP|BRRIP|REMUX)\b/i.test(rawMeta);
  const isSdh = /\b(SDH|HI)\b/i.test(rawMeta);
  const sdhPenalty = isSdh ? 3 : 0;

  if (isCamVideo) {
    if (isCamSub) return { tag: 'HDTS/CAM', score: 150 - sdhPenalty };
    if (isWebDlSub) return { tag: 'WEB-DL', score: 30 - sdhPenalty };
    if (isWebRipSub) return { tag: 'WEBRip', score: 20 - sdhPenalty };
    return { tag: 'Bản thường', score: 10 - sdhPenalty };
  }

  // Mặc định cho phim FHD / HD chuẩn trên KKPhim: ưu tiên tuyệt đối WEB-DL, đẩy HDTS/CAM xuống cuối
  if (isCamSub) return { tag: 'HDTS/CAM', score: -200 - sdhPenalty };
  if (isWebDlSub) return { tag: 'WEB-DL', score: 120 - sdhPenalty };
  if (isWebRipSub) return { tag: 'WEBRip', score: 85 - sdhPenalty };
  if (isBluRaySub) return { tag: 'BluRay', score: 60 - sdhPenalty };

  return { tag: 'Bản chuẩn', score: 35 - sdhPenalty };
};

// GET /api/dubbing/subtitles?imdbId=tt...&type=movie|series&season=1&episode=1&quality=FHD
export const getSubtitles = async (req: Request, res: Response) => {
  try {
    const imdbId = String(req.query.imdbId || '').trim();
    const type = String(req.query.type || 'movie').trim().toLowerCase();
    const season = parseInt(String(req.query.season || '1'), 10);
    const episode = parseInt(String(req.query.episode || '1'), 10);
    const movieQuality = String(req.query.quality || 'FHD').trim().slice(0, 30);
    const isCamQuality = /\b(CAM|HDTS|HDCAM|TS)\b/i.test(movieQuality);

    if (!/^tt\d{5,12}$/.test(imdbId)) {
      return res.status(400).json({ message: 'Mã IMDb ID không hợp lệ (ví dụ hợp lệ: tt1375666).' });
    }
    if (type !== 'movie' && type !== 'series') {
      return res.status(400).json({ message: 'Tham số type chỉ chấp nhận movie hoặc series.' });
    }
    if (Number.isNaN(season) || season < 1 || season > 99 || Number.isNaN(episode) || episode < 1 || episode > 2000) {
      return res.status(400).json({ message: 'Tham số season hoặc episode không hợp lệ.' });
    }

    const qKey = isCamQuality ? 'cam' : 'hd';
    const cacheKey = type === 'series' ? `${imdbId}:s${season}:e${episode}:${qKey}` : `${imdbId}:${qKey}`;
    const cached = subtitleCache.get(cacheKey);
    if (cached) {
      return res.json({ found: true, ...cached });
    }

    const lookupPath = type === 'series' ? `series/${imdbId}:${season}:${episode}` : `movie/${imdbId}`;
    const apiUrl = `https://opensubtitles-v3.strem.io/subtitles/${lookupPath}.json`;

    const listRes = await axios.get(apiUrl, { timeout: 10000, maxContentLength: 1024 * 1024 });
    const rawSubs: any[] = Array.isArray(listRes.data?.subtitles) ? listRes.data.subtitles : [];

    const validSubs = rawSubs
      .filter((s) => (s.lang === 'vie' || s.lang === 'eng') && isAllowedSubtitleUrl(s.url))
      .map((s, origIdx) => {
        const info = detectSubtitleReleaseInfo(s, movieQuality);
        return { ...s, _tag: info.tag, _score: info.score, _origIdx: origIdx };
      });

    if (validSubs.length === 0) {
      return res.json({ found: false, tracks: [], cues: [] });
    }

    const sortByScore = (a: any, b: any) =>
      b._score !== a._score ? b._score - a._score : a._origIdx - b._origIdx;

    const vieSubs = validSubs.filter((s) => s.lang === 'vie').sort(sortByScore);
    const engSubs = validSubs.filter((s) => s.lang === 'eng').sort(sortByScore);

    const tracks: SubtitleTrackInfo[] = [
      ...vieSubs.slice(0, 6).map((s, idx) => ({
        id: String(s.id || `vie-${idx}`),
        lang: 'vie',
        label: `Tiếng Việt #${idx + 1} • ${s._tag}`,
        url: s.url,
      })),
      ...engSubs.slice(0, 4).map((s, idx) => ({
        id: String(s.id || `eng-${idx}`),
        lang: 'eng',
        label: `Tiếng Anh -> Dịch VI #${idx + 1} • ${s._tag}`,
        url: s.url,
      })),
    ];

    const selected = tracks[0];
    const subFileRes = await axios.get(selected.url, {
      responseType: 'text',
      timeout: 10000,
      maxContentLength: 2 * 1024 * 1024,
    });

    const cues = parseSrtContent(String(subFileRes.data || ''));
    if (cues.length === 0) {
      return res.json({ found: false, tracks, cues: [] });
    }

    const payload = {
      lang: selected.lang,
      needsTranslation: selected.lang !== 'vie',
      selectedTrackId: selected.id,
      tracks,
      cues,
    };

    subtitleCache.set(cacheKey, payload);
    return res.json({ found: true, ...payload });
  } catch (error: any) {
    console.error('Dubbing getSubtitles error:', error.message);
    return res.status(502).json({ message: 'Không thể kết nối kho phụ đề tự động lúc này. Bạn có thể tải file .srt từ máy.' });
  }
};

// GET /api/dubbing/subtitles/load?url=...&lang=vie|eng
export const loadSubtitleTrack = async (req: Request, res: Response) => {
  try {
    const url = String(req.query.url || '').trim();
    const lang = String(req.query.lang || 'vie').trim().toLowerCase() === 'eng' ? 'eng' : 'vie';

    if (!isAllowedSubtitleUrl(url)) {
      return res.status(400).json({ message: 'URL phụ đề không hợp lệ hoặc không thuộc nguồn được phép.' });
    }

    const subFileRes = await axios.get(url, {
      responseType: 'text',
      timeout: 10000,
      maxContentLength: 2 * 1024 * 1024,
    });

    const cues = parseSrtContent(String(subFileRes.data || ''));
    return res.json({
      found: cues.length > 0,
      lang,
      needsTranslation: lang !== 'vie',
      cues,
    });
  } catch (error: any) {
    console.error('Dubbing loadSubtitleTrack error:', error.message);
    return res.status(502).json({ message: 'Không thể tải bản phụ đề đã chọn.' });
  }
};

const fetchBatchTranslationVi = async (joinedText: string): Promise<string> => {
  // Cổng chính: POST translate.googleapis.com/translate_a/single (tránh giới hạn độ dài URL GET & tránh 429)
  try {
    const body = new URLSearchParams({
      client: 'gtx',
      sl: 'auto',
      tl: 'vi',
      dt: 't',
      q: joinedText,
    }).toString();

    const gtxRes = await axios.post(
      'https://translate.googleapis.com/translate_a/single',
      body,
      {
        timeout: 8000,
        httpsAgent: keepAliveHttpsAgent,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          'User-Agent': BROWSER_USER_AGENT,
        },
      }
    );

    if (Array.isArray(gtxRes.data?.[0])) {
      return gtxRes.data[0].map((part: any) => part?.[0] || '').join('');
    }
  } catch {
    // Tự động chuyển sang cổng dự phòng thứ 2 bên dưới
  }

  // Cổng dự phòng 2: POST clients5.google.com/translate_a/t
  const fallbackBody = new URLSearchParams({ q: joinedText }).toString();
  const fbRes = await axios.post(
    'https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=vi',
    fallbackBody,
    {
      timeout: 8000,
      httpsAgent: keepAliveHttpsAgent,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        'User-Agent': BROWSER_USER_AGENT,
      },
    }
  );

  if (Array.isArray(fbRes.data)) {
    if (Array.isArray(fbRes.data[0])) {
      return String(fbRes.data[0][0] || '');
    }
    if (typeof fbRes.data[0] === 'string') {
      return fbRes.data[0];
    }
  }
  return '';
};

// POST /api/dubbing/translate-cues  Body: { texts: string[] }
export const translateCues = async (req: Request, res: Response) => {
  try {
    const texts = req.body?.texts;
    if (!Array.isArray(texts) || texts.length === 0 || texts.length > 80) {
      return res.status(400).json({ message: 'Mảng texts phải chứa từ 1 đến 80 câu thoại.' });
    }

    const sanitized = texts.map((t) =>
      String(t || '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 350)
    );
    const results: string[] = new Array(sanitized.length);
    const uncachedIndices: number[] = [];

    sanitized.forEach((txt, idx) => {
      if (!txt) {
        results[idx] = '';
        return;
      }
      const cached = translationCache.get(txt);
      if (cached !== undefined) {
        results[idx] = cached;
      } else {
        uncachedIndices.push(idx);
      }
    });

    if (uncachedIndices.length > 0) {
      const joined = uncachedIndices.map((i) => sanitized[i]).join('\n');
      const fullTranslated = await fetchBatchTranslationVi(joined);
      const splitLines = fullTranslated.split('\n');

      uncachedIndices.forEach((origIdx, pos) => {
        const viText = (splitLines[pos] || sanitized[origIdx]).trim();
        results[origIdx] = viText;
        translationCache.set(sanitized[origIdx], viText);
      });
    }

    return res.json({ translations: results });
  } catch (error: any) {
    console.error('Dubbing translateCues error:', error.message);
    return res.status(502).json({ message: 'Dịch phụ đề tự động tạm thời gián đoạn.' });
  }
};

// GET /api/dubbing/tts?text=...
export const streamTTS = async (req: Request, res: Response) => {
  try {
    const text = String(req.query.text || '').trim();
    if (!text || text.length > 260) {
      return res.status(400).json({ message: 'Đoạn thoại cần đọc phải từ 1 đến 260 ký tự.' });
    }

    const sendMp3 = (buf: Buffer) => {
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.send(buf);
    };

    const cachedAudio = ttsAudioCache.get(text);
    if (cachedAudio) {
      return sendMp3(cachedAudio);
    }

    let pendingPromise = inFlightTtsMap.get(text);
    if (!pendingPromise) {
      pendingPromise = (async () => {
        const ttsUrls = [
          `https://translate.google.com/translate_tts?ie=UTF-8&tl=vi&client=tw-ob&q=${encodeURIComponent(text)}`,
          `https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=vi&client=gtx&q=${encodeURIComponent(text)}`,
        ];

        let audioBuffer: Buffer | null = null;
        let lastErr: any = null;

        for (const ttsUrl of ttsUrls) {
          try {
            const ttsRes = await axios.get(ttsUrl, {
              responseType: 'arraybuffer',
              timeout: 7000,
              maxContentLength: 1024 * 1024,
              httpsAgent: keepAliveHttpsAgent,
              headers: {
                'User-Agent': BROWSER_USER_AGENT,
              },
            });
            audioBuffer = Buffer.from(ttsRes.data);
            break;
          } catch (err) {
            lastErr = err;
          }
        }

        if (!audioBuffer) {
          throw lastErr || new Error('TTS upstream failed');
        }

        ttsAudioCache.set(text, audioBuffer);
        return audioBuffer;
      })().finally(() => {
        inFlightTtsMap.delete(text);
      });

      inFlightTtsMap.set(text, pendingPromise);
    }

    const resolvedBuffer = await pendingPromise;
    return sendMp3(resolvedBuffer);
  } catch (error: any) {
    console.error('Dubbing streamTTS error:', error.message);
    return res.status(502).json({ message: 'Không thể tạo giọng đọc TTS lúc này.' });
  }
};
