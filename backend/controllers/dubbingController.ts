import { Request, Response } from 'express';
import axios from 'axios';

/**
 * Controller xử lý Phụ đề tự động, Dịch thuật & Giọng đọc TTS cho AI Thuyết Minh
 * Refs: REQ-DUB-007, REQ-DUB-009, REQ-DUB-011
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
const roleCache = new SimpleLRUCache<'M' | 'F'>(4000, 60 * 60 * 1000);
const ttsAudioCache = new SimpleLRUCache<{ buffer: Buffer; engine: string }>(600, 30 * 60 * 1000);

const BROWSER_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

/**
 * Suy luận nhanh giới tính người nói ('M' Nam / 'F' Nữ) dựa trên đại từ nhân xưng & ngữ cảnh xưng hô Tiếng Việt (REQ-MVD-001, REQ-MVD-002)
 */
export const inferViSpeakerGender = (
  viText: string,
  fallbackRole: 'M' | 'F' = 'F'
): 'M' | 'F' => {
  const norm = String(viText || '').trim().toLowerCase();
  if (!norm) return fallbackRole;

  // Các dấu hiệu mạnh người nói là Nữ (xưng em/thiếp/mẹ/bổn cung hoặc gọi chồng/chàng/bệ hạ)
  const strongFemaleSelf =
    /^(em|thiếp|thần thiếp|nô tỳ|bổn cung|mẹ|má|chị)\b|\b(em sẽ|em không|em biết|em muốn|em yêu|em sợ|em xin|thần thiếp|thiếp không|thiếp sẽ|bổn cung|nô tỳ|chồng ơi|chàng ơi)\b/i;
  // Các dấu hiệu mạnh người nói là Nam (xưng anh/trẫm/bổn vương/tại hạ/bố hoặc gọi nàng/ái phi/hoàng hậu/vợ ơi)
  const strongMaleSelf =
    /^(anh|trẫm|bổn vương|lão phu|tại hạ|bố|ba|cha|đại ca)\b|\b(anh sẽ|anh không|anh biết|anh muốn|anh yêu|anh xin|trẫm sẽ|trẫm đã|trẫm không|bổn vương|tại hạ|vợ ơi|nàng ơi|ái khanh|ái phi)\b/i;

  const isF = strongFemaleSelf.test(norm);
  const isM = strongMaleSelf.test(norm);

  if (isF && !isM) return 'F';
  if (isM && !isF) return 'M';

  // Dấu hiệu phụ qua đối tượng được gọi ở đầu câu
  if (/^(bệ hạ|điện hạ|công tử|thiếu gia|tướng quân|anh ơi)\b/i.test(norm)) return 'F';
  if (/^(hoàng hậu|công chúa|tiểu thư|nàng|em ơi)\b/i.test(norm)) return 'M';

  return fallbackRole;
};

export const inferRolesForBatch = (viLines: string[]): Array<'M' | 'F'> => {
  let lastRole: 'M' | 'F' = 'F';
  return viLines.map((line) => {
    // Luân phiên nhẹ cho các câu hội thoại ngắn không có đại từ để tạo cảm giác đối đáp tự nhiên
    const nextFallback: 'M' | 'F' = lastRole === 'F' ? 'M' : 'F';
    const detected = inferViSpeakerGender(line, nextFallback);
    lastRole = detected;
    return detected;
  });
};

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

// GET /api/dubbing/capabilities — Kiểm tra các tính năng AI nâng cao đang kích hoạt trên server
export const getDubbingCapabilities = (_req: Request, res: Response) => {
  return res.json({
    contextAI: Boolean(process.env.GEMINI_API_KEY),
    studioMultiVoice: Boolean(process.env.GOOGLE_TTS_API_KEY),
  });
};

// Gọi Gemini 2.5 Flash-Lite dịch ngữ cảnh điện ảnh + phân vai Nam/Nữ (REQ-MVD-001, REQ-MVD-002)
const callGeminiContextBatch = async (
  lines: string[],
  sourceLang: 'eng' | 'vie',
  movieContext?: { title?: string; genre?: string; plot?: string }
): Promise<{ translations: string[]; roles: Array<'M' | 'F'> } | null> => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || lines.length === 0) return null;

  const title = String(movieContext?.title || '').slice(0, 120);
  const genre = String(movieContext?.genre || '').slice(0, 120);
  const plot = String(movieContext?.plot || '').replace(/<[^>]+>/g, '').slice(0, 280);

  const contextHeader = title
    ? `Phim: "${title}" | Thể loại: ${genre || 'Phim truyện'} | Tóm tắt: ${plot}`
    : 'Phim điện ảnh / truyền hình';

  const prompt =
    sourceLang === 'vie'
      ? `${contextHeader}\nPhân tích danh sách ${lines.length} câu thoại Tiếng Việt dưới đây và dự đoán giới tính nhân vật đang nói từng câu ("M" cho Nam, "F" cho Nữ) dựa vào đại từ xưng hô và mạch đối thoại.\nTrả về ĐÚNG một mảng JSON gồm ${lines.length} phần tử chuỗi "M" hoặc "F" theo đúng thứ tự.\nInput:\n${JSON.stringify(lines)}`
      : `${contextHeader}\nDịch ${lines.length} câu thoại phim dưới đây sang Tiếng Việt tự nhiên như biên kịch thuyết minh phim chuyên nghiệp (chọn đúng đại từ xưng hô phù hợp bối cảnh phim như Anh-Em, Trẫm-Nàng, Bệ hạ-Thần thiếp, Mày-Tao, Cậu-Tớ; câu gọn súc tích dễ đọc thành tiếng) VÀ dự đoán giới tính người nói ("M" cho Nam, "F" cho Nữ).\nTrả về ĐÚNG mảng JSON có đúng ${lines.length} phần tử dạng [{"v":"câu tiếng Việt","r":"M" hoặc "F"}].\nInput:\n${JSON.stringify(lines)}`;

  const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`;
  const geminiRes = await axios.post(
    geminiUrl,
    {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.2,
      },
    },
    { timeout: 10000 }
  );

  const rawJsonText = geminiRes.data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawJsonText) return null;

  const parsed = JSON.parse(rawJsonText);
  if (!Array.isArray(parsed) || parsed.length !== lines.length) return null;

  if (sourceLang === 'vie') {
    const roles: Array<'M' | 'F'> = parsed.map((r: any) =>
      String(r).toUpperCase() === 'M' ? 'M' : 'F'
    );
    return { translations: lines, roles };
  }

  const translations = parsed.map((item: any, idx: number) =>
    String(item?.v || lines[idx]).replace(/\s+/g, ' ').trim()
  );
  const roles: Array<'M' | 'F'> = parsed.map((item: any, idx: number) => {
    const r = String(item?.r || '').toUpperCase();
    if (r === 'M' || r === 'F') return r;
    return inferViSpeakerGender(translations[idx], idx % 2 === 0 ? 'F' : 'M');
  });

  return { translations, roles };
};

// POST /api/dubbing/translate-cues  Body: { texts: string[], sourceLang?: 'eng'|'vie', movieContext?: { title, genre, plot } }
export const translateCues = async (req: Request, res: Response) => {
  try {
    const texts = req.body?.texts;
    if (!Array.isArray(texts) || texts.length === 0 || texts.length > 80) {
      return res.status(400).json({ message: 'Mảng texts phải chứa từ 1 đến 80 câu thoại.' });
    }

    const sourceLang: 'eng' | 'vie' =
      String(req.body?.sourceLang || 'eng').toLowerCase() === 'vie' ? 'vie' : 'eng';
    const movieContext = req.body?.movieContext;
    const contextKeyPrefix = String(movieContext?.title || '')
      .trim()
      .toLowerCase()
      .slice(0, 40);

    const sanitized = texts.map((t) =>
      String(t || '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 350)
    );
    const results: string[] = new Array(sanitized.length);
    const roles: Array<'M' | 'F'> = new Array(sanitized.length);
    const uncachedIndices: number[] = [];

    sanitized.forEach((txt, idx) => {
      if (!txt) {
        results[idx] = '';
        roles[idx] = 'F';
        return;
      }
      const cacheKey = contextKeyPrefix ? `${contextKeyPrefix}|${sourceLang}|${txt}` : `${sourceLang}|${txt}`;
      const cachedVi = sourceLang === 'vie' ? txt : translationCache.get(cacheKey) ?? translationCache.get(txt);
      const cachedRole = roleCache.get(cacheKey);

      const isFullyCached =
        sourceLang === 'vie'
          ? cachedRole !== undefined
          : cachedVi !== undefined && (cachedRole !== undefined || !process.env.GEMINI_API_KEY);

      if (isFullyCached && cachedVi !== undefined) {
        results[idx] = cachedVi;
        roles[idx] = cachedRole ?? inferViSpeakerGender(cachedVi, idx % 2 === 0 ? 'F' : 'M');
      } else {
        uncachedIndices.push(idx);
      }
    });

    let engineUsed = process.env.GEMINI_API_KEY
      ? 'gemini-context'
      : sourceLang === 'vie'
      ? 'heuristic-roles'
      : 'standard-gtx';

    if (uncachedIndices.length > 0) {
      const subsetLines = uncachedIndices.map((i) => sanitized[i]);
      let geminiSuccess = false;

      if (process.env.GEMINI_API_KEY) {
        try {
          const geminiOut = await callGeminiContextBatch(subsetLines, sourceLang, movieContext);
          if (geminiOut) {
            uncachedIndices.forEach((origIdx, pos) => {
              const viText = geminiOut.translations[pos] || sanitized[origIdx];
              const role = geminiOut.roles[pos] || 'F';
              const cacheKey = contextKeyPrefix
                ? `${contextKeyPrefix}|${sourceLang}|${sanitized[origIdx]}`
                : `${sourceLang}|${sanitized[origIdx]}`;
              results[origIdx] = viText;
              roles[origIdx] = role;
              if (sourceLang !== 'vie') {
                translationCache.set(cacheKey, viText);
                translationCache.set(sanitized[origIdx], viText);
              }
              roleCache.set(cacheKey, role);
            });
            geminiSuccess = true;
          }
        } catch (gemErr: any) {
          console.warn('Gemini context dubbing fallback triggered:', gemErr.message);
        }
      }

      if (!geminiSuccess) {
        if (sourceLang === 'vie') {
          engineUsed = 'heuristic-roles';
          const inferred = inferRolesForBatch(subsetLines);
          uncachedIndices.forEach((origIdx, pos) => {
            const cacheKey = contextKeyPrefix
              ? `${contextKeyPrefix}|${sourceLang}|${sanitized[origIdx]}`
              : `${sourceLang}|${sanitized[origIdx]}`;
            results[origIdx] = sanitized[origIdx];
            roles[origIdx] = inferred[pos];
            roleCache.set(cacheKey, inferred[pos]);
          });
        } else {
          engineUsed = 'standard-gtx';
          const joined = subsetLines.join('\n');
          const fullTranslated = await fetchBatchTranslationVi(joined);
          const splitLines = fullTranslated.split('\n');
          const translatedSubset = uncachedIndices.map((origIdx, pos) =>
            (splitLines[pos] || sanitized[origIdx]).trim()
          );
          const inferred = inferRolesForBatch(translatedSubset);

          uncachedIndices.forEach((origIdx, pos) => {
            const viText = translatedSubset[pos];
            const cacheKey = contextKeyPrefix
              ? `${contextKeyPrefix}|${sourceLang}|${sanitized[origIdx]}`
              : `${sourceLang}|${sanitized[origIdx]}`;
            results[origIdx] = viText;
            roles[origIdx] = inferred[pos];
            translationCache.set(cacheKey, viText);
            translationCache.set(sanitized[origIdx], viText);
            roleCache.set(cacheKey, inferred[pos]);
          });
        }
      }
    }

    return res.json({ translations: results, roles, engine: engineUsed });
  } catch (error: any) {
    console.error('Dubbing translateCues error:', error.message);
    return res.status(502).json({ message: 'Dịch phụ đề tự động tạm thời gián đoạn.' });
  }
};

// GET /api/dubbing/tts?text=...&voice=female|male
export const streamTTS = async (req: Request, res: Response) => {
  try {
    const text = String(req.query.text || '').trim();
    const voice: 'male' | 'female' =
      String(req.query.voice || 'female').toLowerCase() === 'male' ? 'male' : 'female';

    if (!text || text.length > 260) {
      return res.status(400).json({ message: 'Đoạn thoại cần đọc phải từ 1 đến 260 ký tự.' });
    }

    const googleCloudKey = process.env.GOOGLE_TTS_API_KEY;
    const cacheKey = `${googleCloudKey ? 'gcloud' : 'std'}:${voice}:${text}`;

    const sendAudioResponse = (buffer: Buffer, engine: string) => {
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('Access-Control-Expose-Headers', 'X-Voice-Engine');
      res.setHeader('X-Voice-Engine', engine);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.send(buffer);
    };

    const cachedAudio = ttsAudioCache.get(cacheKey);
    if (cachedAudio) {
      return sendAudioResponse(cachedAudio.buffer, cachedAudio.engine);
    }

    // Tầng 1: Nếu có GOOGLE_TTS_API_KEY -> Dùng giọng chuẩn phòng thu Google Cloud WaveNet Nam (D) / Nữ (A)
    if (googleCloudKey) {
      try {
        const gcloudUrl = `https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(googleCloudKey)}`;
        const gcloudRes = await axios.post(
          gcloudUrl,
          {
            input: { text },
            voice: {
              languageCode: 'vi-VN',
              name: voice === 'male' ? 'vi-VN-Wavenet-D' : 'vi-VN-Wavenet-A',
            },
            audioConfig: {
              audioEncoding: 'MP3',
              speakingRate: 1.05,
              pitch: voice === 'male' ? -1.5 : 0.0,
            },
          },
          { timeout: 7000 }
        );

        if (gcloudRes.data?.audioContent) {
          const wavenetBuffer = Buffer.from(gcloudRes.data.audioContent, 'base64');
          ttsAudioCache.set(cacheKey, { buffer: wavenetBuffer, engine: 'google-wavenet' });
          return sendAudioResponse(wavenetBuffer, 'google-wavenet');
        }
      } catch (gErr: any) {
        console.warn('Google Cloud WaveNet fallback to standard TTS:', gErr.message);
      }
    }

    // Tầng 2 (Mặc định 0đ): Stream MP3 tiêu chuẩn kèm cờ standard-dsp để trình duyệt kích hoạt Web Audio Male/Female DSP
    const stdCacheKey = `std:shared:${text}`;
    const cachedStd = ttsAudioCache.get(stdCacheKey);
    if (cachedStd) {
      return sendAudioResponse(cachedStd.buffer, 'standard-dsp');
    }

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

    ttsAudioCache.set(stdCacheKey, { buffer: audioBuffer, engine: 'standard-dsp' });
    return sendAudioResponse(audioBuffer, 'standard-dsp');
  } catch (error: any) {
    console.error('Dubbing streamTTS error:', error.message);
    return res.status(502).json({ message: 'Không thể tạo giọng đọc TTS lúc này.' });
  }
};
