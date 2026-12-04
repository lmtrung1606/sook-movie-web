import { useState, useEffect, useRef, useCallback } from 'react';
import apiClient from '../utils/apiClient';
import { parseSubtitleText } from '../utils/srtParser';
import {
  applyVoiceProfileToAudio,
  findBestNativeViVoice,
} from '../utils/voiceAudioProcessor';

/**
 * Custom Hook điều phối "AI Thuyết Minh Tự Động V2 — Đa Giọng Đọc & Ngữ Cảnh Điện Ảnh"
 * - Tự động tải phụ đề theo IMDb ID (ưu tiên WEB-DL chuẩn HD)
 * - Dịch ngữ cảnh điện ảnh + phân vai Nam/Nữ ('M'/'F') qua Gemini Flash (tự động fallback Google GTX + Heuristic)
 * - Hỗ trợ 3 chế độ giọng đọc: 🎭 Đối đáp Nam-Nữ ('auto-duet'), 👩 Giọng Nữ ('female'), 👨 Giọng Nam ('male')
 * - Kết hợp 3 tầng âm thanh: Google Cloud WaveNet -> Web Audio DSP Voice Shaper -> Browser Native Neural Voices
 * - Đồng bộ trạng thái bật/tắt, độ lệch nhịp và chế độ giọng đọc trong Phòng Xem Chung
 * Refs: REQ-DUB-007..010, REQ-MVD-001..005
 */

const VI_DIACRITIC_REGEX =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

const VALID_VOICE_MODES = ['auto-duet', 'female', 'male'];
const VOICE_MODE_STORAGE_KEY = 'sook_ai_voice_mode';

// Bù khoảng lặng ~180ms đầu file MP3 TTS + ~50ms giải mã âm thanh để tiếng khớp ngay lúc mở miệng
const LEAD_TIME_SEC = 0.25;
const MAX_BLOB_CACHE = 110;
const MAX_CONCURRENT_PRELOADS = 3;

const detectNeedsTranslation = (cues = []) => {
  if (!cues.length) return false;
  const sample = cues.slice(0, Math.min(40, cues.length));
  const viMatches = sample.filter((c) => VI_DIACRITIC_REGEX.test(c.text)).length;
  return viMatches / sample.length < 0.1;
};

const truncateForTTS = (text = '', maxLen = 250) => {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace > 150 ? sliced.slice(0, lastSpace) : sliced).trim();
};

/**
 * Suy luận tức thì vai nói ('M' Nam / 'F' Nữ) phía Client cho phụ đề Tiếng Việt có sẵn (0ms delay)
 */
const inferClientViRole = (viText = '', fallbackRole = 'F') => {
  const norm = String(viText || '').trim().toLowerCase();
  if (!norm) return fallbackRole;

  const strongFemale =
    /^(em|thiếp|thần thiếp|nô tỳ|bổn cung|mẹ|má|chị)\b|\b(em sẽ|em không|em biết|em muốn|em yêu|em sợ|em xin|thần thiếp|thiếp không|thiếp sẽ|bổn cung|nô tỳ|chồng ơi|chàng ơi)\b/i;
  const strongMale =
    /^(anh|trẫm|bổn vương|lão phu|tại hạ|bố|ba|cha|đại ca)\b|\b(anh sẽ|anh không|anh biết|anh muốn|anh yêu|anh xin|trẫm sẽ|trẫm đã|trẫm không|bổn vương|tại hạ|vợ ơi|nàng ơi|ái khanh|ái phi)\b/i;

  const isF = strongFemale.test(norm);
  const isM = strongMale.test(norm);
  if (isF && !isM) return 'F';
  if (isM && !isF) return 'M';

  if (/^(bệ hạ|điện hạ|công tử|thiếu gia|tướng quân|anh ơi)\b/i.test(norm)) return 'F';
  if (/^(hoàng hậu|công chúa|tiểu thư|nàng|em ơi)\b/i.test(norm)) return 'M';

  return fallbackRole;
};

const assignInitialViRoles = (cues = []) => {
  let prevRole = 'F';
  return cues.map((c) => {
    const nextFallback = prevRole === 'F' ? 'M' : 'F';
    const role = inferClientViRole(c.viText || c.text, nextFallback);
    prevRole = role;
    return { ...c, role };
  });
};

const readInitialVoiceMode = () => {
  if (typeof window === 'undefined') return 'auto-duet';
  try {
    const saved = localStorage.getItem(VOICE_MODE_STORAGE_KEY);
    return VALID_VOICE_MODES.includes(saved) ? saved : 'auto-duet';
  } catch {
    return 'auto-duet';
  }
};

export const useAIVoiceover = ({
  videoRef,
  imdbId,
  movieQuality = 'FHD',
  movieContext = null,
  isSeries = false,
  seasonNumber = 1,
  episodeNumber = 1,
  onSyncBroadcast,
}) => {
  const [enabled, setEnabled] = useState(false);
  const [status, setStatus] = useState('idle'); // idle | loading | translating | ready | no-subs | error
  const [statusMessage, setStatusMessage] = useState('Tắt');
  const [tracks, setTracks] = useState([]);
  const [selectedTrackId, setSelectedTrackId] = useState('');
  const [cuesCount, setCuesCount] = useState(0);
  const [activeText, setActiveText] = useState('');
  const [activeRole, setActiveRole] = useState('F'); // 'M' | 'F'
  const [voiceMode, setVoiceModeState] = useState(readInitialVoiceMode); // 'auto-duet' | 'female' | 'male'
  const [preferNativeNeural, setPreferNativeNeural] = useState(false);
  const [hasNativeNeuralVoices, setHasNativeNeuralVoices] = useState(false);
  const [capabilities, setCapabilities] = useState({
    contextAI: false,
    studioMultiVoice: false,
  });
  const [duckRatio, setDuckRatio] = useState(0.25);
  const [syncOffset, setSyncOffset] = useState(0);

  const cuesRef = useRef([]);
  const needsTranslationRef = useRef(false);
  const translatingBatchRef = useRef(false);
  const analyzingRolesBatchRef = useRef(false);
  const translateCooldownUntilRef = useRef(0);
  const enabledRef = useRef(false);
  const voiceModeRef = useRef(voiceMode);
  const preferNativeNeuralRef = useRef(preferNativeNeural);
  const capabilitiesRef = useRef(capabilities);
  const movieContextRef = useRef(movieContext);
  const duckRatioRef = useRef(0.25);
  const syncOffsetRef = useRef(0);

  const ttsAudioRef = useRef(null);
  // Map<`${voice}:${text}`, { blobUrl: string, engine: string }>
  const ttsBlobCacheRef = useRef(new Map());
  // Map<`${voice}:${text}`, Promise<{ blobUrl: string, engine: string } | null>>
  const ttsInFlightMapRef = useRef(new Map());
  const speakGenIdRef = useRef(0);
  const lastSpokenCueIndexRef = useRef(-1);
  const isSpeakingRef = useRef(false);
  const isDuckedRef = useRef(false);
  const baseVolumeRef = useRef(1);
  const loadedLookupKeyRef = useRef('');

  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  useEffect(() => {
    voiceModeRef.current = voiceMode;
  }, [voiceMode]);

  useEffect(() => {
    preferNativeNeuralRef.current = preferNativeNeural;
  }, [preferNativeNeural]);

  useEffect(() => {
    movieContextRef.current = movieContext;
  }, [movieContext]);

  // Kiểm tra năng lực AI trên Backend & giọng Neural có sẵn trên trình duyệt (Edge NamMinh / HoaiMy)
  useEffect(() => {
    let mounted = true;
    apiClient
      .get('/api/dubbing/capabilities')
      .then((res) => {
        if (!mounted || !res?.data) return;
        const nextCaps = {
          contextAI: Boolean(res.data.contextAI),
          studioMultiVoice: Boolean(res.data.studioMultiVoice),
        };
        capabilitiesRef.current = nextCaps;
        setCapabilities(nextCaps);
      })
      .catch(() => {});

    const detectBrowserVoices = () => {
      const maleCheck = findBestNativeViVoice('male');
      const femaleCheck = findBestNativeViVoice('female');
      if (mounted) {
        setHasNativeNeuralVoices(Boolean(maleCheck.isNeural && femaleCheck.isNeural));
      }
    };

    detectBrowserVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', detectBrowserVoices);
      return () => {
        mounted = false;
        window.speechSynthesis.removeEventListener?.('voiceschanged', detectBrowserVoices);
      };
    }
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    duckRatioRef.current = duckRatio;
    const video = videoRef?.current;
    if (video && isDuckedRef.current) {
      video.volume = Math.max(0.05, Math.min(1, baseVolumeRef.current * duckRatio));
    }
  }, [duckRatio, videoRef]);

  useEffect(() => {
    syncOffsetRef.current = syncOffset;
  }, [syncOffset]);

  const resolveCueTargetGender = useCallback((cue) => {
    const mode = voiceModeRef.current;
    if (mode === 'male') return 'male';
    if (mode === 'female') return 'female';
    return cue?.role === 'M' ? 'male' : 'female';
  }, []);

  const restoreVideoVolume = useCallback(() => {
    const video = videoRef?.current;
    if (video && isDuckedRef.current) {
      isDuckedRef.current = false;
      video.volume = Math.max(0, Math.min(1, baseVolumeRef.current));
    } else {
      isDuckedRef.current = false;
    }
  }, [videoRef]);

  const applyAudioDucking = useCallback(() => {
    const video = videoRef?.current;
    if (!video || video.muted) return;
    if (!isDuckedRef.current) {
      baseVolumeRef.current = video.volume > 0 ? video.volume : 1;
      isDuckedRef.current = true;
    }
    video.volume = Math.max(0.05, Math.min(1, baseVolumeRef.current * duckRatioRef.current));
  }, [videoRef]);

  const stopSpeaking = useCallback(
    (resetLastCue = false) => {
      speakGenIdRef.current += 1;
      isSpeakingRef.current = false;
      if (ttsAudioRef.current) {
        try {
          ttsAudioRef.current.onended = null;
          ttsAudioRef.current.onerror = null;
          ttsAudioRef.current.pause();
          ttsAudioRef.current.removeAttribute('src');
        } catch {}
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {}
      }
      if (resetLastCue) {
        lastSpokenCueIndexRef.current = -1;
      }
      setActiveText('');
      restoreVideoVolume();
    },
    [restoreVideoVolume]
  );

  const clearBlobCache = useCallback(() => {
    for (const entry of ttsBlobCacheRef.current.values()) {
      try {
        if (entry?.blobUrl) URL.revokeObjectURL(entry.blobUrl);
      } catch {}
    }
    ttsBlobCacheRef.current.clear();
    ttsInFlightMapRef.current.clear();
  }, []);

  /**
   * Tải âm thanh TTS theo giọng ('female' | 'male') có chia sẻ chung Promise đang bay
   */
  const fetchTtsAudioEntry = useCallback(
    async (rawText, { urgent = false, voice = 'female' } = {}) => {
      const text = truncateForTTS(rawText);
      if (!text) return null;

      const normalizedVoice = voice === 'male' ? 'male' : 'female';
      const cacheKey = `${normalizedVoice}:${text}`;

      if (ttsBlobCacheRef.current.has(cacheKey)) {
        return ttsBlobCacheRef.current.get(cacheKey);
      }

      if (ttsInFlightMapRef.current.has(cacheKey)) {
        return ttsInFlightMapRef.current.get(cacheKey);
      }

      if (!urgent && ttsInFlightMapRef.current.size >= MAX_CONCURRENT_PRELOADS) {
        return null;
      }

      const reqPromise = apiClient
        .get('/api/dubbing/tts', {
          params: { text, voice: normalizedVoice },
          responseType: 'blob',
          timeout: 7500,
        })
        .then((res) => {
          const blobUrl = URL.createObjectURL(res.data);
          const engine = res.headers?.['x-voice-engine'] || 'standard-dsp';
          const entry = { blobUrl, engine };

          if (ttsBlobCacheRef.current.size >= MAX_BLOB_CACHE) {
            const oldestKey = ttsBlobCacheRef.current.keys().next().value;
            if (oldestKey) {
              const oldEntry = ttsBlobCacheRef.current.get(oldestKey);
              if (oldEntry?.blobUrl) URL.revokeObjectURL(oldEntry.blobUrl);
              ttsBlobCacheRef.current.delete(oldestKey);
            }
          }
          ttsBlobCacheRef.current.set(cacheKey, entry);
          return entry;
        })
        .catch(() => null)
        .finally(() => {
          ttsInFlightMapRef.current.delete(cacheKey);
        });

      ttsInFlightMapRef.current.set(cacheKey, reqPromise);
      return reqPromise;
    },
    []
  );

  /**
   * Preload trước tối đa 6 câu thoại sắp tới trong 20 giây tiếp theo theo đúng vai Nam/Nữ
   */
  const preloadUpcomingAround = useCallback(
    (currentVideoTime = 0) => {
      if (preferNativeNeuralRef.current) return;
      const cues = cuesRef.current;
      if (!cues.length || !enabledRef.current) return;
      const offset = syncOffsetRef.current;

      const upcoming = cues
        .filter((c) => {
          const endEff = c.end + offset;
          const startEff = c.start + offset;
          return endEff >= currentVideoTime && startEff <= currentVideoTime + 20;
        })
        .slice(0, 6);

      upcoming.forEach((u, idx) => {
        const txt = needsTranslationRef.current ? u.viText : u.text;
        if (txt) {
          const voice = resolveCueTargetGender(u);
          fetchTtsAudioEntry(txt, { urgent: idx === 0, voice });
        }
      });
    },
    [fetchTtsAudioEntry, resolveCueTargetGender]
  );

  /**
   * Phân vai tinh chỉnh bằng Gemini (nếu bật contextAI) cho phụ đề Tiếng Việt có sẵn ở chế độ Đối đáp Nam-Nữ
   */
  const ensureRolesAnalyzedAround = useCallback(async (currentVideoTime = 0) => {
    if (needsTranslationRef.current) return;
    if (!capabilitiesRef.current.contextAI) return;
    if (voiceModeRef.current !== 'auto-duet') return;
    if (analyzingRolesBatchRef.current) return;

    const cues = cuesRef.current;
    if (!cues.length) return;

    const effectiveNow = currentVideoTime - syncOffsetRef.current;
    const candidates = cues
      .filter(
        (c) =>
          c.end >= effectiveNow - 1 &&
          c.start <= effectiveNow + 240 &&
          !c._aiRoleChecked
      )
      .slice(0, 65);

    if (candidates.length === 0) return;

    analyzingRolesBatchRef.current = true;
    candidates.forEach((c) => {
      c._aiRoleChecked = true;
    });

    try {
      const texts = candidates.map((c) => c.text);
      const res = await apiClient.post('/api/dubbing/translate-cues', {
        texts,
        sourceLang: 'vie',
        movieContext: movieContextRef.current,
      });
      const roles = Array.isArray(res.data?.roles) ? res.data.roles : [];
      candidates.forEach((cue, idx) => {
        if (roles[idx] === 'M' || roles[idx] === 'F') {
          cue.role = roles[idx];
        }
      });
    } catch {
      // Giữ nguyên role suy luận nhanh phía Client nếu mạng chập chờn
    } finally {
      analyzingRolesBatchRef.current = false;
    }
  }, []);

  /**
   * Dịch cuốn chiếu sang Tiếng Việt kèm Ngữ cảnh điện ảnh & Phân vai Nam/Nữ ('M'/'F')
   */
  const ensureTranslatedAround = useCallback(
    async (currentVideoTime = 0, priority = false) => {
      if (!needsTranslationRef.current) return;
      const cues = cuesRef.current;
      if (!cues.length) return;

      if (!priority) {
        if (translatingBatchRef.current) return;
        if (Date.now() < translateCooldownUntilRef.current) return;
      }

      const effectiveNow = currentVideoTime - syncOffsetRef.current;
      const batchLimit = priority ? 50 : 65;

      const candidates = cues
        .filter(
          (c) =>
            c.end >= effectiveNow - 1.5 &&
            c.start <= effectiveNow + 260 &&
            !c.viText &&
            !c._translating
        )
        .slice(0, batchLimit);

      if (candidates.length === 0) return;

      if (!priority) {
        translatingBatchRef.current = true;
      }
      candidates.forEach((c) => {
        c._translating = true;
      });

      try {
        const texts = candidates.map((c) => c.text);
        const res = await apiClient.post('/api/dubbing/translate-cues', {
          texts,
          sourceLang: 'eng',
          movieContext: movieContextRef.current,
        });
        const translations = Array.isArray(res.data?.translations) ? res.data.translations : [];
        const roles = Array.isArray(res.data?.roles) ? res.data.roles : [];
        const engine = res.data?.engine || 'standard-gtx';

        candidates.forEach((cue, i) => {
          const viLine = translations[i] || cue.text;
          cue.viText = viLine;
          cue.role =
            roles[i] === 'M' || roles[i] === 'F'
              ? roles[i]
              : inferClientViRole(viLine, i % 2 === 0 ? 'F' : 'M');
          cue._translating = false;
        });

        translateCooldownUntilRef.current = 0;
        if (enabledRef.current) {
          setStatus('ready');
          const engineTag =
            engine === 'gemini-context' ? 'AI Ngữ cảnh Gemini' : 'Đã dịch tự động VI';
          setStatusMessage(`Sẵn sàng (${cuesRef.current.length} câu thoại - ${engineTag})`);
          const latestTime = videoRef?.current?.currentTime ?? currentVideoTime;
          preloadUpcomingAround(latestTime);
        }
      } catch {
        translateCooldownUntilRef.current = Date.now() + 2500;
        candidates.forEach((cue) => {
          cue._translating = false;
        });
      } finally {
        if (!priority) {
          translatingBatchRef.current = false;
        }
      }
    },
    [preloadUpcomingAround, videoRef]
  );

  const speakWithWebSpeechFallback = useCallback(
    (text, rate = 1.15, targetGender = 'female', expectedGenId) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        if (speakGenIdRef.current === expectedGenId) {
          isSpeakingRef.current = false;
          restoreVideoVolume();
        }
        return false;
      }

      try {
        const { voice: viVoice, isDistinctGender } = findBestNativeViVoice(targetGender);
        const allVoices = window.speechSynthesis.getVoices?.() || [];
        if (allVoices.length > 0 && !viVoice) {
          if (speakGenIdRef.current === expectedGenId) {
            isSpeakingRef.current = false;
            restoreVideoVolume();
          }
          return false;
        }

        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(truncateForTTS(text));
        utter.lang = 'vi-VN';
        utter.rate = rate;
        if (viVoice) {
          utter.voice = viVoice;
        }
        // Nếu trình duyệt chỉ có 1 giọng Tiếng Việt duy nhất, chỉnh nhẹ pitch để phân biệt Nam trầm / Nữ thanh
        if (!isDistinctGender) {
          utter.pitch = targetGender === 'male' ? 0.78 : 1.06;
        }

        isSpeakingRef.current = true;
        applyAudioDucking();

        utter.onend = () => {
          if (speakGenIdRef.current === expectedGenId) {
            isSpeakingRef.current = false;
            setActiveText('');
            restoreVideoVolume();
          }
        };
        utter.onerror = () => {
          if (speakGenIdRef.current === expectedGenId) {
            isSpeakingRef.current = false;
            setActiveText('');
            restoreVideoVolume();
          }
        };
        window.speechSynthesis.speak(utter);
        return true;
      } catch {
        if (speakGenIdRef.current === expectedGenId) {
          isSpeakingRef.current = false;
          restoreVideoVolume();
        }
        return false;
      }
    },
    [applyAudioDucking, restoreVideoVolume]
  );

  const speakCue = useCallback(
    async (cue, nextCue, spokenText) => {
      const clean = truncateForTTS(spokenText);
      if (!clean || !enabledRef.current) return;

      const myGenId = ++speakGenIdRef.current;
      const targetGender = resolveCueTargetGender(cue);
      const displayRole = targetGender === 'male' ? 'M' : 'F';

      const rawDuration = Math.max(1.1, cue.end - cue.start);
      const gapToNext = nextCue ? Math.max(1.0, nextCue.start - cue.start - 0.08) : rawDuration + 0.5;
      const availableSec = Math.min(rawDuration + 0.45, gapToNext);
      const estimatedReadSec = clean.length / 13.5;
      const playbackRate = Math.min(1.45, Math.max(1.12, estimatedReadSec / availableSec));

      setActiveRole(displayRole);
      setActiveText(clean);

      // Tầng ưu tiên tùy chọn: Nếu người dùng bật Giọng Neural Trình Duyệt (NamMinh / HoaiMy trên Edge)
      if (preferNativeNeuralRef.current) {
        const ok = speakWithWebSpeechFallback(clean, playbackRate, targetGender, myGenId);
        if (ok) return;
      }

      const cacheKey = `${targetGender}:${clean}`;
      let audioEntry = ttsBlobCacheRef.current.get(cacheKey) || null;
      if (!audioEntry) {
        audioEntry = await fetchTtsAudioEntry(clean, {
          urgent: true,
          voice: targetGender,
        });
      }

      const video = videoRef?.current;
      if (
        myGenId !== speakGenIdRef.current ||
        !enabledRef.current ||
        !video ||
        video.paused
      ) {
        return;
      }

      if (video.currentTime > cue.end + syncOffsetRef.current + 1.2) {
        isSpeakingRef.current = false;
        setActiveText('');
        restoreVideoVolume();
        return;
      }

      if (audioEntry?.blobUrl) {
        try {
          if (!ttsAudioRef.current) {
            ttsAudioRef.current = new Audio();
          }
          const audio = ttsAudioRef.current;
          audio.onended = null;
          audio.onerror = null;
          audio.pause();
          audio.src = audioEntry.blobUrl;

          applyVoiceProfileToAudio(audio, {
            targetGender,
            basePlaybackRate: playbackRate,
            availableSec,
            estimatedReadSec,
            engine: audioEntry.engine,
          });

          isSpeakingRef.current = true;
          applyAudioDucking();

          audio.onended = () => {
            if (myGenId === speakGenIdRef.current) {
              isSpeakingRef.current = false;
              setActiveText('');
              restoreVideoVolume();
            }
          };
          audio.onerror = () => {
            if (myGenId === speakGenIdRef.current) {
              speakWithWebSpeechFallback(clean, playbackRate, targetGender, myGenId);
            }
          };
          await audio.play();
          return;
        } catch {
          if (myGenId === speakGenIdRef.current) {
            speakWithWebSpeechFallback(clean, playbackRate, targetGender, myGenId);
          }
          return;
        }
      }

      speakWithWebSpeechFallback(clean, playbackRate, targetGender, myGenId);
    },
    [
      applyAudioDucking,
      fetchTtsAudioEntry,
      resolveCueTargetGender,
      restoreVideoVolume,
      speakWithWebSpeechFallback,
      videoRef,
    ]
  );

  // Tự động tải phụ đề từ Backend khi bật AI Thuyết Minh
  const fetchAutoSubtitles = useCallback(async () => {
    if (!imdbId) {
      setStatus('no-subs');
      setStatusMessage('Phim chưa có mã IMDb — hãy tải lên file phụ đề .srt/.vtt từ máy tính.');
      return;
    }

    const type = isSeries ? 'series' : 'movie';
    const lookupKey = `${imdbId}:${type}:s${seasonNumber}:e${episodeNumber}:${movieQuality}`;
    if (loadedLookupKeyRef.current === lookupKey && cuesRef.current.length > 0) {
      setStatus('ready');
      preloadUpcomingAround(videoRef?.current?.currentTime || 0);
      return;
    }

    setStatus('loading');
    setStatusMessage('Đang tìm phụ đề khớp thời gian trên OpenSubtitles...');
    stopSpeaking(true);

    try {
      const res = await apiClient.get('/api/dubbing/subtitles', {
        params: {
          imdbId,
          type,
          season: seasonNumber || 1,
          episode: episodeNumber || 1,
          quality: movieQuality || 'FHD',
        },
      });

      if (!res.data?.found || !Array.isArray(res.data.cues) || res.data.cues.length === 0) {
        cuesRef.current = [];
        setCuesCount(0);
        setTracks(res.data?.tracks || []);
        setStatus('no-subs');
        setStatusMessage('Chưa tìm thấy phụ đề tự động cho tập này. Bạn có thể tải file .srt/.vtt lên!');
        return;
      }

      const mappedCues = res.data.cues.map((c) => ({
        ...c,
        viText: res.data.needsTranslation ? '' : c.text,
      }));
      const rawCues = res.data.needsTranslation
        ? mappedCues
        : assignInitialViRoles(mappedCues);

      cuesRef.current = rawCues;
      needsTranslationRef.current = Boolean(res.data.needsTranslation);
      loadedLookupKeyRef.current = lookupKey;
      setTracks(res.data.tracks || []);
      setSelectedTrackId(res.data.selectedTrackId || '');
      setCuesCount(rawCues.length);

      const nowTime = videoRef?.current?.currentTime || 0;
      const chosenTrack = (res.data.tracks || []).find(
        (t) => t.id === res.data.selectedTrackId
      );
      const trackHint = chosenTrack ? ` - ${chosenTrack.label}` : '';
      if (res.data.needsTranslation) {
        setStatus('translating');
        setStatusMessage(`Đang dịch ngữ cảnh & phân vai phụ đề Tiếng Việt${trackHint}...`);
        await ensureTranslatedAround(nowTime, true);
      } else {
        setStatus('ready');
        setStatusMessage(`Sẵn sàng (${rawCues.length} câu thoại${trackHint})`);
        ensureRolesAnalyzedAround(nowTime);
        preloadUpcomingAround(nowTime);
      }
    } catch {
      setStatus('error');
      setStatusMessage('Không thể tải phụ đề tự động lúc này. Hãy thử tải lên file .srt/.vtt từ máy.');
    }
  }, [
    ensureRolesAnalyzedAround,
    ensureTranslatedAround,
    episodeNumber,
    imdbId,
    isSeries,
    movieQuality,
    preloadUpcomingAround,
    seasonNumber,
    stopSpeaking,
    videoRef,
  ]);

  useEffect(() => {
    if (!enabled) return;
    if (selectedTrackId === 'manual') return;
    fetchAutoSubtitles();
  }, [enabled, imdbId, isSeries, seasonNumber, episodeNumber, selectedTrackId, fetchAutoSubtitles]);

  // Bộ điều phối phát thoại độ chính xác cao (80ms interval + sự kiện seeking/seeked)
  useEffect(() => {
    if (!enabled) return undefined;
    const video = videoRef?.current;
    if (!video) return undefined;

    if (!isDuckedRef.current && video.volume > 0) {
      baseVolumeRef.current = video.volume;
    }

    const evaluatePlaybackTick = () => {
      if (!enabledRef.current || video.paused || video.ended || video.seeking) return;
      const cues = cuesRef.current;
      if (!cues.length) return;

      const currentTime = video.currentTime;
      const offset = syncOffsetRef.current;

      if (needsTranslationRef.current) {
        ensureTranslatedAround(currentTime, false);
      } else {
        ensureRolesAnalyzedAround(currentTime);
      }

      preloadUpcomingAround(currentTime);

      const activeIdx = cues.findIndex((c) => {
        const triggerStart = c.start + offset - LEAD_TIME_SEC;
        const triggerEnd = Math.max(c.end + offset, c.start + offset + 0.65);
        return currentTime >= triggerStart && currentTime <= triggerEnd;
      });

      if (activeIdx !== -1) {
        const activeCue = cues[activeIdx];
        if (lastSpokenCueIndexRef.current !== activeCue.index) {
          const currentAudio = ttsAudioRef.current;
          if (
            isSpeakingRef.current &&
            currentAudio &&
            !currentAudio.paused &&
            Number.isFinite(currentAudio.duration) &&
            currentAudio.duration - currentAudio.currentTime > 0 &&
            currentAudio.duration - currentAudio.currentTime < 0.32
          ) {
            return;
          }

          const textToRead = needsTranslationRef.current ? activeCue.viText : activeCue.text;
          if (textToRead) {
            lastSpokenCueIndexRef.current = activeCue.index;
            const nextCue = cues[activeIdx + 1] || null;
            speakCue(activeCue, nextCue, textToRead);
          }
        }
      }
    };

    const handlePauseOrEnd = () => {
      stopSpeaking(false);
    };

    const handleSeeking = () => {
      stopSpeaking(true);
    };

    const handleSeeked = async () => {
      stopSpeaking(true);
      const targetTime = video.currentTime;
      if (needsTranslationRef.current) {
        await ensureTranslatedAround(targetTime, true);
      } else {
        ensureRolesAnalyzedAround(targetTime);
      }
      preloadUpcomingAround(targetTime);
      evaluatePlaybackTick();
    };

    const handleVolumeChange = () => {
      if (!isDuckedRef.current && !video.muted) {
        baseVolumeRef.current = video.volume;
      }
    };

    const tickTimer = setInterval(evaluatePlaybackTick, 80);
    video.addEventListener('play', evaluatePlaybackTick);
    video.addEventListener('pause', handlePauseOrEnd);
    video.addEventListener('ended', handlePauseOrEnd);
    video.addEventListener('seeking', handleSeeking);
    video.addEventListener('seeked', handleSeeked);
    video.addEventListener('volumechange', handleVolumeChange);

    return () => {
      clearInterval(tickTimer);
      video.removeEventListener('play', evaluatePlaybackTick);
      video.removeEventListener('pause', handlePauseOrEnd);
      video.removeEventListener('ended', handlePauseOrEnd);
      video.removeEventListener('seeking', handleSeeking);
      video.removeEventListener('seeked', handleSeeked);
      video.removeEventListener('volumechange', handleVolumeChange);
      stopSpeaking(false);
    };
  }, [
    enabled,
    videoRef,
    ensureRolesAnalyzedAround,
    ensureTranslatedAround,
    preloadUpcomingAround,
    speakCue,
    stopSpeaking,
  ]);

  useEffect(() => {
    return () => {
      stopSpeaking(true);
      clearBlobCache();
    };
  }, [stopSpeaking, clearBlobCache]);

  const broadcastSync = useCallback(
    (overrides = {}) => {
      if (!onSyncBroadcast) return;
      onSyncBroadcast({
        enabled: enabledRef.current,
        offset: syncOffsetRef.current,
        voiceMode: voiceModeRef.current,
        ...overrides,
      });
    },
    [onSyncBroadcast]
  );

  const toggleEnabled = useCallback(
    (forceValue) => {
      const next = typeof forceValue === 'boolean' ? forceValue : !enabledRef.current;
      setEnabled(next);
      if (!next) {
        stopSpeaking(true);
        setStatus('idle');
        setStatusMessage('Đã tắt AI Thuyết Minh');
      }
      broadcastSync({ enabled: next });
    },
    [broadcastSync, stopSpeaking]
  );

  const setVoiceMode = useCallback(
    (nextMode) => {
      if (!VALID_VOICE_MODES.includes(nextMode)) return;
      setVoiceModeState(nextMode);
      voiceModeRef.current = nextMode;
      try {
        localStorage.setItem(VOICE_MODE_STORAGE_KEY, nextMode);
      } catch {}
      lastSpokenCueIndexRef.current = -1;
      const nowTime = videoRef?.current?.currentTime || 0;
      if (nextMode === 'auto-duet') {
        ensureRolesAnalyzedAround(nowTime);
      }
      preloadUpcomingAround(nowTime);
      broadcastSync({ voiceMode: nextMode });
    },
    [broadcastSync, ensureRolesAnalyzedAround, preloadUpcomingAround, videoRef]
  );

  const selectTrack = useCallback(
    async (trackId) => {
      const target = tracks.find((t) => t.id === trackId);
      if (!target) return;
      setSelectedTrackId(trackId);
      setSyncOffset(0);
      syncOffsetRef.current = 0;
      setStatus('loading');
      setStatusMessage(`Đang nạp bản phụ đề: ${target.label}...`);
      stopSpeaking(true);
      clearBlobCache();

      try {
        const res = await apiClient.get('/api/dubbing/subtitles/load', {
          params: { url: target.url, lang: target.lang },
        });
        if (!res.data?.found || !res.data.cues?.length) {
          setStatus('no-subs');
          setStatusMessage('Bản phụ đề này trống hoặc lỗi định dạng.');
          return;
        }
        const mapped = res.data.cues.map((c) => ({
          ...c,
          viText: res.data.needsTranslation ? '' : c.text,
        }));
        const rawCues = res.data.needsTranslation ? mapped : assignInitialViRoles(mapped);

        cuesRef.current = rawCues;
        needsTranslationRef.current = Boolean(res.data.needsTranslation);
        setCuesCount(rawCues.length);

        const nowTime = videoRef?.current?.currentTime || 0;
        if (res.data.needsTranslation) {
          setStatus('translating');
          setStatusMessage('Đang dịch ngữ cảnh & phân vai phụ đề Tiếng Việt...');
          await ensureTranslatedAround(nowTime, true);
        } else {
          setStatus('ready');
          setStatusMessage(`Sẵn sàng (${rawCues.length} câu thoại - ${target.label})`);
          ensureRolesAnalyzedAround(nowTime);
          preloadUpcomingAround(nowTime);
        }
      } catch {
        setStatus('error');
        setStatusMessage('Không thể tải bản phụ đề đã chọn.');
      }
    },
    [
      clearBlobCache,
      ensureRolesAnalyzedAround,
      ensureTranslatedAround,
      preloadUpcomingAround,
      stopSpeaking,
      tracks,
      videoRef,
    ]
  );

  const uploadSubtitleFile = useCallback(
    async (file) => {
      if (!file) return;
      stopSpeaking(true);
      clearBlobCache();
      setStatus('loading');
      setStatusMessage(`Đang đọc file ${file.name}...`);

      try {
        const textContent = await file.text();
        const parsed = parseSubtitleText(textContent);
        if (!parsed.length) {
          setStatus('error');
          setStatusMessage('File phụ đề không hợp lệ hoặc không có mốc thời gian.');
          return;
        }

        const shouldTranslate = detectNeedsTranslation(parsed);
        const mapped = parsed.map((c) => ({
          ...c,
          viText: shouldTranslate ? '' : c.text,
        }));
        const preparedCues = shouldTranslate ? mapped : assignInitialViRoles(mapped);

        cuesRef.current = preparedCues;
        needsTranslationRef.current = shouldTranslate;
        setSelectedTrackId('manual');
        setCuesCount(preparedCues.length);
        if (!enabledRef.current) {
          setEnabled(true);
        }

        const nowTime = videoRef?.current?.currentTime || 0;
        if (shouldTranslate) {
          setStatus('translating');
          setStatusMessage(
            `Đã nạp ${file.name} (${preparedCues.length} câu) — Đang dịch ngữ cảnh sang Tiếng Việt...`
          );
          await ensureTranslatedAround(nowTime, true);
        } else {
          setStatus('ready');
          setStatusMessage(`Đang dùng file: ${file.name} (${preparedCues.length} câu thoại)`);
          ensureRolesAnalyzedAround(nowTime);
          preloadUpcomingAround(nowTime);
        }
      } catch {
        setStatus('error');
        setStatusMessage('Không thể đọc file phụ đề từ thiết bị.');
      }
    },
    [
      clearBlobCache,
      ensureRolesAnalyzedAround,
      ensureTranslatedAround,
      preloadUpcomingAround,
      stopSpeaking,
      videoRef,
    ]
  );

  const adjustSyncOffset = useCallback(
    (delta) => {
      setSyncOffset((prev) => {
        const next = Math.round((prev + delta) * 10) / 10;
        syncOffsetRef.current = next;
        lastSpokenCueIndexRef.current = -1;
        broadcastSync({ offset: next });
        return next;
      });
    },
    [broadcastSync]
  );

  const resetSyncOffset = useCallback(() => {
    setSyncOffset(0);
    syncOffsetRef.current = 0;
    lastSpokenCueIndexRef.current = -1;
    broadcastSync({ offset: 0 });
  }, [broadcastSync]);

  const getNearbyCuesForSync = useCallback(() => {
    const cues = cuesRef.current;
    if (!cues.length) return [];
    const currentVideoTime = videoRef?.current?.currentTime || 0;
    const centerTime = currentVideoTime - syncOffsetRef.current;

    const nearby = cues.filter(
      (c) => c.start >= centerTime - 55 && c.start <= centerTime + 55
    );

    const sliced = nearby.length > 0 ? nearby.slice(0, 18) : cues.slice(0, 15);
    return sliced.map((c) => ({
      index: c.index,
      start: c.start,
      end: c.end,
      role: c.role || 'F',
      displayText: needsTranslationRef.current ? c.viText || c.text : c.text,
    }));
  }, [videoRef]);

  const syncToCueAtCurrentTime = useCallback(
    (cue) => {
      if (!cue || typeof cue.start !== 'number') return;
      const currentVideoTime = videoRef?.current?.currentTime || 0;
      const computedOffset = Math.round((currentVideoTime - cue.start) * 10) / 10;
      stopSpeaking(true);
      setSyncOffset(computedOffset);
      syncOffsetRef.current = computedOffset;
      preloadUpcomingAround(currentVideoTime);
      broadcastSync({ offset: computedOffset });
    },
    [broadcastSync, preloadUpcomingAround, stopSpeaking, videoRef]
  );

  // Đồng bộ trạng thái từ thành viên khác trong Phòng Xem Chung (không phát ngược lại tránh vòng lặp)
  const applyRemoteSyncState = useCallback(
    (remoteState) => {
      if (!remoteState || typeof remoteState !== 'object') return;
      if (typeof remoteState.offset === 'number') {
        setSyncOffset(remoteState.offset);
        syncOffsetRef.current = remoteState.offset;
        lastSpokenCueIndexRef.current = -1;
      }
      if (VALID_VOICE_MODES.includes(remoteState.voiceMode)) {
        setVoiceModeState(remoteState.voiceMode);
        voiceModeRef.current = remoteState.voiceMode;
        lastSpokenCueIndexRef.current = -1;
      }
      if (typeof remoteState.enabled === 'boolean') {
        setEnabled(remoteState.enabled);
        if (!remoteState.enabled) {
          stopSpeaking(true);
          setStatus('idle');
          setStatusMessage('Đã tắt AI Thuyết Minh');
        }
      }
    },
    [stopSpeaking]
  );

  return {
    enabled,
    status,
    statusMessage,
    tracks,
    selectedTrackId,
    cuesCount,
    activeText,
    activeRole,
    voiceMode,
    preferNativeNeural,
    hasNativeNeuralVoices,
    capabilities,
    duckRatio,
    syncOffset,
    toggleEnabled,
    setVoiceMode,
    setPreferNativeNeural,
    selectTrack,
    uploadSubtitleFile,
    setDuckRatio,
    adjustSyncOffset,
    resetSyncOffset,
    getNearbyCuesForSync,
    syncToCueAtCurrentTime,
    applyRemoteSyncState,
  };
};
