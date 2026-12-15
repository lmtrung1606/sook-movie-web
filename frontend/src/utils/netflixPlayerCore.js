/**
 * Bộ máy xử lý Cử chỉ Cảm ứng & Tua Cộng dồn Lũy kế chuẩn Netflix (Pure State Machine)
 * Refs: REQ-PLAYER-001, REQ-PLAYER-002, REQ-PLAYER-003, REQ-PLAYER-004
 */

export const LEFT_ZONE_MAX_RATIO = 0.35;
export const RIGHT_ZONE_MIN_RATIO = 0.65;

/**
 * Phân vùng vị trí chạm ngang trên khung video: 'left' (0..35%), 'center' (35..65%), 'right' (65..100%)
 */
export const classifyTapZone = (clientX, rectLeft, rectWidth) => {
  if (!Number.isFinite(rectWidth) || rectWidth <= 0) return 'center';
  const ratio = (clientX - rectLeft) / rectWidth;
  if (ratio < LEFT_ZONE_MAX_RATIO) return 'left';
  if (ratio > RIGHT_ZONE_MIN_RATIO) return 'right';
  return 'center';
};

/**
 * Kẹp mốc thời gian tua an toàn trong khoảng [0, duration]
 */
export const clampSeekTime = (baseTime, deltaSec, duration) => {
  const safeBase = Number.isFinite(baseTime) && baseTime >= 0 ? baseTime : 0;
  const rawTarget = Math.max(0, safeBase + deltaSec);
  if (Number.isFinite(duration) && duration > 0) {
    const upperBound = duration > 0.5 ? duration - 0.1 : duration;
    return Math.min(upperBound, rawTarget);
  }
  return rawTarget;
};

/**
 * Định dạng số giây sang chuỗi MM:SS hoặc H:MM:SS chuẩn Netflix
 */
export const formatMediaTime = (seconds) => {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

/**
 * Tính phần trăm vùng đệm (buffered) tính từ đầu tới đoạn chứa currentTime
 */
export const computeBufferedPercent = (buffered, currentTime = 0, duration = 0) => {
  if (!buffered || !Number.isFinite(duration) || duration <= 0) return 0;
  const len = Number(buffered.length) || 0;
  let maxEnd = 0;
  for (let i = 0; i < len; i += 1) {
    try {
      const start = buffered.start(i);
      const end = buffered.end(i);
      if (start <= currentTime + 1 && end >= currentTime) {
        return Math.min(100, Math.max(0, (end / duration) * 100));
      }
      if (end > maxEnd) maxEnd = end;
    } catch {
      // ignore out-of-bounds range
    }
  }
  return Math.min(100, Math.max(0, (maxEnd / duration) * 100));
};

/**
 * Tính khoảng cách Euclid giữa 2 ngón tay phục vụ Pinch-to-Zoom màn 19.5:9 (REQ-IOS18-002)
 */
export const computeTouchDistance = (p1, p2) => {
  if (!p1 || !p2) return 0;
  const dx = (Number(p1.clientX) || 0) - (Number(p2.clientX) || 0);
  const dy = (Number(p1.clientY) || 0) - (Number(p2.clientY) || 0);
  return Math.hypot(dx, dy);
};

/**
 * Kiểm tra trình duyệt có hỗ trợ Hình trong hình (PiP) qua chuẩn W3C hoặc chuẩn Apple WebKit iOS (REQ-PIP-001)
 */
export const isPipSupported = (
  videoEl,
  doc = typeof document !== 'undefined' ? document : null
) => {
  if (!videoEl) return false;
  const w3cSupported = Boolean(
    doc?.pictureInPictureEnabled &&
      !videoEl.disablePictureInPicture &&
      typeof videoEl.requestPictureInPicture === 'function'
  );
  if (w3cSupported) return true;

  const webkitSupported = Boolean(
    typeof videoEl.webkitSupportsPresentationMode === 'function' &&
      videoEl.webkitSupportsPresentationMode('picture-in-picture') &&
      typeof videoEl.webkitSetPresentationMode === 'function'
  );
  return webkitSupported;
};

/**
 * Kiểm tra thẻ <video> có đang phát ở cửa sổ nổi Hình trong hình (PiP) không (REQ-PIP-001)
 */
export const isVideoInPip = (
  videoEl,
  doc = typeof document !== 'undefined' ? document : null
) => {
  if (!videoEl) return false;
  if (doc?.pictureInPictureElement && doc.pictureInPictureElement === videoEl) {
    return true;
  }
  if (videoEl.webkitPresentationMode === 'picture-in-picture') {
    return true;
  }
  return false;
};

/**
 * Bật / Tắt Hình trong hình (PiP) tự động tương thích cả iPhone Safari (WebKit) lẫn Chrome/Android/Desktop (W3C)
 */
export const toggleVideoPip = async (
  videoEl,
  doc = typeof document !== 'undefined' ? document : null
) => {
  if (!videoEl || !isPipSupported(videoEl, doc)) {
    return { active: false, supported: false, reason: 'unsupported' };
  }

  if (isVideoInPip(videoEl, doc)) {
    if (
      doc?.pictureInPictureElement === videoEl &&
      typeof doc.exitPictureInPicture === 'function'
    ) {
      await doc.exitPictureInPicture();
    } else if (
      videoEl.webkitPresentationMode === 'picture-in-picture' &&
      typeof videoEl.webkitSetPresentationMode === 'function'
    ) {
      videoEl.webkitSetPresentationMode('inline');
    }
    return { active: false, supported: true };
  }

  if (typeof videoEl.readyState === 'number' && videoEl.readyState < 1) {
    return { active: false, supported: true, reason: 'not-ready' };
  }

  if (
    doc?.pictureInPictureEnabled &&
    !videoEl.disablePictureInPicture &&
    typeof videoEl.requestPictureInPicture === 'function'
  ) {
    try {
      await videoEl.requestPictureInPicture();
      return { active: true, supported: true, engine: 'w3c' };
    } catch (w3cErr) {
      if (
        typeof videoEl.webkitSupportsPresentationMode === 'function' &&
        videoEl.webkitSupportsPresentationMode('picture-in-picture') &&
        typeof videoEl.webkitSetPresentationMode === 'function'
      ) {
        videoEl.webkitSetPresentationMode('picture-in-picture');
        return { active: true, supported: true, engine: 'webkit' };
      }
      throw w3cErr;
    }
  }

  if (
    typeof videoEl.webkitSupportsPresentationMode === 'function' &&
    videoEl.webkitSupportsPresentationMode('picture-in-picture') &&
    typeof videoEl.webkitSetPresentationMode === 'function'
  ) {
    videoEl.webkitSetPresentationMode('picture-in-picture');
    return { active: true, supported: true, engine: 'webkit' };
  }

  return { active: false, supported: false, reason: 'unsupported' };
};

/**
 * Kiểm tra trình duyệt iOS (Safari / Chrome iOS) có hỗ trợ Fullscreen gốc trên thẻ <video> hay không (REQ-IOS18-004).
 * Dùng khi người dùng muốn ẩn hoàn toàn thanh địa chỉ và thanh công cụ của Chrome/Safari iOS.
 */
export const isNativeVideoFullscreenSupported = (videoEl) => {
  if (!videoEl) return false;
  if (videoEl.webkitSupportsFullscreen === true) return true;
  return typeof videoEl.webkitEnterFullscreen === 'function';
};

/**
 * Kích hoạt trình phát Toàn màn hình gốc của iOS (`webkitEnterFullscreen`).
 */
export const enterNativeVideoFullscreen = (videoEl) => {
  if (!videoEl) return { supported: false, reason: 'no-video' };
  if (typeof videoEl.webkitEnterFullscreen === 'function') {
    videoEl.webkitEnterFullscreen();
    return { supported: true };
  }
  return { supported: false, reason: 'unsupported' };
};

/**
 * Tạo bộ điều phối Chạm đúp Tua ±10s + Cộng dồn Lũy kế (Cumulative Streak) chuẩn Netflix
 *
 * Đặc tả hành vi (REQ-PLAYER-001 & REQ-PLAYER-002):
 * 1. Trên cảm ứng (touch/pen):
 *    - Chạm 1 lần vùng 'center' -> gọi ngay onSingleTap('center') (ẩn/hiện controls không trễ).
 *    - Chạm 1 lần vùng 'left'/'right' -> chờ doubleTapWindowMs (300ms):
 *      + Không có chạm thứ 2 -> gọi onSingleTap(side) (ẩn/hiện controls, KHÔNG dừng phim nhầm).
 *      + Có chạm thứ 2 cùng bên trong 300ms -> vào Streak Mode (±10s), phát ripple.
 *    - Khi đang ở Streak Mode (trong streakWindowMs = 750ms):
 *      + MỖI 1 CÚ CHẠM ĐƠN tiếp theo cùng bên lập tức cộng dồn ±20s -> ±30s -> ±40s...
 *      + Nếu chạm sang bên đối diện -> chốt ngay chuỗi bên cũ (flushCommit) rồi mở chờ bên mới.
 *    - Chỉ gọi onCommitSeek ĐÚNG 1 LẦN sau khi ngừng chạm commitDelayMs (350ms).
 */
export const createCumulativeSeekController = ({
  stepSec = 10,
  doubleTapWindowMs = 300,
  streakWindowMs = 750,
  commitDelayMs = 350,
  getCurrentTime = () => 0,
  getDuration = () => 0,
  onSingleTap = () => {},
  onStreakUpdate = () => {},
  onCommitSeek = () => {},
  onStreakEnd = () => {},
  setTimer = (fn, ms) => setTimeout(fn, ms),
  clearTimer = (id) => clearTimeout(id),
  nowFn = () => Date.now(),
} = {}) => {
  let pendingTap = null; // { side, timestamp, timerId }
  let activeStreak = null; // { side, baseTime, totalDeltaSec, targetTime, tapCount, pulseSeq, lastTapAt, committed, commitTimerId, hideTimerId }

  const cancelPendingTap = () => {
    if (pendingTap) {
      if (pendingTap.timerId !== null && pendingTap.timerId !== undefined) {
        clearTimer(pendingTap.timerId);
      }
      pendingTap = null;
    }
  };

  const clearStreakTimers = () => {
    if (!activeStreak) return;
    if (activeStreak.commitTimerId !== null && activeStreak.commitTimerId !== undefined) {
      clearTimer(activeStreak.commitTimerId);
      activeStreak.commitTimerId = null;
    }
    if (activeStreak.hideTimerId !== null && activeStreak.hideTimerId !== undefined) {
      clearTimer(activeStreak.hideTimerId);
      activeStreak.hideTimerId = null;
    }
  };

  const commitCurrentStreakIfNeeded = () => {
    if (!activeStreak || activeStreak.committed) return;
    activeStreak.committed = true;
    onCommitSeek({
      side: activeStreak.side,
      baseTime: activeStreak.baseTime,
      totalDeltaSec: activeStreak.totalDeltaSec,
      targetTime: activeStreak.targetTime,
      tapCount: activeStreak.tapCount,
    });
  };

  const scheduleStreakTimers = () => {
    if (!activeStreak) return;
    clearStreakTimers();

    activeStreak.commitTimerId = setTimer(() => {
      if (!activeStreak) return;
      activeStreak.commitTimerId = null;
      commitCurrentStreakIfNeeded();
    }, commitDelayMs);

    activeStreak.hideTimerId = setTimer(() => {
      if (!activeStreak) return;
      activeStreak.hideTimerId = null;
      commitCurrentStreakIfNeeded();
      activeStreak = null;
      onStreakEnd();
    }, streakWindowMs);
  };

  const emitStreakSnapshot = () => {
    if (!activeStreak) return;
    onStreakUpdate({
      side: activeStreak.side,
      baseTime: activeStreak.baseTime,
      totalDeltaSec: activeStreak.totalDeltaSec,
      targetTime: activeStreak.targetTime,
      tapCount: activeStreak.tapCount,
      pulseSeq: activeStreak.pulseSeq,
    });
  };

  const startOrExtendStreak = (side, now = nowFn()) => {
    if (side !== 'left' && side !== 'right') return null;
    cancelPendingTap();
    const deltaUnit = side === 'left' ? -stepSec : stepSec;

    if (
      activeStreak &&
      activeStreak.side === side &&
      now - activeStreak.lastTapAt <= streakWindowMs
    ) {
      activeStreak.totalDeltaSec += deltaUnit;
      activeStreak.targetTime = clampSeekTime(
        activeStreak.baseTime,
        activeStreak.totalDeltaSec,
        getDuration()
      );
      activeStreak.tapCount += 1;
      activeStreak.pulseSeq += 1;
      activeStreak.lastTapAt = now;
      activeStreak.committed = false;
      emitStreakSnapshot();
      scheduleStreakTimers();
      return activeStreak;
    }

    // Nếu đang có chuỗi ở bên đối diện thì chốt trước khi mở chuỗi mới
    if (activeStreak) {
      clearStreakTimers();
      commitCurrentStreakIfNeeded();
      activeStreak = null;
    }

    const baseTime = Number(getCurrentTime()) || 0;
    const targetTime = clampSeekTime(baseTime, deltaUnit, getDuration());
    activeStreak = {
      side,
      baseTime,
      totalDeltaSec: deltaUnit,
      targetTime,
      tapCount: 1,
      pulseSeq: 1,
      lastTapAt: now,
      committed: false,
      commitTimerId: null,
      hideTimerId: null,
    };
    emitStreakSnapshot();
    scheduleStreakTimers();
    return activeStreak;
  };

  const flushCommit = () => {
    if (!activeStreak) return;
    clearStreakTimers();
    commitCurrentStreakIfNeeded();
    activeStreak = null;
    onStreakEnd();
  };

  const registerTouchTap = (zone, now = nowFn()) => {
    if (zone === 'center') {
      cancelPendingTap();
      if (activeStreak) {
        flushCommit();
      }
      onSingleTap('center');
      return;
    }

    // Nếu đang trong chuỗi cộng dồn cùng bên -> chạm đơn cộng thêm ngay ±10s!
    if (
      activeStreak &&
      activeStreak.side === zone &&
      now - activeStreak.lastTapAt <= streakWindowMs
    ) {
      startOrExtendStreak(zone, now);
      return;
    }

    // Nếu đang có chuỗi ở bên ngược lại -> chốt bên cũ rồi chuyển sang chờ chạm đúp bên mới
    if (activeStreak && activeStreak.side !== zone) {
      flushCommit();
    }

    if (
      pendingTap &&
      pendingTap.side === zone &&
      now - pendingTap.timestamp <= doubleTapWindowMs
    ) {
      startOrExtendStreak(zone, now);
      return;
    }

    cancelPendingTap();
    pendingTap = {
      side: zone,
      timestamp: now,
      timerId: setTimer(() => {
        const expiredSide = pendingTap?.side || zone;
        pendingTap = null;
        onSingleTap(expiredSide);
      }, doubleTapWindowMs),
    };
  };

  /**
   * Dùng cho nút bấm ±10s trên màn hình hoặc phím mũi tên ← / → trên bàn phím:
   * Bấm liên tiếp cũng cộng dồn lũy kế (+10s -> +20s -> +30s) và chỉ chốt tua 1 lần!
   */
  const triggerStepSeek = (side, now = nowFn()) => {
    return startOrExtendStreak(side, now);
  };

  const cancelAll = () => {
    cancelPendingTap();
    if (activeStreak) {
      clearStreakTimers();
      activeStreak = null;
      onStreakEnd();
    }
  };

  return {
    registerTouchTap,
    triggerStepSeek,
    flushCommit,
    cancelPendingTap,
    cancelAll,
    getActiveStreak: () => (activeStreak ? { ...activeStreak } : null),
    hasPendingTap: () => Boolean(pendingTap),
  };
};
