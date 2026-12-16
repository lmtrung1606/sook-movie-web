import { useState, useEffect, useRef, useCallback } from 'react';
import apiClient from '../utils/apiClient';
import { parseSubtitleText } from '../utils/srtParser';
import {
  isVideoFramePlayable,
  selectCueForPlayback,
  computeRemainingPlaybackRate,
  selectUpcomingPreloadCues,
  partitionTranslationCandidates,
} from '../utils/dubbingSchedulerCore';

/**
 * Custom Hook điều phối "AI Thuyết Minh Tự Động (Beta)" — Kiến trúc Smooth Seek & Zero-Drop Sync
 * - Tự động tải phụ đề theo IMDb ID (ưu tiên WEB-DL khớp bản FHD/HD)
 * - Khóa loa chờ khung hình HLS sẵn sàng (readyState >= 3 & không waiting), tận dụng lúc chờ hình để nạp sẵn MP3 vào RAM
 * - Hủy tức thì luồng tải cũ bằng AbortController + seekEpoch khi người dùng bấm Tua / kéo thanh thời gian
 * - Dịch nhanh 2 tầng khi Tua trên sub Anh (gói siêu nhỏ 4 câu phát ngay + gói 60 câu chạy ngầm)
 * - Tự gắn lại listener khi thẻ <video> khởi tạo trễ hoặc đổi nguồn phát trong Watch / Room
 * Refs: REQ-DUB-007..010, REQ-DUB-012..015
 */

const VI_DIACRITIC_REGEX =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

const MAX_BLOB_CACHE = 120;
const MAX_CONCURRENT_PRELOADS = 4;
const SEEK_DEBOUNCE_MS = 90;
const TICK_INTERVAL_MS = 60;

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
  const translatingBgRef = useRef(false);
  const translateCooldownUntilRef = useRef(0);
  const enabledRef = useRef(false);
  const duckRatioRef = useRef(0.25);
  const syncOffsetRef = useRef(0);
  const readyLabelRef = useRef('');

  const ttsAudioRef = useRef(null);
  const ttsBlobCacheRef = useRef(new Map());
  // Map<text, Promise<string | null>> chia sẻ chung Promise giữa Preload và Speak trong cùng phiên tua
  const ttsInFlightMapRef = useRef(new Map());
  // Map<text, AbortController> hủy tức thì các request cũ khi Tua sang khúc mới
  const ttsAbortMapRef = useRef(new Map());
  const priorityTranslateAbortRef = useRef(null);

  const seekEpochRef = useRef(0);
  const seekDebounceTimerRef = useRef(null);
  const justSeekedRef = useRef(false);
  const isVideoBufferingRef = useRef(false);
  const pausedByBufferRef = useRef(false);
  const activeCueEndEffRef = useRef(0);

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

  /**
   * Hủy sạch toàn bộ các HTTP request preload/dịch ưu tiên của mốc thời gian cũ (REQ-DUB-013)
   */
  const abortStaleNetworkWork = useCallback(() => {
    seekEpochRef.current += 1;
    if (seekDebounceTimerRef.current) {
      clearTimeout(seekDebounceTimerRef.current);
      seekDebounceTimerRef.current = null;
    }
    if (priorityTranslateAbortRef.current) {
      try {
        priorityTranslateAbortRef.current.abort();
      } catch {}
      priorityTranslateAbortRef.current = null;
    }
    for (const ctrl of ttsAbortMapRef.current.values()) {
      try {
        ctrl.abort();
      } catch {}
    }
    ttsAbortMapRef.current.clear();
    ttsInFlightMapRef.current.clear();
    return seekEpochRef.current;
  }, []);

  const stopSpeaking = useCallback(
    (resetLastCue = false) => {
      speakGenIdRef.current += 1;
      isSpeakingRef.current = false;
      pausedByBufferRef.current = false;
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
    abortStaleNetworkWork();
    for (const url of ttsBlobCacheRef.current.values()) {
      try {
        URL.revokeObjectURL(url);
      } catch {}
    }
    ttsBlobCacheRef.current.clear();
  }, [abortStaleNetworkWork]);

  /**
   * Tải âm thanh TTS có gắn AbortController theo seekEpoch & chia sẻ chung Promise đang bay
   */
  const fetchTtsBlobUrl = useCallback(
    async (rawText, { urgent = false, epoch = seekEpochRef.current } = {}) => {
      const text = truncateForTTS(rawText);
      if (!text) return null;

      if (ttsBlobCacheRef.current.has(text)) {
        // Làm tươi vị trí LRU
        const existingUrl = ttsBlobCacheRef.current.get(text);
        ttsBlobCacheRef.current.delete(text);
        ttsBlobCacheRef.current.set(text, existingUrl);
        return existingUrl;
      }

      if (epoch !== seekEpochRef.current) return null;

      if (ttsInFlightMapRef.current.has(text)) {
        return ttsInFlightMapRef.current.get(text);
      }

      if (!urgent && ttsInFlightMapRef.current.size >= MAX_CONCURRENT_PRELOADS) {
        return null;
      }

      const abortCtrl = new AbortController();
      ttsAbortMapRef.current.set(text, abortCtrl);

      const reqPromise = apiClient
        .get('/api/dubbing/tts', {
          params: { text },
          responseType: 'blob',
          timeout: 7500,
          signal: abortCtrl.signal,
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
          if (ttsAbortMapRef.current.get(text) === abortCtrl) {
            ttsAbortMapRef.current.delete(text);
          }
          if (ttsInFlightMapRef.current.get(text) === reqPromise) {
            ttsInFlightMapRef.current.delete(text);
          }
        });

      ttsInFlightMapRef.current.set(text, reqPromise);
      return reqPromise;
    },
    []
  );

  /**
   * Preload trước tối đa 10 câu thoại trong 32 giây tiếp theo (ưu tiên urgent cho các câu sát mốc tua)
   */
  const preloadUpcomingAround = useCallback(
    (currentVideoTime = 0, { urgentCount = 1, epoch = seekEpochRef.current } = {}) => {
      const cues = cuesRef.current;
      if (!cues.length || !enabledRef.current) return;
      if (epoch !== seekEpochRef.current) return;

      const upcoming = selectUpcomingPreloadCues(cues, currentVideoTime, {
        offset: syncOffsetRef.current,
        horizonSec: 32,
        maxCount: 10,
      });

      upcoming.forEach((u, idx) => {
        const txt = needsTranslationRef.current ? u.viText : u.text;
        if (txt) {
          fetchTtsBlobUrl(txt, { urgent: idx < urgentCount, epoch });
        }
      });
    },
    [fetchTtsBlobUrl]
  );

  /**
   * Dịch một mảng câu thoại cụ thể và gán vào cue.viText
   */
  const translateCandidateList = useCallback(async (candidates, signal) => {
    if (!candidates.length) return false;
    candidates.forEach((c) => {
      c._translating = true;
    });

    try {
      const texts = candidates.map((c) => c.text);
      const res = await apiClient.post(
        '/api/dubbing/translate-cues',
        { texts },
        signal ? { signal } : undefined
      );
      const translations = Array.isArray(res.data?.translations) ? res.data.translations : [];
      candidates.forEach((cue, i) => {
        cue.viText = translations[i] || cue.text;
        cue._translating = false;
      });
      translateCooldownUntilRef.current = 0;
      return true;
    } catch (err) {
      const isCanceled =
        err?.name === 'CanceledError' ||
        err?.code === 'ERR_CANCELED' ||
        signal?.aborted;
      if (!isCanceled) {
        translateCooldownUntilRef.current = Date.now() + 2500;
      }
      candidates.forEach((cue) => {
        cue._translating = false;
      });
      return false;
    }
  }, []);

  /**
   * Dịch cuốn chiếu 2 tầng (REQ-DUB-014):
   * - Khi priority = true (vừa bật AI hoặc vừa Tua): Dịch gói siêu nhỏ 4 câu ngay tại điểm tua (~200ms) -> nạp TTS ngay -> đẩy 60 câu tiếp theo chạy ngầm!
   * - Khi priority = false (đang chạy bình thường): Duy trì đệm trước 260 giây.
   */
  const ensureTranslatedAround = useCallback(
    async (currentVideoTime = 0, priority = false, epoch = seekEpochRef.current) => {
      if (!needsTranslationRef.current) return;
      const cues = cuesRef.current;
      if (!cues.length) return;

      const effectiveNow = currentVideoTime - syncOffsetRef.current;

      if (priority) {
        const { fastBatch, backgroundBatch } = partitionTranslationCandidates(cues, effectiveNow);
        if (fastBatch.length > 0) {
          if (priorityTranslateAbortRef.current) {
            try {
              priorityTranslateAbortRef.current.abort();
            } catch {}
          }
          const abortCtrl = new AbortController();
          priorityTranslateAbortRef.current = abortCtrl;

          const ok = await translateCandidateList(fastBatch, abortCtrl.signal);
          if (priorityTranslateAbortRef.current === abortCtrl) {
            priorityTranslateAbortRef.current = null;
          }
          if (!ok || epoch !== seekEpochRef.current) return;

          if (enabledRef.current) {
            setStatus('ready');
            setStatusMessage(
              readyLabelRef.current ||
                `Sẵn sàng (${cuesRef.current.length} câu thoại - Đã dịch tự động VI)`
            );
            const latestTime = videoRef?.current?.currentTime ?? currentVideoTime;
            preloadUpcomingAround(latestTime, { urgentCount: 2, epoch });
          }
        }

        // Gói mở rộng 60 câu chạy ngầm hoàn toàn (không await chặn luồng đọc câu đầu tiên!)
        if (backgroundBatch.length > 0 && !translatingBgRef.current) {
          translatingBgRef.current = true;
          translateCandidateList(backgroundBatch, undefined)
            .then((bgOk) => {
              if (bgOk && enabledRef.current && epoch === seekEpochRef.current) {
                setStatus('ready');
                setStatusMessage(
                  readyLabelRef.current ||
                    `Sẵn sàng (${cuesRef.current.length} câu thoại - Đã dịch tự động VI)`
                );
                const latestTime = videoRef?.current?.currentTime ?? currentVideoTime;
                preloadUpcomingAround(latestTime, { urgentCount: 1, epoch });
              }
            })
            .finally(() => {
              translatingBgRef.current = false;
            });
        }
        return;
      }

      // Chế độ dịch đệm bình thường khi đang phát
      if (translatingBgRef.current) return;
      if (Date.now() < translateCooldownUntilRef.current) return;

      const { fastBatch, backgroundBatch } = partitionTranslationCandidates(cues, effectiveNow);
      const combined = [...fastBatch, ...backgroundBatch].slice(0, 65);
      if (combined.length === 0) return;

      translatingBgRef.current = true;
      try {
        const ok = await translateCandidateList(combined, undefined);
        if (ok && enabledRef.current && epoch === seekEpochRef.current) {
          setStatus('ready');
          setStatusMessage(
            readyLabelRef.current ||
              `Sẵn sàng (${cuesRef.current.length} câu thoại - Đã dịch tự động VI)`
          );
          const latestTime = videoRef?.current?.currentTime ?? currentVideoTime;
          preloadUpcomingAround(latestTime, { urgentCount: 1, epoch });
        }
      } finally {
        translatingBgRef.current = false;
      }
    },
    [preloadUpcomingAround, translateCandidateList, videoRef]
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
    async (cue, nextCue, spokenText, epochAtTrigger) => {
      const clean = truncateForTTS(spokenText);
      if (!clean || !enabledRef.current) return;

      const myGenId = ++speakGenIdRef.current;
      const offset = syncOffsetRef.current;
      activeCueEndEffRef.current = cue.end + offset;

      setActiveText(clean);

      let blobUrl = ttsBlobCacheRef.current.get(clean) || null;
      if (!blobUrl) {
        blobUrl = await fetchTtsBlobUrl(clean, { urgent: true, epoch: epochAtTrigger });
      }

      const video = videoRef?.current;
      // Kiểm tra lại sau khi tải mạng: nếu người dùng đã bấm Tua sang chỗ khác, Pause, hoặc video đang xoay buffering thì KHÔNG phát đè!
      if (
        myGenId !== speakGenIdRef.current ||
        epochAtTrigger !== seekEpochRef.current ||
        !enabledRef.current ||
        !video
      ) {
        return;
      }

      // Nếu trong lúc tải MP3 mà video lỡ rơi vào trạng thái đang xoay nạp hình (readyState < 3), trả quyền lại cho bộ lập lịch để phát ngay khi có hình!
      if (
        !isVideoFramePlayable({
          paused: video.paused,
          ended: video.ended,
          seeking: video.seeking,
          isBuffering: isVideoBufferingRef.current,
          readyState: video.readyState,
        })
      ) {
        lastSpokenCueIndexRef.current = -1;
        isSpeakingRef.current = false;
        setActiveText('');
        restoreVideoVolume();
        return;
      }

      // Nếu mạng quá chậm khiến video đã trôi qua xa mốc kết thúc của câu này (> 1.1s) thì bỏ qua không đọc trễ
      if (video.currentTime > cue.end + offset + 1.1) {
        isSpeakingRef.current = false;
        setActiveText('');
        restoreVideoVolume();
        return;
      }

      // Tính tốc độ đọc ngay tại thời điểm THỰC SỰ bắt đầu phát âm thanh (tự bù nếu vừa tua vào giữa câu hoặc chờ mạng mất vài trăm ms)
      const playbackRate = computeRemainingPlaybackRate({
        cue,
        nextCue,
        cleanText: clean,
        currentTime: video.currentTime,
        offset,
      });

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
          pausedByBufferRef.current = false;
          applyAudioDucking();

          audio.onended = () => {
            if (myGenId === speakGenIdRef.current) {
              isSpeakingRef.current = false;
              pausedByBufferRef.current = false;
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
      const epoch = seekEpochRef.current;
      const nowTime = videoRef?.current?.currentTime || 0;
      setStatus('ready');
      if (readyLabelRef.current) setStatusMessage(readyLabelRef.current);
      if (needsTranslationRef.current) {
        await ensureTranslatedAround(nowTime, true, epoch);
      } else {
        preloadUpcomingAround(nowTime, { urgentCount: 2, epoch });
      }
      return;
    }

    const myEpoch = abortStaleNetworkWork();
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

      if (myEpoch !== seekEpochRef.current) return;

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

      const chosenTrack = (res.data.tracks || []).find(
        (t) => t.id === res.data.selectedTrackId
      );
      const trackHint = chosenTrack ? ` - ${chosenTrack.label}` : '';
      readyLabelRef.current = res.data.needsTranslation
        ? `Sẵn sàng (${rawCues.length} câu thoại - Đã dịch tự động VI${trackHint})`
        : `Sẵn sàng (${rawCues.length} câu thoại${trackHint})`;

      const liveNow = videoRef?.current?.currentTime || 0;
      if (res.data.needsTranslation) {
        setStatus('translating');
        setStatusMessage(`Đang dịch nhanh thoại tại vị trí hiện tại${trackHint}...`);
        await ensureTranslatedAround(liveNow, true, myEpoch);
      } else {
        setStatus('ready');
        setStatusMessage(readyLabelRef.current);
        preloadUpcomingAround(liveNow, { urgentCount: 2, epoch: myEpoch });
      }
    } catch {
      if (myEpoch === seekEpochRef.current) {
        setStatus('error');
        setStatusMessage('Không thể tải phụ đề tự động lúc này. Hãy thử tải lên file .srt/.vtt từ máy.');
      }
    }
  }, [
    abortStaleNetworkWork,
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

  // Bộ điều phối phát thoại tự gắn kết động thẻ <video> + khóa loa khi HLS đang buffering (REQ-DUB-012..015)
  useEffect(() => {
    if (!enabled) return undefined;

    let attachedVideo = null;

    const evaluatePlaybackTick = () => {
      const video = videoRef?.current;
      if (video !== attachedVideo) {
        rebindVideoElement(video);
      }
      if (!enabledRef.current || !video) return;

      const cues = cuesRef.current;
      if (!cues.length) return;

      const currentTime = video.currentTime;
      const offset = syncOffsetRef.current;
      const currentEpoch = seekEpochRef.current;

      // NGAY CẢ KHI video đang xoay buffering (readyState < 3), vẫn duy trì dịch đệm & preload ngầm để có hình là đọc liền!
      if (!video.seeking) {
        if (needsTranslationRef.current) {
          ensureTranslatedAround(currentTime, false, currentEpoch);
        }
        preloadUpcomingAround(currentTime, { urgentCount: 1, epoch: currentEpoch });
      }

      // CHỈ PHÁT TIẾNG khi khung hình video thực sự đang chạy (không đọc trước trong lúc video đứng xoay vòng!)
      if (
        !isVideoFramePlayable({
          paused: video.paused,
          ended: video.ended,
          seeking: video.seeking,
          isBuffering: isVideoBufferingRef.current,
          readyState: video.readyState,
        })
      ) {
        return;
      }

      const { cue: activeCue, nextCue, skippedTailCueIndex } = selectCueForPlayback(
        cues,
        currentTime,
        {
          offset,
          lastSpokenCueIndex: lastSpokenCueIndexRef.current,
          isSpeaking: isSpeakingRef.current,
          justSeeked: justSeekedRef.current,
        }
      );

      if (skippedTailCueIndex !== null) {
        lastSpokenCueIndexRef.current = skippedTailCueIndex;
        justSeekedRef.current = false;
      }

      if (activeCue) {
        // Nếu câu trước còn dưới 0.28s cuối cùng đang đọc dốt chữ cuối thì nhường đọc trọn vẹn rồi mới nối câu kế
        const currentAudio = ttsAudioRef.current;
        if (
          isSpeakingRef.current &&
          currentAudio &&
          !currentAudio.paused &&
          Number.isFinite(currentAudio.duration) &&
          currentAudio.duration - currentAudio.currentTime > 0 &&
          currentAudio.duration - currentAudio.currentTime < 0.28
        ) {
          return;
        }

        const textToRead = needsTranslationRef.current ? activeCue.viText : activeCue.text;
        if (textToRead) {
          justSeekedRef.current = false;
          lastSpokenCueIndexRef.current = activeCue.index;
          speakCue(activeCue, nextCue, textToRead, currentEpoch);
        }
      }
    };

    const handlePause = () => {
      const video = videoRef?.current;
      // Một số trình duyệt bắn pause tạm thời trong lúc seeking -> bỏ qua nếu đang seeking
      if (video?.seeking) return;
      isVideoBufferingRef.current = false;
      stopSpeaking(false);
    };

    const handleEnded = () => {
      isVideoBufferingRef.current = false;
      stopSpeaking(true);
    };

    // Khi video đứng hình xoay vòng do chưa tải kịp khúc mới (REQ-DUB-012)
    const handleWaiting = () => {
      isVideoBufferingRef.current = true;
      const audio = ttsAudioRef.current;
      if (isSpeakingRef.current && audio && !audio.paused) {
        try {
          audio.pause();
          pausedByBufferRef.current = true;
          restoreVideoVolume();
        } catch {}
      }
    };

    // Ngay khoảnh khắc HLS tải xong khúc mới và hình bắt đầu chạy!
    const handleFrameReady = () => {
      const video = videoRef?.current;
      isVideoBufferingRef.current = false;

      if (readyLabelRef.current && enabledRef.current && cuesRef.current.length > 0) {
        setStatus('ready');
        setStatusMessage(readyLabelRef.current);
      }

      const audio = ttsAudioRef.current;
      if (
        pausedByBufferRef.current &&
        audio &&
        audio.src &&
        video &&
        !video.paused &&
        video.currentTime <= activeCueEndEffRef.current + 0.9
      ) {
        pausedByBufferRef.current = false;
        isSpeakingRef.current = true;
        applyAudioDucking();
        audio.play().catch(() => {});
        return;
      }

      pausedByBufferRef.current = false;
      evaluatePlaybackTick();
    };

    // Ngay lúc người dùng chạm thanh tua (seeking): Hủy sạch request cũ ngay lập tức!
    const handleSeeking = () => {
      abortStaleNetworkWork();
      justSeekedRef.current = true;
      stopSpeaking(true);
    };

    // Khi thả chuột tại vị trí tua mới (kể cả khi khúc đó chưa load hình!)
    const handleSeeked = () => {
      const video = videoRef?.current;
      if (!video) return;

      justSeekedRef.current = true;
      stopSpeaking(true);

      // Nếu video chưa có sẵn dữ liệu khung hình tại điểm tua (readyState < 3), đánh dấu đang chờ hình
      if (typeof video.readyState === 'number' && video.readyState < 3) {
        isVideoBufferingRef.current = true;
        if (cuesRef.current.length > 0) {
          setStatusMessage('Đang nạp sẵn thoại trong lúc chờ video tải hình...');
        }
      } else {
        isVideoBufferingRef.current = false;
      }

      if (seekDebounceTimerRef.current) {
        clearTimeout(seekDebounceTimerRef.current);
      }

      const myEpoch = seekEpochRef.current;
      seekDebounceTimerRef.current = setTimeout(async () => {
        seekDebounceTimerRef.current = null;
        if (myEpoch !== seekEpochRef.current || !enabledRef.current) return;

        const latestVideo = videoRef?.current;
        if (!latestVideo) return;
        const targetTime = latestVideo.currentTime;

        if (needsTranslationRef.current) {
          await ensureTranslatedAround(targetTime, true, myEpoch);
        } else {
          preloadUpcomingAround(targetTime, { urgentCount: 2, epoch: myEpoch });
        }

        if (myEpoch === seekEpochRef.current) {
          if (
            !isVideoBufferingRef.current &&
            readyLabelRef.current &&
            cuesRef.current.length > 0
          ) {
            setStatus('ready');
            setStatusMessage(readyLabelRef.current);
          }
          evaluatePlaybackTick();
        }
      }, SEEK_DEBOUNCE_MS);
    };

    const handleVolumeChange = () => {
      const video = videoRef?.current;
      if (video && !isDuckedRef.current && !video.muted) {
        baseVolumeRef.current = video.volume;
      }
    };

    function detachVideoListeners(v) {
      if (!v) return;
      v.removeEventListener('play', handleFrameReady);
      v.removeEventListener('playing', handleFrameReady);
      v.removeEventListener('canplay', handleFrameReady);
      v.removeEventListener('waiting', handleWaiting);
      v.removeEventListener('pause', handlePause);
      v.removeEventListener('ended', handleEnded);
      v.removeEventListener('seeking', handleSeeking);
      v.removeEventListener('seeked', handleSeeked);
      v.removeEventListener('volumechange', handleVolumeChange);
    }

    function rebindVideoElement(nextVideo) {
      if (attachedVideo === nextVideo) return;
      detachVideoListeners(attachedVideo);
      attachedVideo = nextVideo;
      if (!nextVideo) return;

      if (!isDuckedRef.current && nextVideo.volume > 0) {
        baseVolumeRef.current = nextVideo.volume;
      }
      isVideoBufferingRef.current =
        typeof nextVideo.readyState === 'number' && nextVideo.readyState < 3 && !nextVideo.paused;

      nextVideo.addEventListener('play', handleFrameReady);
      nextVideo.addEventListener('playing', handleFrameReady);
      nextVideo.addEventListener('canplay', handleFrameReady);
      nextVideo.addEventListener('waiting', handleWaiting);
      nextVideo.addEventListener('pause', handlePause);
      nextVideo.addEventListener('ended', handleEnded);
      nextVideo.addEventListener('seeking', handleSeeking);
      nextVideo.addEventListener('seeked', handleSeeked);
      nextVideo.addEventListener('volumechange', handleVolumeChange);
    }

    rebindVideoElement(videoRef?.current || null);
    const tickTimer = setInterval(evaluatePlaybackTick, TICK_INTERVAL_MS);

    return () => {
      clearInterval(tickTimer);
      if (seekDebounceTimerRef.current) {
        clearTimeout(seekDebounceTimerRef.current);
        seekDebounceTimerRef.current = null;
      }
      detachVideoListeners(attachedVideo);
      stopSpeaking(false);
    };
  }, [
    abortStaleNetworkWork,
    applyAudioDucking,
    enabled,
    ensureTranslatedAround,
    preloadUpcomingAround,
    restoreVideoVolume,
    speakCue,
    stopSpeaking,
    videoRef,
  ]);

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
        abortStaleNetworkWork();
        stopSpeaking(true);
        setStatus('idle');
        setStatusMessage('Đã tắt AI Thuyết Minh');
      }
      if (onSyncBroadcast) {
        onSyncBroadcast({ enabled: next, offset: syncOffsetRef.current });
      }
    },
    [abortStaleNetworkWork, onSyncBroadcast, stopSpeaking]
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
      const myEpoch = seekEpochRef.current;

      try {
        const res = await apiClient.get('/api/dubbing/subtitles/load', {
          params: { url: target.url, lang: target.lang },
        });
        if (myEpoch !== seekEpochRef.current) return;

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

        readyLabelRef.current = res.data.needsTranslation
          ? `Sẵn sàng (${rawCues.length} câu thoại - Đã dịch tự động VI - ${target.label})`
          : `Sẵn sàng (${rawCues.length} câu thoại - ${target.label})`;

        const liveNow = videoRef?.current?.currentTime || 0;
        if (res.data.needsTranslation) {
          setStatus('translating');
          setStatusMessage('Đang dịch nhanh thoại tại vị trí hiện tại...');
          await ensureTranslatedAround(liveNow, true, myEpoch);
        } else {
          setStatus('ready');
          setStatusMessage(readyLabelRef.current);
          preloadUpcomingAround(liveNow, { urgentCount: 2, epoch: myEpoch });
        }
      } catch {
        if (myEpoch === seekEpochRef.current) {
          setStatus('error');
          setStatusMessage('Không thể tải bản phụ đề đã chọn.');
        }
      }
    },
    [clearBlobCache, ensureTranslatedAround, preloadUpcomingAround, stopSpeaking, tracks, videoRef]
  );

  const uploadSubtitleFile = useCallback(
    async (file) => {
      if (!file) return;
      stopSpeaking(true);
      clearBlobCache();
      const myEpoch = seekEpochRef.current;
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
        readyLabelRef.current = `Đang dùng file: ${file.name} (${mapped.length} câu thoại)`;

        if (!enabledRef.current) {
          setEnabled(true);
        }

        const liveNow = videoRef?.current?.currentTime || 0;
        if (shouldTranslate) {
          setStatus('translating');
          setStatusMessage(`Đã nạp ${file.name} (${mapped.length} câu) — Đang dịch nhanh đoạn hiện tại...`);
          await ensureTranslatedAround(liveNow, true, myEpoch);
        } else {
          setStatus('ready');
          setStatusMessage(readyLabelRef.current);
          preloadUpcomingAround(liveNow, { urgentCount: 2, epoch: myEpoch });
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
      const myEpoch = abortStaleNetworkWork();
      stopSpeaking(true);
      justSeekedRef.current = true;

      setSyncOffset((prev) => {
        const next = Math.round((prev + delta) * 10) / 10;
        syncOffsetRef.current = next;
        const nowTime = videoRef?.current?.currentTime || 0;
        if (needsTranslationRef.current) {
          ensureTranslatedAround(nowTime, true, myEpoch);
        } else {
          preloadUpcomingAround(nowTime, { urgentCount: 2, epoch: myEpoch });
        }
        if (onSyncBroadcast) {
          onSyncBroadcast({ enabled: enabledRef.current, offset: next });
        }
        return next;
      });
    },
    [abortStaleNetworkWork, ensureTranslatedAround, onSyncBroadcast, preloadUpcomingAround, stopSpeaking, videoRef]
  );

  const resetSyncOffset = useCallback(() => {
    const myEpoch = abortStaleNetworkWork();
    stopSpeaking(true);
    justSeekedRef.current = true;
    setSyncOffset(0);
    syncOffsetRef.current = 0;

    const nowTime = videoRef?.current?.currentTime || 0;
    if (needsTranslationRef.current) {
      ensureTranslatedAround(nowTime, true, myEpoch);
    } else {
      preloadUpcomingAround(nowTime, { urgentCount: 2, epoch: myEpoch });
    }
    if (onSyncBroadcast) {
      onSyncBroadcast({ enabled: enabledRef.current, offset: 0 });
    }
  }, [abortStaleNetworkWork, ensureTranslatedAround, onSyncBroadcast, preloadUpcomingAround, stopSpeaking, videoRef]);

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

  const syncToCueAtCurrentTime = useCallback(
    (cue) => {
      if (!cue || typeof cue.start !== 'number') return;
      const myEpoch = abortStaleNetworkWork();
      const currentVideoTime = videoRef?.current?.currentTime || 0;
      const computedOffset = Math.round((currentVideoTime - cue.start) * 10) / 10;
      stopSpeaking(true);
      justSeekedRef.current = false;
      setSyncOffset(computedOffset);
      syncOffsetRef.current = computedOffset;

      if (needsTranslationRef.current) {
        ensureTranslatedAround(currentVideoTime, true, myEpoch);
      } else {
        preloadUpcomingAround(currentVideoTime, { urgentCount: 2, epoch: myEpoch });
      }
      if (onSyncBroadcast) {
        onSyncBroadcast({ enabled: enabledRef.current, offset: computedOffset });
      }
    },
    [abortStaleNetworkWork, ensureTranslatedAround, onSyncBroadcast, preloadUpcomingAround, stopSpeaking, videoRef]
  );

  const applyRemoteSyncState = useCallback(
    (remoteState) => {
      if (!remoteState || typeof remoteState !== 'object') return;
      if (typeof remoteState.offset === 'number') {
        const myEpoch = abortStaleNetworkWork();
        stopSpeaking(true);
        setSyncOffset(remoteState.offset);
        syncOffsetRef.current = remoteState.offset;
        const nowTime = videoRef?.current?.currentTime || 0;
        preloadUpcomingAround(nowTime, { urgentCount: 2, epoch: myEpoch });
      }
      if (typeof remoteState.enabled === 'boolean') {
        setEnabled(remoteState.enabled);
        if (!remoteState.enabled) {
          abortStaleNetworkWork();
          stopSpeaking(true);
          setStatus('idle');
          setStatusMessage('Đã tắt AI Thuyết Minh');
        }
      }
    },
    [abortStaleNetworkWork, preloadUpcomingAround, stopSpeaking, videoRef]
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
