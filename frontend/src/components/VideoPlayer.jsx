import React, { useRef, useEffect, useState, useCallback } from 'react';
import ReactPlayer from 'react-player';
import socket from '../services/socket';
import Hls from 'hls.js';
import NetflixPlayerOverlay from './NetflixPlayerOverlay';
import { createAdFreeHlsConfig } from '../utils/hlsAdFilter';

// Gắn Hls vào window để react-player dùng luôn bản local, không tải từ CDN (tránh bị nhà mạng VN chặn jsdelivr)
window.Hls = Hls;

const computeLiveTargetTime = (syncInfo) => {
  if (!syncInfo) return 0;
  const base = Number(syncInfo.currentTime) || 0;
  if (syncInfo.isPlaying && syncInfo.syncedAt) {
    return Math.max(0, base + Math.max(0, (Date.now() - syncInfo.syncedAt) / 1000));
  }
  return Math.max(0, base);
};

const readMediaTime = (el) => {
  if (!el) return undefined;
  if (typeof el.getCurrentTime === 'function') {
    const val = el.getCurrentTime();
    return Number.isFinite(val) ? val : 0;
  }
  if (typeof el.currentTime === 'number' && Number.isFinite(el.currentTime)) {
    return el.currentTime;
  }
  return undefined;
};

const readMediaDuration = (el) => {
  if (!el) return 0;
  if (typeof el.getDuration === 'function') {
    const val = el.getDuration();
    return Number.isFinite(val) ? val : 0;
  }
  if (typeof el.duration === 'number' && Number.isFinite(el.duration)) {
    return el.duration;
  }
  return 0;
};

const seekMediaElement = (el, targetTime) => {
  if (!el || !Number.isFinite(targetTime) || targetTime < 0) return false;
  if (typeof el.seekTo === 'function') {
    el.seekTo(targetTime, 'seconds');
    return true;
  }
  if ('currentTime' in el) {
    el.currentTime = targetTime;
    return true;
  }
  return false;
};

const VideoPlayer = ({
  url,
  pendingSeekTimeRef,
  externalVideoRef,
  remotePlaybackSync,
  title = '',
  subtitle = '',
  poster = '',
  hasNextEpisode = false,
  onNextEpisode,
}) => {
  const containerRef = useRef(null);
  const playerRef = useRef(null);
  const videoRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [bufferingMsg, setBufferingMsg] = useState('');
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [isPseudoFs, setIsPseudoFs] = useState(false);

  // Tách riêng cờ chặn cho từng loại sự kiện để tránh rò cờ giữa seek -> play/pause (REQ-ROOM-015)
  const ignoreNextPlayRef = useRef(false);
  const ignoreNextPauseRef = useRef(false);
  const ignoreNextSeekRef = useRef(false);
  const isMediaReadyRef = useRef(false);
  const playingRef = useRef(false);
  const autoplayBlockedRef = useRef(false);
  const remoteSyncRef = useRef(null);
  const keySeekDebounceRef = useRef(null);

  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  useEffect(() => {
    autoplayBlockedRef.current = autoplayBlocked;
  }, [autoplayBlocked]);

  const setVideoElementRef = useCallback(
    (node) => {
      videoRef.current = node;
      if (externalVideoRef && typeof externalVideoRef === 'object') {
        externalVideoRef.current = node;
      }
    },
    [externalVideoRef]
  );

  const cleanUrl = url ? url.trim() : '';
  const hasUrl = cleanUrl.length > 0;
  const isHls = hasUrl && cleanUrl.includes('.m3u8');

  const getActiveRef = useCallback(() => {
    return isHls ? videoRef.current : playerRef.current;
  }, [isHls]);

  const safeProgrammaticSeek = useCallback(
    (targetTime) => {
      const el = getActiveRef();
      if (!el || !Number.isFinite(targetTime) || targetTime < 0) return;
      const cur = readMediaTime(el) || 0;
      if (Math.abs(cur - targetTime) < 0.25) return;
      ignoreNextSeekRef.current = true;
      seekMediaElement(el, targetTime);
    },
    [getActiveRef]
  );

  const safeProgrammaticPlay = useCallback(() => {
    if (!isHls) {
      ignoreNextPlayRef.current = true;
      setPlaying(true);
      setAutoplayBlocked(false);
      return;
    }
    const el = videoRef.current;
    if (!el) return;
    if (!el.paused) {
      setPlaying(true);
      setAutoplayBlocked(false);
      return;
    }
    ignoreNextPlayRef.current = true;
    el.play()
      .then(() => {
        setPlaying(true);
        setAutoplayBlocked(false);
      })
      .catch((err) => {
        ignoreNextPlayRef.current = false;
        if (err?.name === 'NotAllowedError') {
          setPlaying(false);
          setAutoplayBlocked(true);
        } else {
          console.error('Play error:', err);
        }
      });
  }, [isHls]);

  const safeProgrammaticPause = useCallback(() => {
    setPlaying(false);
    setAutoplayBlocked(false);
    if (!isHls) {
      ignoreNextPauseRef.current = true;
      return;
    }
    const el = videoRef.current;
    if (!el || el.paused) return;
    ignoreNextPauseRef.current = true;
    el.pause();
  }, [isHls]);

  // Áp dụng đồng bộ trạng thái ban đầu / từ Host cho Late-Joiner hoặc F5 (REQ-ROOM-015)
  const applyRemoteSyncState = useCallback(
    (syncInfo) => {
      if (!syncInfo) return;
      const targetTime = computeLiveTargetTime(syncInfo);
      const shouldPlay = Boolean(syncInfo.isPlaying);

      if (!hasUrl || !isMediaReadyRef.current || !getActiveRef()) {
        if (pendingSeekTimeRef) {
          pendingSeekTimeRef.current = targetTime;
        }
        playingRef.current = shouldPlay;
        setPlaying(shouldPlay);
        return;
      }

      if (pendingSeekTimeRef) {
        pendingSeekTimeRef.current = 0;
      }
      const curTime = readMediaTime(getActiveRef()) || 0;
      if (targetTime > 0 || curTime > 1) {
        safeProgrammaticSeek(targetTime);
      }
      if (shouldPlay) {
        safeProgrammaticPlay();
      } else {
        safeProgrammaticPause();
      }
    },
    [getActiveRef, hasUrl, pendingSeekTimeRef, safeProgrammaticPause, safeProgrammaticPlay, safeProgrammaticSeek]
  );

  useEffect(() => {
    if (!remotePlaybackSync) return;
    remoteSyncRef.current = remotePlaybackSync;
    applyRemoteSyncState(remotePlaybackSync);
  }, [remotePlaybackSync, applyRemoteSyncState]);

  // Socket logic
  useEffect(() => {
    const onPlay = (time) => {
      const targetTime = Number(time) || 0;
      remoteSyncRef.current = {
        currentTime: targetTime,
        isPlaying: true,
        syncedAt: Date.now(),
      };

      const myTime = readMediaTime(getActiveRef());
      if (myTime !== undefined && Math.abs(myTime - targetTime) > 1) {
        safeProgrammaticSeek(targetTime);
      }
      safeProgrammaticPlay();
    };

    const onPause = () => {
      const currentPos = readMediaTime(getActiveRef()) || 0;
      remoteSyncRef.current = {
        currentTime: currentPos,
        isPlaying: false,
        syncedAt: Date.now(),
      };
      safeProgrammaticPause();
    };

    const onSeek = (time) => {
      const targetTime = Number(time) || 0;
      if (remoteSyncRef.current) {
        remoteSyncRef.current = {
          ...remoteSyncRef.current,
          currentTime: targetTime,
          syncedAt: Date.now(),
        };
      }
      safeProgrammaticSeek(targetTime);
    };

    const onBuffering = (userId) => {
      if (userId !== socket.id) {
        setBufferingMsg('Bạn kia đang load video, chờ chút nhé...');
        safeProgrammaticPause();
      }
    };

    const onBufferingEnd = (userId) => {
      if (userId !== socket.id) {
        setBufferingMsg('');
        safeProgrammaticPlay();
      }
    };

    socket.on('play', onPlay);
    socket.on('pause', onPause);
    socket.on('seek', onSeek);
    socket.on('partner-buffering', onBuffering);
    socket.on('partner-buffering-complete', onBufferingEnd);

    return () => {
      socket.off('play', onPlay);
      socket.off('pause', onPause);
      socket.off('seek', onSeek);
      socket.off('partner-buffering', onBuffering);
      socket.off('partner-buffering-complete', onBufferingEnd);
    };
  }, [getActiveRef, safeProgrammaticPause, safeProgrammaticPlay, safeProgrammaticSeek]);

  // Init HLS
  useEffect(() => {
    let hls;
    isMediaReadyRef.current = false;

    const applyPendingSeek = () => {
      isMediaReadyRef.current = true;
      const syncInfo = remoteSyncRef.current;
      let targetTime = pendingSeekTimeRef?.current || 0;
      if (syncInfo && syncInfo.isPlaying && syncInfo.syncedAt) {
        targetTime = Math.max(targetTime, computeLiveTargetTime(syncInfo));
      }
      if (targetTime > 0 && videoRef.current) {
        if (pendingSeekTimeRef) {
          pendingSeekTimeRef.current = 0;
        }
        safeProgrammaticSeek(targetTime);
      }
      if ((playingRef.current || syncInfo?.isPlaying) && videoRef.current) {
        safeProgrammaticPlay();
      }
    };

    if (isHls && cleanUrl && videoRef.current) {
      if (Hls.isSupported()) {
        hls = new Hls(createAdFreeHlsConfig(Hls));
        hls.loadSource(cleanUrl);
        hls.attachMedia(videoRef.current);
        hls.on(Hls.Events.MANIFEST_PARSED, applyPendingSeek);
        hls.on(Hls.Events.ERROR, (event, data) => {
          if (data.fatal) {
            console.error('Lỗi HLS:', data);
            setBufferingMsg('Lỗi mạng: Không thể tải phim từ máy chủ (Có thể do nhà mạng chặn).');
          }
        });
      } else if (videoRef.current.canPlayType('application/vnd.apple.mpegurl')) {
        videoRef.current.src = cleanUrl;
        videoRef.current.addEventListener('loadedmetadata', applyPendingSeek, { once: true });
      }
    }
    return () => {
      isMediaReadyRef.current = false;
      if (hls) hls.destroy();
    };
  }, [cleanUrl, isHls, pendingSeekTimeRef, safeProgrammaticPlay, safeProgrammaticSeek]);

  // Keyboard seek shortcuts fallback cho nguồn không phải HLS (với HLS đã do NetflixPlayerOverlay xử lý cộng dồn)
  useEffect(() => {
    if (isHls) return undefined;
    const handleKeyDown = (e) => {
      const active = document.activeElement;
      if (
        active &&
        (active.tagName === 'INPUT' ||
          active.tagName === 'TEXTAREA' ||
          active.tagName === 'SELECT' ||
          active.isContentEditable)
      ) {
        return;
      }

      const isRewind = e.key === '<' || e.key === ',' || e.code === 'ArrowLeft';
      const isForward = e.key === '>' || e.key === '.' || e.code === 'ArrowRight';

      if (isRewind || isForward) {
        e.preventDefault();

        const currentTime = readMediaTime(getActiveRef());
        if (currentTime === undefined || currentTime === null || isNaN(currentTime)) return;

        let newTime = currentTime;
        if (isRewind) {
          newTime = Math.max(0, currentTime - 10);
        } else if (isForward) {
          const duration = readMediaDuration(getActiveRef());
          newTime = duration && !isNaN(duration) ? Math.min(duration, currentTime + 10) : currentTime + 10;
        }

        safeProgrammaticSeek(newTime);

        // Debounce 250ms khi giữ phím mũi tên để không spam hàng chục sự kiện seek/giây (REQ-OPT-002)
        if (keySeekDebounceRef.current) {
          clearTimeout(keySeekDebounceRef.current);
        }
        keySeekDebounceRef.current = setTimeout(() => {
          socket.emit('seek', newTime);
          keySeekDebounceRef.current = null;
        }, 250);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (keySeekDebounceRef.current) {
        clearTimeout(keySeekDebounceRef.current);
      }
    };
  }, [getActiveRef, isHls, safeProgrammaticSeek]);

  const handleManualCatchUpPlay = () => {
    const catchUpTime = computeLiveTargetTime(remoteSyncRef.current);
    autoplayBlockedRef.current = false;
    setAutoplayBlocked(false);
    if (catchUpTime > 0) {
      safeProgrammaticSeek(catchUpTime);
    }
    safeProgrammaticPlay();
  };

  const handlePlay = () => {
    if (ignoreNextPlayRef.current) {
      ignoreNextPlayRef.current = false;
      return;
    }
    // Nếu vừa bị chặn Autoplay khi mới vào phòng đang phát -> bắt kịp thời gian thực tại chỗ, không emit play(0) kéo lùi phòng (REQ-ROOM-015)
    if (autoplayBlockedRef.current && remoteSyncRef.current?.isPlaying) {
      autoplayBlockedRef.current = false;
      setAutoplayBlocked(false);
      setPlaying(true);
      const catchUpTime = computeLiveTargetTime(remoteSyncRef.current);
      const curTime = readMediaTime(getActiveRef()) || 0;
      if (catchUpTime > 0 && Math.abs(curTime - catchUpTime) > 1.5) {
        safeProgrammaticSeek(catchUpTime);
      }
      return;
    }

    setPlaying(true);
    const rawTime = readMediaTime(getActiveRef());
    const effectiveTime =
      (!rawTime || rawTime < 0.5) && pendingSeekTimeRef?.current > 0
        ? pendingSeekTimeRef.current
        : rawTime || 0;
    remoteSyncRef.current = {
      currentTime: effectiveTime,
      isPlaying: true,
      syncedAt: Date.now(),
    };
    socket.emit('play', effectiveTime);
  };

  const handlePause = () => {
    if (ignoreNextPauseRef.current) {
      ignoreNextPauseRef.current = false;
      return;
    }
    setPlaying(false);
    const currentPos = readMediaTime(getActiveRef()) || 0;
    remoteSyncRef.current = {
      currentTime: currentPos,
      isPlaying: false,
      syncedAt: Date.now(),
    };
    socket.emit('pause', currentPos);
  };

  const handleSeek = (e) => {
    if (ignoreNextSeekRef.current) {
      ignoreNextSeekRef.current = false;
      return;
    }
    const time =
      typeof e === 'number'
        ? e
        : typeof e?.target?.currentTime === 'number'
          ? e.target.currentTime
          : readMediaTime(getActiveRef());
    if (!Number.isFinite(time) || time < 0) return;
    if (remoteSyncRef.current) {
      remoteSyncRef.current = {
        ...remoteSyncRef.current,
        currentTime: time,
        syncedAt: Date.now(),
      };
    }
    socket.emit('seek', time);
  };

  const bufferDebounceRef = useRef(null);

  const handleBuffer = useCallback(() => {
    if (bufferDebounceRef.current) return;
    bufferDebounceRef.current = setTimeout(() => {
      socket.emit('buffering');
      bufferDebounceRef.current = null;
    }, 500);
  }, []);

  const handleBufferEnd = useCallback(() => {
    if (bufferDebounceRef.current) {
      clearTimeout(bufferDebounceRef.current);
      bufferDebounceRef.current = null;
    }
    socket.emit('buffering-complete');
  }, []);

  return (
    <div
      ref={containerRef}
      className={
        isPseudoFs
          ? 'fixed inset-0 z-[9999] w-screen h-[100dvh] bg-black overflow-hidden'
          : 'relative w-full aspect-video bg-black rounded-xl overflow-hidden shadow-2xl border border-gray-800'
      }
    >
      {bufferingMsg && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-black/80 text-white px-6 py-3 rounded-full flex items-center gap-3 z-50 pointer-events-none">
          <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></span>
          {bufferingMsg}
        </div>
      )}

      {autoplayBlocked && (
        <button
          type="button"
          onClick={handleManualCatchUpPlay}
          className="absolute inset-0 z-40 bg-black/60 backdrop-blur-[2px] flex flex-col items-center justify-center gap-3 text-white cursor-pointer transition hover:bg-black/50"
        >
          <span className="bg-[#E50914] hover:bg-red-700 text-white font-bold px-6 py-3 rounded-full shadow-2xl flex items-center gap-2 text-sm md:text-base">
            🔊 Nhấn để phát đồng bộ cùng phòng
          </span>
        </button>
      )}

      {!hasUrl ? (
        <div className="w-full h-full flex items-center justify-center text-gray-500 text-sm">
          <span className="animate-spin h-5 w-5 border-2 border-[#E50914] border-t-transparent rounded-full mr-3"></span>
          Đang chuẩn bị luồng phát...
        </div>
      ) : isHls ? (
        <>
          <video
            ref={setVideoElementRef}
            playsInline
            webkit-playsinline="true"
            className="w-full h-full object-contain"
            onPlay={handlePlay}
            onPause={handlePause}
            onSeeked={handleSeek}
            onWaiting={handleBuffer}
            onPlaying={handleBufferEnd}
          />
          <NetflixPlayerOverlay
            videoRef={videoRef}
            containerRef={containerRef}
            title={title}
            subtitle={subtitle}
            poster={poster}
            allowSpeedControl={false}
            hasNextEpisode={hasNextEpisode}
            onNextEpisode={onNextEpisode}
            disabled={autoplayBlocked || !hasUrl}
            onPseudoFullscreenChange={setIsPseudoFs}
          />
        </>
      ) : (
        <ReactPlayer
          ref={playerRef}
          src={cleanUrl}
          playing={playing}
          controls={true}
          width="100%"
          height="100%"
          onReady={() => {
            isMediaReadyRef.current = true;
            if (pendingSeekTimeRef?.current > 0 && playerRef.current) {
              const targetTime = pendingSeekTimeRef.current;
              pendingSeekTimeRef.current = 0;
              safeProgrammaticSeek(targetTime);
            }
          }}
          onPlay={handlePlay}
          onPause={handlePause}
          onSeeked={handleSeek}
          onWaiting={handleBuffer}
          onPlaying={handleBufferEnd}
          onError={(err) => {
            console.error('Lỗi ReactPlayer:', err);
            setBufferingMsg('Lỗi phát YouTube/MP4. Vui lòng thử link khác.');
          }}
        />
      )}
    </div>
  );
};

export default VideoPlayer;
