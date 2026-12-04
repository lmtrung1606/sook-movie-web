import { useState, useEffect, useRef, useCallback } from 'react';
import apiClient from '../utils/apiClient';
import { parseSubtitleText } from '../utils/srtParser';

/**
 * Custom Hook điều phối "AI Thuyết Minh Tự Động (Beta)" (Tối ưu độ trễ thấp & chống rớt câu)
 * - Tự động tải phụ đề theo IMDb ID (OpenSubtitles v3 qua Backend)
 * - Dịch cuốn chiếu cụm lớn (65 câu/lượt) qua POST + ưu tiên tức thì khi Tua (seeked) + cooldown chống 429
 * - Chia sẻ chung Promise đang tải (In-flight Dedup Map) chống mất tiếng do race condition
 * - Bộ đếm nhịp 80ms + bù trễ đầu file MP3 (LEAD_TIME = 0.25s) + preload 6 câu trong 20s tới
 * - Audio Ducking tự động hạ âm lượng phim gốc khi có thoại & khôi phục mượt mà
 * Refs: REQ-DUB-007, REQ-DUB-008, REQ-DUB-009, REQ-DUB-010
 */

const VI_DIACRITIC_REGEX =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

// Bù khoảng lặng ~180ms đầu file MP3 TTS + ~50ms giải mã âm thanh để tiếng khớp ngay lúc mở miệng
const LEAD_TIME_SEC = 0.25;
const MAX_BLOB_CACHE = 90;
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

export const useAIVoiceover = ({
  videoRef,
  imdbId,
  movieQuality = 'FHD',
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
  const [duckRatio, setDuckRatio] = useState(0.25);
  const [syncOffset, setSyncOffset] = useState(0);

  const cuesRef = useRef([]);
  const needsTranslationRef = useRef(false);
  const translatingBatchRef = useRef(false);
  const translateCooldownUntilRef = useRef(0);
  const enabledRef = useRef(false);
  const duckRatioRef = useRef(0.25);
  const syncOffsetRef = useRef(0);

  const ttsAudioRef = useRef(null);
  const ttsBlobCacheRef = useRef(new Map());
  // Map<text, Promise<string | null>> dùng chung Promise cho cả Preload lẫn Speak thật (không bao giờ rớt câu)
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
    duckRatioRef.current = duckRatio;
    const video = videoRef?.current;
    if (video && isDuckedRef.current) {
      video.volume = Math.max(0.05, Math.min(1, baseVolumeRef.current * duckRatio));
    }
  }, [duckRatio, videoRef]);

  useEffect(() => {
    syncOffsetRef.current = syncOffset;
  }, [syncOffset]);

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
    for (const url of ttsBlobCacheRef.current.values()) {
      try {
        URL.revokeObjectURL(url);
      } catch {}
    }
    ttsBlobCacheRef.current.clear();
    ttsInFlightMapRef.current.clear();
  }, []);

  /**
   * Tải âm thanh TTS có chia sẻ chung Promise đang bay (deduplicated in-flight promise)
   */
  const fetchTtsBlobUrl = useCallback(async (rawText, { urgent = false } = {}) => {
    const text = truncateForTTS(rawText);
    if (!text) return null;

    if (ttsBlobCacheRef.current.has(text)) {
      return ttsBlobCacheRef.current.get(text);
    }

    if (ttsInFlightMapRef.current.has(text)) {
      return ttsInFlightMapRef.current.get(text);
    }

    // Nếu là tải trước nền (không khẩn cấp) thì giới hạn số luồng song song để nhường băng thông cho câu hiện tại
    if (!urgent && ttsInFlightMapRef.current.size >= MAX_CONCURRENT_PRELOADS) {
      return null;
    }

    const reqPromise = apiClient
      .get('/api/dubbing/tts', {
        params: { text },
        responseType: 'blob',
        timeout: 7500,
      })
      .then((res) => {
        const blobUrl = URL.createObjectURL(res.data);
        if (ttsBlobCacheRef.current.size >= MAX_BLOB_CACHE) {
          const oldestKey = ttsBlobCacheRef.current.keys().next().value;
          if (oldestKey) {
            const oldUrl = ttsBlobCacheRef.current.get(oldestKey);
            if (oldUrl) URL.revokeObjectURL(oldUrl);
            ttsBlobCacheRef.current.delete(oldestKey);
          }
        }
        ttsBlobCacheRef.current.set(text, blobUrl);
        return blobUrl;
      })
      .catch(() => null)
      .finally(() => {
        ttsInFlightMapRef.current.delete(text);
      });

    ttsInFlightMapRef.current.set(text, reqPromise);
    return reqPromise;
  }, []);

  /**
   * Preload trước tối đa 6 câu thoại sắp tới trong 20 giây tiếp theo
   */
  const preloadUpcomingAround = useCallback(
    (currentVideoTime = 0) => {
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
          // Câu đầu tiên ngay sát mốc hiện tại được đánh dấu urgent để nạp lập tức
          fetchTtsBlobUrl(txt, { urgent: idx === 0 });
        }
      });
    },
    [fetchTtsBlobUrl]
  );

  /**
   * Dịch cuốn chiếu sang Tiếng Việt.
   * Khi priority = true (vừa bật AI hoặc vừa Tua phim), cho phép chạy song song ngay tại mốc mới mà không bị khóa bởi đoạn cũ!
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
        const res = await apiClient.post('/api/dubbing/translate-cues', { texts });
        const translations = Array.isArray(res.data?.translations) ? res.data.translations : [];
        candidates.forEach((cue, i) => {
          cue.viText = translations[i] || cue.text;
          cue._translating = false;
        });

        translateCooldownUntilRef.current = 0;
        if (enabledRef.current) {
          setStatus('ready');
          setStatusMessage(`Sẵn sàng (${cuesRef.current.length} câu thoại - Đã dịch tự động VI)`);
          // Tải trước ngay lập tức các file âm thanh của cụm vừa dịch xong
          const latestTime = videoRef?.current?.currentTime ?? currentVideoTime;
          preloadUpcomingAround(latestTime);
        }
      } catch {
        // Cooldown 2.5s tránh spam liên hoàn khi mạng chập chờn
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
    (text, rate = 1.15, expectedGenId) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        if (speakGenIdRef.current === expectedGenId) {
          isSpeakingRef.current = false;
          restoreVideoVolume();
        }
        return;
      }

      try {
        const voices = window.speechSynthesis.getVoices?.() || [];
        const viVoice = voices.find((v) => v.lang?.toLowerCase().startsWith('vi'));
        // Nếu hệ điều hành không có giọng Tiếng Việt offline, không đọc giọng tiếng Anh lơ lớ hay câm lặng giữ ducking
        if (voices.length > 0 && !viVoice) {
          if (speakGenIdRef.current === expectedGenId) {
            isSpeakingRef.current = false;
            restoreVideoVolume();
          }
          return;
        }

        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(truncateForTTS(text));
        utter.lang = 'vi-VN';
        utter.rate = rate;
        if (viVoice) utter.voice = viVoice;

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
      } catch {
        if (speakGenIdRef.current === expectedGenId) {
          isSpeakingRef.current = false;
          restoreVideoVolume();
        }
      }
    },
    [applyAudioDucking, restoreVideoVolume]
  );

  const speakCue = useCallback(
    async (cue, nextCue, spokenText) => {
      const clean = truncateForTTS(spokenText);
      if (!clean || !enabledRef.current) return;

      const myGenId = ++speakGenIdRef.current;

      // Tính toán khung thời gian khả dụng để câu trước đọc gọn gàng không lấn sang câu kế tiếp
      const rawDuration = Math.max(1.1, cue.end - cue.start);
      const gapToNext = nextCue ? Math.max(1.0, nextCue.start - cue.start - 0.08) : rawDuration + 0.5;
      const availableSec = Math.min(rawDuration + 0.45, gapToNext);
      const estimatedReadSec = clean.length / 13.5;
      const playbackRate = Math.min(1.45, Math.max(1.12, estimatedReadSec / availableSec));

      setActiveText(clean);

      let blobUrl = ttsBlobCacheRef.current.get(clean) || null;
      if (!blobUrl) {
        blobUrl = await fetchTtsBlobUrl(clean, { urgent: true });
      }

      // Hủy nếu trong lúc chờ tải, người dùng đã tua sang chỗ khác, bấm Pause hoặc câu mới đã chiếm quyền
      const video = videoRef?.current;
      if (
        myGenId !== speakGenIdRef.current ||
        !enabledRef.current ||
        !video ||
        video.paused
      ) {
        return;
      }

      // Nếu mạng quá chậm khiến video đã trôi qua quá xa mốc kết thúc của câu này (> 1.2s) thì bỏ qua không đọc trễ
      if (video.currentTime > cue.end + syncOffsetRef.current + 1.2) {
        isSpeakingRef.current = false;
        setActiveText('');
        restoreVideoVolume();
        return;
      }

      if (blobUrl) {
        try {
          if (!ttsAudioRef.current) {
            ttsAudioRef.current = new Audio();
          }
          const audio = ttsAudioRef.current;
          audio.onended = null;
          audio.onerror = null;
          audio.pause();
          audio.src = blobUrl;
          audio.playbackRate = playbackRate;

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
              speakWithWebSpeechFallback(clean, playbackRate, myGenId);
            }
          };
          await audio.play();
          return;
        } catch {
          if (myGenId === speakGenIdRef.current) {
            speakWithWebSpeechFallback(clean, playbackRate, myGenId);
          }
          return;
        }
      }

      speakWithWebSpeechFallback(clean, playbackRate, myGenId);
    },
    [applyAudioDucking, fetchTtsBlobUrl, restoreVideoVolume, speakWithWebSpeechFallback, videoRef]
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

      const rawCues = res.data.cues.map((c) => ({
        ...c,
        viText: res.data.needsTranslation ? '' : c.text,
      }));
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
        setStatusMessage(`Đang dịch tự động phụ đề sang Tiếng Việt${trackHint}...`);
        await ensureTranslatedAround(nowTime, true);
      } else {
        setStatus('ready');
        setStatusMessage(`Sẵn sàng (${rawCues.length} câu thoại${trackHint})`);
        preloadUpcomingAround(nowTime);
      }
    } catch {
      setStatus('error');
      setStatusMessage('Không thể tải phụ đề tự động lúc này. Hãy thử tải lên file .srt/.vtt từ máy.');
    }
  }, [ensureTranslatedAround, episodeNumber, imdbId, isSeries, movieQuality, preloadUpcomingAround, seasonNumber, stopSpeaking, videoRef]);

  // Tự động nạp lại phụ đề khi người dùng chuyển tập phim lúc AI Thuyết Minh đang bật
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

      // Dịch cuốn chiếu giữ khoảng đệm trước mặt ~3-4 phút
      if (needsTranslationRef.current) {
        ensureTranslatedAround(currentTime, false);
      }

      // Preload trước 6 câu thoại kế tiếp trong 20 giây
      preloadUpcomingAround(currentTime);

      // Tìm câu thoại khớp thời điểm hiện tại (bù sớm LEAD_TIME_SEC để triệt tiêu khoảng lặng đầu MP3)
      const activeIdx = cues.findIndex((c) => {
        const triggerStart = c.start + offset - LEAD_TIME_SEC;
        const triggerEnd = Math.max(c.end + offset, c.start + offset + 0.65);
        return currentTime >= triggerStart && currentTime <= triggerEnd;
      });

      if (activeIdx !== -1) {
        const activeCue = cues[activeIdx];
        if (lastSpokenCueIndexRef.current !== activeCue.index) {
          // Nếu câu ngay trước đó còn dưới 0.3s cuối cùng đang đọc nốt thì nhường đọc trọn chữ rồi mới chuyển câu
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
  }, [enabled, videoRef, ensureTranslatedAround, preloadUpcomingAround, speakCue, stopSpeaking]);

  // Cleanup toàn bộ tài nguyên khi rời trang
  useEffect(() => {
    return () => {
      stopSpeaking(true);
      clearBlobCache();
    };
  }, [stopSpeaking, clearBlobCache]);

  const toggleEnabled = useCallback(
    (forceValue) => {
      const next = typeof forceValue === 'boolean' ? forceValue : !enabledRef.current;
      setEnabled(next);
      if (!next) {
        stopSpeaking(true);
        setStatus('idle');
        setStatusMessage('Đã tắt AI Thuyết Minh');
      }
      if (onSyncBroadcast) {
        onSyncBroadcast({ enabled: next, offset: syncOffsetRef.current });
      }
    },
    [onSyncBroadcast, stopSpeaking]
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
        const rawCues = res.data.cues.map((c) => ({
          ...c,
          viText: res.data.needsTranslation ? '' : c.text,
        }));
        cuesRef.current = rawCues;
        needsTranslationRef.current = Boolean(res.data.needsTranslation);
        setCuesCount(rawCues.length);

        const nowTime = videoRef?.current?.currentTime || 0;
        if (res.data.needsTranslation) {
          setStatus('translating');
          setStatusMessage('Đang dịch tự động phụ đề sang Tiếng Việt...');
          await ensureTranslatedAround(nowTime, true);
        } else {
          setStatus('ready');
          setStatusMessage(`Sẵn sàng (${rawCues.length} câu thoại - ${target.label})`);
          preloadUpcomingAround(nowTime);
        }
      } catch {
        setStatus('error');
        setStatusMessage('Không thể tải bản phụ đề đã chọn.');
      }
    },
    [clearBlobCache, ensureTranslatedAround, preloadUpcomingAround, stopSpeaking, tracks, videoRef]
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

        cuesRef.current = mapped;
        needsTranslationRef.current = shouldTranslate;
        setSelectedTrackId('manual');
        setCuesCount(mapped.length);
        if (!enabledRef.current) {
          setEnabled(true);
        }

        const nowTime = videoRef?.current?.currentTime || 0;
        if (shouldTranslate) {
          setStatus('translating');
          setStatusMessage(`Đã nạp ${file.name} (${mapped.length} câu) — Đang dịch tự động sang Tiếng Việt...`);
          await ensureTranslatedAround(nowTime, true);
        } else {
          setStatus('ready');
          setStatusMessage(`Đang dùng file: ${file.name} (${mapped.length} câu thoại)`);
          preloadUpcomingAround(nowTime);
        }
      } catch {
        setStatus('error');
        setStatusMessage('Không thể đọc file phụ đề từ thiết bị.');
      }
    },
    [clearBlobCache, ensureTranslatedAround, preloadUpcomingAround, stopSpeaking, videoRef]
  );

  const adjustSyncOffset = useCallback(
    (delta) => {
      setSyncOffset((prev) => {
        const next = Math.round((prev + delta) * 10) / 10;
        syncOffsetRef.current = next;
        lastSpokenCueIndexRef.current = -1;
        if (onSyncBroadcast) {
          onSyncBroadcast({ enabled: enabledRef.current, offset: next });
        }
        return next;
      });
    },
    [onSyncBroadcast]
  );

  const resetSyncOffset = useCallback(() => {
    setSyncOffset(0);
    syncOffsetRef.current = 0;
    lastSpokenCueIndexRef.current = -1;
    if (onSyncBroadcast) {
      onSyncBroadcast({ enabled: enabledRef.current, offset: 0 });
    }
  }, [onSyncBroadcast]);

  /**
   * Lấy danh sách ~14 câu thoại quanh thời điểm hiện tại (±60s) để người dùng bấm 1 chạm khớp ngay câu đang hiện trên hình
   */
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
      displayText: needsTranslationRef.current ? c.viText || c.text : c.text,
    }));
  }, [videoRef]);

  /**
   * Đồng bộ tức thì độ lệch Sync Offset sao cho câu được chọn khớp đúng giây video hiện tại
   */
  const syncToCueAtCurrentTime = useCallback(
    (cue) => {
      if (!cue || typeof cue.start !== 'number') return;
      const currentVideoTime = videoRef?.current?.currentTime || 0;
      const computedOffset = Math.round((currentVideoTime - cue.start) * 10) / 10;
      stopSpeaking(true);
      setSyncOffset(computedOffset);
      syncOffsetRef.current = computedOffset;
      preloadUpcomingAround(currentVideoTime);
      if (onSyncBroadcast) {
        onSyncBroadcast({ enabled: enabledRef.current, offset: computedOffset });
      }
    },
    [onSyncBroadcast, preloadUpcomingAround, stopSpeaking, videoRef]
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
    duckRatio,
    syncOffset,
    toggleEnabled,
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
