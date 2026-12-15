import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  classifyTapZone,
  createCumulativeSeekController,
  formatMediaTime,
  computeBufferedPercent,
} from '../utils/netflixPlayerCore';

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2];
const CONTROLS_IDLE_HIDE_MS = 3000;
const LONG_PRESS_HOLD_MS = 420;
const POINTER_MOVE_SLOP_PX = 14;

/**
 * Giao diện Điều khiển & Cử chỉ Cảm ứng chuẩn Netflix cho cả Trang Xem lẻ & Phòng Xem Chung
 * Refs: REQ-PLAYER-001..007
 */
const NetflixPlayerOverlay = ({
  videoRef,
  containerRef,
  title = '',
  subtitle = '',
  allowSpeedControl = true,
  hasNextEpisode = false,
  onNextEpisode,
  onSeekCommit,
  disabled = false,
  onPseudoFullscreenChange,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedPct, setBufferedPct] = useState(0);
  const [isVideoWaiting, setIsVideoWaiting] = useState(false);

  // Tách riêng userVolume để không bị nhảy thanh trượt khi AI Thuyết Minh hạ âm nền (ducking — REQ-PLAYER-005)
  const [userVolume, setUserVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);

  const [controlsVisible, setControlsVisible] = useState(true);
  const [isLocked, setIsLocked] = useState(false);
  const [showUnlockPill, setShowUnlockPill] = useState(false);
  const [isHold2x, setIsHold2x] = useState(false);
  const [streakBadge, setStreakBadge] = useState(null); // { side, totalDeltaSec, targetTime, pulseSeq }

  const [isDraggingScrub, setIsDraggingScrub] = useState(false);
  const [scrubPreviewTime, setScrubPreviewTime] = useState(0);
  const [hoverTimeInfo, setHoverTimeInfo] = useState(null); // { time, percent }

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPseudoFullscreen, setIsPseudoFullscreen] = useState(false);

  const scrubBarRef = useRef(null);
  const seekControllerRef = useRef(null);
  const controlsHideTimerRef = useRef(null);
  const unlockPillTimerRef = useRef(null);
  const pointerSessionRef = useRef(null);
  const desktopClickTimerRef = useRef(null);

  const isPlayingRef = useRef(false);
  const isLockedRef = useRef(false);
  const playbackSpeedRef = useRef(1);
  const isDraggingScrubRef = useRef(false);
  const onSeekCommitRef = useRef(onSeekCommit);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    isLockedRef.current = isLocked;
  }, [isLocked]);

  useEffect(() => {
    playbackSpeedRef.current = playbackSpeed;
  }, [playbackSpeed]);

  useEffect(() => {
    isDraggingScrubRef.current = isDraggingScrub;
  }, [isDraggingScrub]);

  useEffect(() => {
    onSeekCommitRef.current = onSeekCommit;
  }, [onSeekCommit]);

  const scheduleControlsAutoHide = useCallback(() => {
    if (controlsHideTimerRef.current) {
      clearTimeout(controlsHideTimerRef.current);
      controlsHideTimerRef.current = null;
    }
    if (!isPlayingRef.current || isDraggingScrubRef.current) return;
    controlsHideTimerRef.current = setTimeout(() => {
      if (isPlayingRef.current && !isDraggingScrubRef.current) {
        setControlsVisible(false);
        setShowSpeedMenu(false);
      }
    }, CONTROLS_IDLE_HIDE_MS);
  }, []);

  const revealControls = useCallback(() => {
    setControlsVisible(true);
    scheduleControlsAutoHide();
  }, [scheduleControlsAutoHide]);

  const executeSeekTo = useCallback(
    (targetTime) => {
      const el = videoRef?.current;
      if (!el || !Number.isFinite(targetTime) || targetTime < 0) return;
      setCurrentTime(targetTime);
      if (typeof onSeekCommitRef.current === 'function') {
        onSeekCommitRef.current(targetTime);
      } else {
        el.currentTime = targetTime;
      }
    },
    [videoRef]
  );

  // Khởi tạo Cumulative Seek State Machine (REQ-PLAYER-001)
  useEffect(() => {
    const controller = createCumulativeSeekController({
      stepSec: 10,
      doubleTapWindowMs: 300,
      streakWindowMs: 750,
      commitDelayMs: 350,
      getCurrentTime: () => videoRef?.current?.currentTime || 0,
      getDuration: () => videoRef?.current?.duration || 0,
      onSingleTap: () => {
        // Trên Mobile Touch: chạm đơn 1 lần chỉ ẩn/hiện giao diện, KHÔNG dừng phim nhầm (REQ-PLAYER-002)
        setControlsVisible((prev) => {
          const next = !prev;
          if (next) {
            scheduleControlsAutoHide();
          } else {
            setShowSpeedMenu(false);
          }
          return next;
        });
      },
      onStreakUpdate: (snapshot) => {
        setStreakBadge(snapshot);
      },
      onCommitSeek: ({ targetTime }) => {
        executeSeekTo(targetTime);
      },
      onStreakEnd: () => {
        setStreakBadge(null);
      },
    });

    seekControllerRef.current = controller;
    return () => {
      controller.cancelAll();
      seekControllerRef.current = null;
    };
  }, [executeSeekTo, scheduleControlsAutoHide, videoRef]);

  // Đồng bộ sự kiện từ thẻ <video>
  useEffect(() => {
    const el = videoRef?.current;
    if (!el) return undefined;

    const syncInitial = () => {
      setIsPlaying(!el.paused);
      if (Number.isFinite(el.currentTime)) setCurrentTime(el.currentTime);
      if (Number.isFinite(el.duration) && el.duration > 0) setDuration(el.duration);
      setIsMuted(Boolean(el.muted));
    };

    const onPlayEvent = () => {
      setIsPlaying(true);
      setIsVideoWaiting(false);
      scheduleControlsAutoHide();
    };
    const onPauseEvent = () => {
      setIsPlaying(false);
      setControlsVisible(true);
    };
    const onTimeUpdate = () => {
      if (!isDraggingScrubRef.current && Number.isFinite(el.currentTime)) {
        setCurrentTime(el.currentTime);
      }
      if (Number.isFinite(el.duration) && el.duration > 0) {
        setDuration(el.duration);
        setBufferedPct(computeBufferedPercent(el.buffered, el.currentTime, el.duration));
      }
    };
    const onLoadedMetadata = () => {
      if (Number.isFinite(el.duration) && el.duration > 0) {
        setDuration(el.duration);
      }
      if (Number.isFinite(el.currentTime)) {
        setCurrentTime(el.currentTime);
      }
    };
    const onProgress = () => {
      if (Number.isFinite(el.duration) && el.duration > 0) {
        setBufferedPct(computeBufferedPercent(el.buffered, el.currentTime, el.duration));
      }
    };
    const onWaiting = () => setIsVideoWaiting(true);
    const onPlaying = () => setIsVideoWaiting(false);
    const onCanPlay = () => setIsVideoWaiting(false);
    const onVolumeChange = () => {
      setIsMuted(Boolean(el.muted));
    };

    syncInitial();
    el.addEventListener('play', onPlayEvent);
    el.addEventListener('pause', onPauseEvent);
    el.addEventListener('timeupdate', onTimeUpdate);
    el.addEventListener('loadedmetadata', onLoadedMetadata);
    el.addEventListener('durationchange', onLoadedMetadata);
    el.addEventListener('progress', onProgress);
    el.addEventListener('waiting', onWaiting);
    el.addEventListener('playing', onPlaying);
    el.addEventListener('canplay', onCanPlay);
    el.addEventListener('volumechange', onVolumeChange);

    return () => {
      el.removeEventListener('play', onPlayEvent);
      el.removeEventListener('pause', onPauseEvent);
      el.removeEventListener('timeupdate', onTimeUpdate);
      el.removeEventListener('loadedmetadata', onLoadedMetadata);
      el.removeEventListener('durationchange', onLoadedMetadata);
      el.removeEventListener('progress', onProgress);
      el.removeEventListener('waiting', onWaiting);
      el.removeEventListener('playing', onPlaying);
      el.removeEventListener('canplay', onCanPlay);
      el.removeEventListener('volumechange', onVolumeChange);
    };
  }, [videoRef, scheduleControlsAutoHide, disabled]);

  // Theo dõi thay đổi Native Fullscreen
  useEffect(() => {
    const onFsChange = () => {
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      const active = Boolean(fsEl && containerRef?.current && fsEl === containerRef.current);
      setIsFullscreen(active);
      if (!active && screen.orientation?.unlock) {
        try {
          screen.orientation.unlock();
        } catch {
          // ignore
        }
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, [containerRef]);

  // Khóa cuộn trang khi đang bật Pseudo-Fullscreen trên iPhone iOS
  useEffect(() => {
    if (typeof onPseudoFullscreenChange === 'function') {
      onPseudoFullscreenChange(isPseudoFullscreen);
    }
    if (isPseudoFullscreen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
    return undefined;
  }, [isPseudoFullscreen, onPseudoFullscreenChange]);

  const togglePlayPause = useCallback(() => {
    const el = videoRef?.current;
    if (!el || isLockedRef.current) return;
    if (el.paused) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
    revealControls();
  }, [revealControls, videoRef]);

  const toggleMute = useCallback(() => {
    const el = videoRef?.current;
    if (!el || isLockedRef.current) return;
    const nextMuted = !el.muted;
    el.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted && userVolume === 0) {
      setUserVolume(0.7);
      el.volume = 0.7;
    }
    revealControls();
  }, [revealControls, userVolume, videoRef]);

  const handleVolumeSliderChange = (e) => {
    const val = Math.max(0, Math.min(1, Number(e.target.value)));
    setUserVolume(val);
    const el = videoRef?.current;
    if (el) {
      el.volume = val;
      el.muted = val === 0;
      setIsMuted(val === 0);
    }
    revealControls();
  };

  const handleSelectSpeed = (rate) => {
    if (!allowSpeedControl) return;
    setPlaybackSpeed(rate);
    playbackSpeedRef.current = rate;
    setShowSpeedMenu(false);
    if (videoRef?.current) {
      videoRef.current.playbackRate = rate;
    }
    revealControls();
  };

  const toggleFullscreen = useCallback(async () => {
    const container = containerRef?.current;
    if (!container) return;

    if (isPseudoFullscreen) {
      setIsPseudoFullscreen(false);
      return;
    }

    const activeFs = document.fullscreenElement || document.webkitFullscreenElement;
    if (activeFs) {
      try {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        }
      } catch {
        // ignore
      }
      return;
    }

    // Ưu tiên Fullscreen API trên container div để giữ nguyên toàn bộ lớp cảm ứng Netflix (Android / Desktop / iPad)
    const reqFs = container.requestFullscreen || container.webkitRequestFullscreen;
    if (typeof reqFs === 'function') {
      try {
        await reqFs.call(container);
        if (screen.orientation?.lock) {
          screen.orientation.lock('landscape').catch(() => {});
        }
        return;
      } catch {
        // Fallback xuống Pseudo-Fullscreen bên dưới (iPhone iOS Safari)
      }
    }

    // iPhone iOS Safari không cho requestFullscreen trên thẻ div -> dùng chế độ Tràn viền Web (REQ-PLAYER-005)
    setIsPseudoFullscreen(true);
  }, [containerRef, isPseudoFullscreen]);

  const triggerLockHint = useCallback(() => {
    setShowUnlockPill(true);
    if (unlockPillTimerRef.current) clearTimeout(unlockPillTimerRef.current);
    unlockPillTimerRef.current = setTimeout(() => {
      setShowUnlockPill(false);
    }, 2500);
  }, []);

  const handleLockScreen = (e) => {
    e.stopPropagation();
    setIsLocked(true);
    isLockedRef.current = true;
    setControlsVisible(false);
    setShowSpeedMenu(false);
    triggerLockHint();
  };

  const handleUnlockScreen = (e) => {
    e.stopPropagation();
    setIsLocked(false);
    isLockedRef.current = false;
    setShowUnlockPill(false);
    revealControls();
  };

  const handleManualStepSeek = (side, e) => {
    if (e) e.stopPropagation();
    if (isLockedRef.current) return;
    seekControllerRef.current?.triggerStepSeek(side);
    revealControls();
  };

  // Phím tắt Bàn phím thống nhất (Space/K, ←/→ cộng dồn ±10s, F Fullscreen, M Mute, Esc thoát Pseudo-Fullscreen)
  useEffect(() => {
    if (disabled) return undefined;

    const onKeyDown = (e) => {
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

      if (e.key === 'Escape' && isPseudoFullscreen) {
        e.preventDefault();
        setIsPseudoFullscreen(false);
        return;
      }

      if (isLockedRef.current) return;

      const isRewind = e.key === '<' || e.key === ',' || e.code === 'ArrowLeft';
      const isForward = e.key === '>' || e.key === '.' || e.code === 'ArrowRight';

      if (isRewind || isForward) {
        e.preventDefault();
        seekControllerRef.current?.triggerStepSeek(isRewind ? 'left' : 'right');
        revealControls();
        return;
      }

      if (e.code === 'Space' || e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        togglePlayPause();
        return;
      }

      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
        return;
      }

      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        toggleMute();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [disabled, isPseudoFullscreen, revealControls, toggleFullscreen, toggleMute, togglePlayPause]);

  // === XỬ LÝ CỬ CHỈ CẢM ỨNG & CHUỘT TRÊN BỀ MẶT VIDEO (REQ-PLAYER-001..004) ===
  const clearHold2x = useCallback(() => {
    const session = pointerSessionRef.current;
    if (session?.longPressTimer) {
      clearTimeout(session.longPressTimer);
      session.longPressTimer = null;
    }
    if (session?.longPressTriggered) {
      setIsHold2x(false);
      if (videoRef?.current) {
        videoRef.current.playbackRate = allowSpeedControl ? playbackSpeedRef.current : 1;
      }
    }
  }, [allowSpeedControl, videoRef]);

  const handleSurfacePointerDown = (e) => {
    if (disabled) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const rect = (containerRef?.current || e.currentTarget).getBoundingClientRect();
    const zone = classifyTapZone(e.clientX, rect.left, rect.width);

    const session = {
      pointerId: e.pointerId,
      pointerType: e.pointerType || 'touch',
      startX: e.clientX,
      startY: e.clientY,
      zone,
      movedTooFar: false,
      longPressTriggered: false,
      longPressTimer: null,
    };

    if (!isLockedRef.current && allowSpeedControl) {
      session.longPressTimer = setTimeout(() => {
        if (!pointerSessionRef.current || pointerSessionRef.current.movedTooFar) return;
        pointerSessionRef.current.longPressTriggered = true;
        seekControllerRef.current?.cancelPendingTap();
        if (videoRef?.current) {
          videoRef.current.playbackRate = 2.0;
        }
        setIsHold2x(true);
      }, LONG_PRESS_HOLD_MS);
    }

    pointerSessionRef.current = session;
  };

  const handleSurfacePointerMove = (e) => {
    if (e.pointerType === 'mouse' && !isLockedRef.current) {
      revealControls();
    }
    const session = pointerSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;
    const dist = Math.hypot(e.clientX - session.startX, e.clientY - session.startY);
    if (dist > POINTER_MOVE_SLOP_PX && !session.longPressTriggered) {
      session.movedTooFar = true;
      if (session.longPressTimer) {
        clearTimeout(session.longPressTimer);
        session.longPressTimer = null;
      }
    }
  };

  const handleSurfacePointerUp = (e) => {
    const session = pointerSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;
    pointerSessionRef.current = null;

    if (session.longPressTimer) {
      clearTimeout(session.longPressTimer);
      session.longPressTimer = null;
    }

    if (session.longPressTriggered) {
      setIsHold2x(false);
      if (videoRef?.current) {
        videoRef.current.playbackRate = allowSpeedControl ? playbackSpeedRef.current : 1;
      }
      return;
    }

    if (session.movedTooFar) return;

    if (isLockedRef.current) {
      triggerLockHint();
      return;
    }

    // Desktop Mouse: Click đơn Play/Pause, Double-Click Fullscreen (REQ-PLAYER-002)
    if (session.pointerType === 'mouse') {
      if (desktopClickTimerRef.current) {
        clearTimeout(desktopClickTimerRef.current);
        desktopClickTimerRef.current = null;
        toggleFullscreen();
      } else {
        desktopClickTimerRef.current = setTimeout(() => {
          desktopClickTimerRef.current = null;
          togglePlayPause();
        }, 210);
      }
      return;
    }

    // Mobile/Tablet Touch: đưa vào State Machine Chạm đơn / Chạm đúp cộng dồn ±10s (REQ-PLAYER-001 & 002)
    const rect = (containerRef?.current || e.currentTarget).getBoundingClientRect();
    const zone = classifyTapZone(e.clientX, rect.left, rect.width);
    seekControllerRef.current?.registerTouchTap(zone);
  };

  const handleSurfacePointerCancel = () => {
    clearHold2x();
    pointerSessionRef.current = null;
  };

  // === THANH KÉO TIẾN ĐỘ ĐỎ NETFLIX (SCRUB BAR) ===
  const computeScrubTimeFromClientX = (clientX) => {
    const bar = scrubBarRef.current;
    if (!bar || !duration || duration <= 0) return { time: 0, percent: 0 };
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    return {
      time: ratio * duration,
      percent: ratio * 100,
    };
  };

  const handleScrubPointerDown = (e) => {
    e.stopPropagation();
    if (isLockedRef.current || !duration) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const { time, percent } = computeScrubTimeFromClientX(e.clientX);
    setIsDraggingScrub(true);
    isDraggingScrubRef.current = true;
    setScrubPreviewTime(time);
    setHoverTimeInfo({ time, percent });
  };

  const handleScrubPointerMove = (e) => {
    if (!duration) return;
    const { time, percent } = computeScrubTimeFromClientX(e.clientX);
    setHoverTimeInfo({ time, percent });
    if (isDraggingScrubRef.current) {
      e.stopPropagation();
      setScrubPreviewTime(time);
    }
  };

  const handleScrubPointerUp = (e) => {
    if (!isDraggingScrubRef.current) return;
    e.stopPropagation();
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    const { time } = computeScrubTimeFromClientX(e.clientX);
    setIsDraggingScrub(false);
    isDraggingScrubRef.current = false;
    executeSeekTo(time);
    revealControls();
  };

  useEffect(() => {
    return () => {
      if (controlsHideTimerRef.current) clearTimeout(controlsHideTimerRef.current);
      if (unlockPillTimerRef.current) clearTimeout(unlockPillTimerRef.current);
      if (desktopClickTimerRef.current) clearTimeout(desktopClickTimerRef.current);
      clearHold2x();
    };
  }, [clearHold2x]);

  if (disabled) return null;

  const displayedTime = isDraggingScrub ? scrubPreviewTime : currentTime;
  const progressPct =
    duration > 0 ? Math.min(100, Math.max(0, (displayedTime / duration) * 100)) : 0;
  const anyFullscreen = isFullscreen || isPseudoFullscreen;

  return (
    <div
      className={`absolute inset-0 z-20 select-none ${
        !controlsVisible && isPlaying && !isLocked ? 'cursor-none' : 'cursor-pointer'
      }`}
    >
      {/* 1. Bề mặt cảm ứng & chuột toàn khung (REQ-PLAYER-001..004) */}
      <div
        data-testid="nfx-gesture-surface"
        onPointerDown={handleSurfacePointerDown}
        onPointerMove={handleSurfacePointerMove}
        onPointerUp={handleSurfacePointerUp}
        onPointerCancel={handleSurfacePointerCancel}
        style={{ touchAction: 'manipulation' }}
        className="absolute inset-0 z-10"
      />

      {/* 2. Vòng xoay Buffering trung tâm kiểu Netflix */}
      {isVideoWaiting && isPlaying && (
        <div className="absolute inset-0 z-20 pointer-events-none flex items-center justify-center">
          <div className="w-12 h-12 md:w-14 md:h-14 border-4 border-[#E50914] border-t-transparent rounded-full animate-spin drop-shadow-2xl" />
        </div>
      )}

      {/* 3. Hiệu ứng Sóng Ripple Bán Nguyệt & Cộng Dồn Lũy Kế ±10s -> ±20s -> ±30s (REQ-PLAYER-001) */}
      {streakBadge && (
        <div
          data-testid="nfx-cumulative-badge"
          data-side={streakBadge.side}
          data-delta={streakBadge.totalDeltaSec}
          className={`absolute inset-y-0 z-20 pointer-events-none flex flex-col items-center justify-center w-[44%] sm:w-[38%] ${
            streakBadge.side === 'left'
              ? 'left-0 rounded-r-full bg-gradient-to-r from-white/20 via-white/10 to-transparent'
              : 'right-0 rounded-l-full bg-gradient-to-l from-white/20 via-white/10 to-transparent'
          }`}
        >
          <div
            key={streakBadge.pulseSeq}
            className="nfx-seek-ripple absolute inset-4 rounded-full bg-white/15 pointer-events-none"
          />
          <div className="relative flex flex-col items-center gap-1.5 text-white drop-shadow-[0_4px_16px_rgba(0,0,0,0.85)]">
            {streakBadge.side === 'left' ? (
              <div className="flex items-center text-2xl md:text-3xl font-black tracking-tighter">
                <span className="nfx-chevron-3">‹</span>
                <span className="nfx-chevron-2">‹</span>
                <span className="nfx-chevron-1">‹</span>
              </div>
            ) : (
              <div className="flex items-center text-2xl md:text-3xl font-black tracking-tighter">
                <span className="nfx-chevron-1">›</span>
                <span className="nfx-chevron-2">›</span>
                <span className="nfx-chevron-3">›</span>
              </div>
            )}
            <span className="text-base md:text-xl font-extrabold tracking-wide">
              {streakBadge.totalDeltaSec > 0
                ? `+${streakBadge.totalDeltaSec} giây`
                : `${streakBadge.totalDeltaSec} giây`}
            </span>
            <span className="text-[11px] md:text-xs font-semibold text-gray-200 bg-black/60 px-2.5 py-0.5 rounded-full border border-white/15">
              {formatMediaTime(streakBadge.targetTime)}
            </span>
          </div>
        </div>
      )}

      {/* 4. Badge Nhấn Giữ Tốc Độ 2x ở cạnh trên (REQ-PLAYER-003) */}
      {isHold2x && (
        <div
          data-testid="nfx-hold-2x-badge"
          className="absolute top-4 left-1/2 -translate-x-1/2 z-30 pointer-events-none bg-black/80 backdrop-blur-md text-white px-4 py-1.5 rounded-full border border-white/20 shadow-2xl flex items-center gap-2 text-xs md:text-sm font-bold"
        >
          <span className="text-[#E50914]">⚡</span>
          <span>Tốc độ 2x</span>
          <span className="inline-flex text-xs tracking-tighter">
            <span className="nfx-chevron-1">›</span>
            <span className="nfx-chevron-2">›</span>
          </span>
        </div>
      )}

      {/* 5. Nút Mở Khóa Màn Hình khi đang ở chế độ Screen Lock (REQ-PLAYER-004) */}
      {isLocked && showUnlockPill && (
        <div className="absolute top-5 left-1/2 -translate-x-1/2 z-30">
          <button
            type="button"
            data-testid="nfx-unlock-button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={handleUnlockScreen}
            className="bg-black/85 hover:bg-black text-white border border-white/30 px-5 py-2.5 rounded-full shadow-2xl flex items-center gap-2.5 text-xs md:text-sm font-bold transition transform active:scale-95 cursor-pointer"
          >
            <svg className="w-4 h-4 text-[#E50914]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
            <span>Đang khóa màn hình • Chạm để mở</span>
          </button>
        </div>
      )}

      {/* 6. Lớp Giao diện Điều khiển Netflix (Top Info + Center Controls + Red Scrub Bar + Bottom Bar) */}
      {!isLocked && (
        <div
          data-testid="nfx-controls-layer"
          data-visible={controlsVisible ? 'true' : 'false'}
          className={`absolute inset-0 z-20 flex flex-col justify-between pointer-events-none transition-opacity duration-250 ${
            controlsVisible ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {/* Top Gradient Header (hiện tên phim/tập rõ nét khi Fullscreen hoặc đang bật Controls) */}
          <div className="bg-gradient-to-b from-black/80 via-black/35 to-transparent px-3 sm:px-5 pt-3 pb-6 flex items-center justify-between">
            <div className="min-w-0 pr-3">
              {(title || subtitle) && (
                <div className="flex items-center gap-2 flex-wrap">
                  {title && (
                    <span className="text-white font-bold text-xs sm:text-sm md:text-base truncate max-w-[220px] sm:max-w-md drop-shadow">
                      {title}
                    </span>
                  )}
                  {subtitle && (
                    <span className="text-[11px] sm:text-xs font-semibold text-gray-300 bg-white/15 px-2 py-0.5 rounded">
                      {subtitle}
                    </span>
                  )}
                </div>
              )}
            </div>

            {isPseudoFullscreen && (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  setIsPseudoFullscreen(false);
                }}
                className={`pointer-events-auto bg-black/70 hover:bg-black text-white text-xs font-bold px-3 py-1.5 rounded-full border border-white/25 transition ${
                  controlsVisible ? '' : 'pointer-events-none'
                }`}
              >
                ✕ Thu nhỏ
              </button>
            )}
          </div>

          {/* Cụm 3 Nút Trung Tâm kiểu Netflix Mobile (Lùi 10s • Play/Pause • Tiến 10s) */}
          <div className="flex items-center justify-center gap-7 sm:gap-12 md:gap-16">
            <button
              type="button"
              aria-label="Tua lùi 10 giây"
              data-testid="nfx-center-rewind"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => handleManualStepSeek('left', e)}
              className={`${
                controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'
              } w-11 h-11 sm:w-13 sm:h-13 rounded-full bg-black/45 hover:bg-black/70 border border-white/20 text-white flex flex-col items-center justify-center transition transform active:scale-90 cursor-pointer backdrop-blur-[2px]`}
            >
              <span className="text-[11px] sm:text-xs font-extrabold leading-none">↺ 10</span>
            </button>

            <button
              type="button"
              aria-label={isPlaying ? 'Tạm dừng' : 'Phát'}
              data-testid="nfx-center-play-pause"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                togglePlayPause();
              }}
              className={`${
                controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'
              } w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-black/55 hover:bg-[#E50914] border-2 border-white/80 hover:border-[#E50914] text-white flex items-center justify-center shadow-2xl transition transform active:scale-90 cursor-pointer backdrop-blur-[2px]`}
            >
              {isPlaying ? (
                <svg className="w-7 h-7 sm:w-8 sm:h-8" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M6 5h4v14H6zm8 0h4v14h-4z" />
                </svg>
              ) : (
                <svg className="w-7 h-7 sm:w-8 sm:h-8 ml-1" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              )}
            </button>

            <button
              type="button"
              aria-label="Tua tới 10 giây"
              data-testid="nfx-center-forward"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => handleManualStepSeek('right', e)}
              className={`${
                controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'
              } w-11 h-11 sm:w-13 sm:h-13 rounded-full bg-black/45 hover:bg-black/70 border border-white/20 text-white flex flex-col items-center justify-center transition transform active:scale-90 cursor-pointer backdrop-blur-[2px]`}
            >
              <span className="text-[11px] sm:text-xs font-extrabold leading-none">10 ↻</span>
            </button>
          </div>

          {/* Bottom Netflix Control Bar */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            className={`${
              controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'
            } bg-gradient-to-t from-black/95 via-black/70 to-transparent px-3 sm:px-5 pt-6 pb-2.5 sm:pb-3.5`}
          >
            {/* Thanh Kéo Tiến Độ Đỏ Netflix (#E50914) */}
            <div
              ref={scrubBarRef}
              data-testid="nfx-scrub-bar"
              onPointerDown={handleScrubPointerDown}
              onPointerMove={handleScrubPointerMove}
              onPointerUp={handleScrubPointerUp}
              onPointerCancel={handleScrubPointerUp}
              onPointerLeave={() => {
                if (!isDraggingScrubRef.current) setHoverTimeInfo(null);
              }}
              style={{ touchAction: 'none' }}
              className="group/scrub relative w-full h-5 flex items-center cursor-pointer mb-1.5"
            >
              {/* Tooltip Thời gian khi Hover hoặc Kéo */}
              {hoverTimeInfo && duration > 0 && (
                <div
                  style={{
                    left: `${Math.min(94, Math.max(6, hoverTimeInfo.percent))}%`,
                  }}
                  className="absolute -top-7 -translate-x-1/2 bg-black/90 text-white text-[11px] font-bold px-2 py-0.5 rounded border border-white/20 shadow pointer-events-none whitespace-nowrap"
                >
                  {formatMediaTime(hoverTimeInfo.time)}
                </div>
              )}

              {/* Rãnh nền + Vùng Buffer + Thanh Đỏ Đã Xem */}
              <div className="relative w-full h-1 group-hover/scrub:h-1.5 bg-white/25 rounded-full overflow-hidden transition-all">
                <div
                  className="absolute inset-y-0 left-0 bg-white/40 transition-all duration-150"
                  style={{ width: `${bufferedPct}%` }}
                />
                <div
                  className="absolute inset-y-0 left-0 bg-[#E50914]"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              {/* Nút Tròn Đỏ Netflix */}
              <div
                style={{ left: `${progressPct}%` }}
                className={`absolute -translate-x-1/2 w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-[#E50914] shadow-[0_0_10px_rgba(229,9,20,0.9)] transition-transform ${
                  isDraggingScrub ? 'scale-125' : 'scale-100 sm:scale-0 sm:group-hover/scrub:scale-100'
                }`}
              />
            </div>

            {/* Hàng Nút Chức Năng Phía Dưới */}
            <div className="flex items-center justify-between gap-2 text-white">
              {/* Cụm Trái: Play/Pause, ±10s (Desktop), Loa + Slider, Đồng hồ */}
              <div className="flex items-center gap-2 sm:gap-3.5 min-w-0">
                <button
                  type="button"
                  aria-label={isPlaying ? 'Tạm dừng' : 'Phát'}
                  onClick={togglePlayPause}
                  className="hover:text-[#E50914] transition p-1 cursor-pointer"
                >
                  {isPlaying ? (
                    <svg className="w-5 h-5 sm:w-6 sm:h-6" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M6 5h4v14H6zm8 0h4v14h-4z" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5 sm:w-6 sm:h-6" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  )}
                </button>

                <button
                  type="button"
                  onClick={(e) => handleManualStepSeek('left', e)}
                  className="hidden sm:inline-flex items-center justify-center text-xs font-extrabold hover:text-[#E50914] transition px-1.5 py-1 cursor-pointer"
                  title="Lùi 10 giây (←)"
                >
                  ↺10
                </button>

                <button
                  type="button"
                  onClick={(e) => handleManualStepSeek('right', e)}
                  className="hidden sm:inline-flex items-center justify-center text-xs font-extrabold hover:text-[#E50914] transition px-1.5 py-1 cursor-pointer"
                  title="Tới 10 giây (→)"
                >
                  10↻
                </button>

                {/* Âm lượng (tách biệt khỏi AI Ducking) */}
                <div className="flex items-center gap-1.5 group/vol">
                  <button
                    type="button"
                    aria-label={isMuted ? 'Bật tiếng' : 'Tắt tiếng'}
                    onClick={toggleMute}
                    className="hover:text-[#E50914] transition p-1 cursor-pointer"
                  >
                    {isMuted || userVolume === 0 ? (
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
                      </svg>
                    ) : (
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                      </svg>
                    )}
                  </button>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    aria-label="Âm lượng"
                    value={isMuted ? 0 : userVolume}
                    onChange={handleVolumeSliderChange}
                    className="hidden md:block w-16 lg:w-20 accent-[#E50914] h-1 cursor-pointer"
                  />
                </div>

                {/* Thời gian Hiện tại / Tổng */}
                <div className="text-[11px] sm:text-xs font-semibold text-gray-200 tabular-nums whitespace-nowrap">
                  <span>{formatMediaTime(displayedTime)}</span>
                  <span className="text-gray-500 mx-1">/</span>
                  <span className="text-gray-400">{formatMediaTime(duration)}</span>
                </div>
              </div>

              {/* Cụm Phải: Tập tiếp theo, Tốc độ phát, Khóa màn hình 🔒, Toàn màn hình */}
              <div className="flex items-center gap-1.5 sm:gap-3">
                {hasNextEpisode && typeof onNextEpisode === 'function' && (
                  <button
                    type="button"
                    data-testid="nfx-next-episode-btn"
                    onClick={() => {
                      onNextEpisode();
                      revealControls();
                    }}
                    className="bg-white/15 hover:bg-white/25 text-white text-[11px] sm:text-xs font-bold px-2.5 py-1 rounded flex items-center gap-1 transition cursor-pointer whitespace-nowrap"
                    title="Tập tiếp theo"
                  >
                    <span>⏭</span>
                    <span className="hidden sm:inline">Tập tiếp</span>
                  </button>
                )}

                {allowSpeedControl && (
                  <div className="relative">
                    <button
                      type="button"
                      data-testid="nfx-speed-btn"
                      onClick={() => setShowSpeedMenu((prev) => !prev)}
                      className="text-[11px] sm:text-xs font-bold bg-white/10 hover:bg-white/20 px-2 py-1 rounded transition cursor-pointer"
                      title="Tốc độ phát"
                    >
                      {playbackSpeed}x
                    </button>
                    {showSpeedMenu && (
                      <div className="absolute bottom-full right-0 mb-2 bg-[#181818]/95 border border-white/15 rounded-lg shadow-2xl py-1 min-w-[84px] z-40">
                        {SPEED_OPTIONS.map((rate) => (
                          <button
                            key={rate}
                            type="button"
                            onClick={() => handleSelectSpeed(rate)}
                            className={`w-full text-left px-3 py-1.5 text-xs font-bold flex items-center justify-between hover:bg-white/10 transition cursor-pointer ${
                              playbackSpeed === rate ? 'text-[#E50914]' : 'text-gray-200'
                            }`}
                          >
                            <span>{rate}x</span>
                            {playbackSpeed === rate && <span>✓</span>}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Nút Khóa Cảm Ứng Màn Hình 🔒 (REQ-PLAYER-004) */}
                <button
                  type="button"
                  data-testid="nfx-lock-button"
                  aria-label="Khóa cảm ứng màn hình"
                  onClick={handleLockScreen}
                  className="hover:text-[#E50914] transition p-1 cursor-pointer"
                  title="Khóa cảm ứng màn hình"
                >
                  <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 11V7a4 4 0 118 0m-4 8v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2z" />
                  </svg>
                </button>

                {/* Nút Toàn Màn Hình Đa Nền Tảng (Android/Desktop Fullscreen API + iPhone Pseudo-Fullscreen — REQ-PLAYER-005) */}
                <button
                  type="button"
                  data-testid="nfx-fullscreen-button"
                  aria-label={anyFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
                  onClick={toggleFullscreen}
                  className="hover:text-[#E50914] transition p-1 cursor-pointer"
                  title={anyFullscreen ? 'Thoát toàn màn hình (F)' : 'Toàn màn hình (F)'}
                >
                  {anyFullscreen ? (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 9L4 4m0 0v5m0-5h5m6 5l5-5m0 0v5m0-5h-5M9 15l-5 5m0 0v-5m0 5h5m6-5l5 5m0 0v-5m0 5h-5" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                    </svg>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default NetflixPlayerOverlay;
