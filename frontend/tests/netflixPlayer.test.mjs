import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  classifyTapZone,
  clampSeekTime,
  formatMediaTime,
  createCumulativeSeekController,
  isPipSupported,
  isVideoInPip,
  toggleVideoPip,
  computeTouchDistance,
  isNativeVideoFullscreenSupported,
  enterNativeVideoFullscreen,
} from '../src/utils/netflixPlayerCore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const srcDir = path.resolve(__dirname, '../src');

// Helper đồng hồ giả lập (Fake Clock) để test chính xác từng mili-giây của chuỗi chạm Netflix
function createFakeTimerHarness() {
  let now = 1000;
  let nextId = 1;
  const timers = new Map();

  const setTimer = (fn, delayMs) => {
    const id = nextId++;
    timers.set(id, { fn, runAt: now + delayMs });
    return id;
  };

  const clearTimer = (id) => {
    timers.delete(id);
  };

  const advanceBy = (deltaMs) => {
    const target = now + deltaMs;
    while (true) {
      let earliestId = null;
      let earliestTimer = null;
      for (const [id, entry] of timers.entries()) {
        if (entry.runAt <= target) {
          if (!earliestTimer || entry.runAt < earliestTimer.runAt) {
            earliestTimer = entry;
            earliestId = id;
          }
        }
      }
      if (!earliestTimer) break;
      now = earliestTimer.runAt;
      timers.delete(earliestId);
      earliestTimer.fn();
    }
    now = target;
  };

  return {
    nowFn: () => now,
    setTimer,
    clearTimer,
    advanceBy,
  };
}

test('REQ-PLAYER-001: classifyTapZone divides 0-35% left, 35-65% center, 65-100% right and clampSeekTime bounds [0, duration]', () => {
  assert.equal(classifyTapZone(50, 0, 400), 'left'); // 12.5%
  assert.equal(classifyTapZone(139, 0, 400), 'left'); // 34.75%
  assert.equal(classifyTapZone(200, 0, 400), 'center'); // 50%
  assert.equal(classifyTapZone(265, 0, 400), 'right'); // 66.25%
  assert.equal(classifyTapZone(390, 0, 400), 'right'); // 97.5%

  assert.equal(clampSeekTime(5, -20, 1200), 0);
  assert.equal(clampSeekTime(100, 30, 1200), 130);
  assert.equal(clampSeekTime(1195, 20, 1200), 1199.9);
  assert.equal(formatMediaTime(65), '01:05');
  assert.equal(formatMediaTime(3665), '1:01:05');
});

test('REQ-PLAYER-001: Double-tap + 3 consecutive single taps accumulate +10s -> +20s -> +30s -> +40s and commit ONLY ONCE', () => {
  const clock = createFakeTimerHarness();
  let videoTime = 100;
  const singleTaps = [];
  const streakUpdates = [];
  const commits = [];
  let streakEndedCount = 0;

  const ctrl = createCumulativeSeekController({
    stepSec: 10,
    doubleTapWindowMs: 300,
    streakWindowMs: 750,
    commitDelayMs: 350,
    getCurrentTime: () => videoTime,
    getDuration: () => 2000,
    onSingleTap: (z) => singleTaps.push(z),
    onStreakUpdate: (s) => streakUpdates.push(s),
    onCommitSeek: (c) => {
      commits.push(c);
      videoTime = c.targetTime;
    },
    onStreakEnd: () => {
      streakEndedCount += 1;
    },
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
    nowFn: clock.nowFn,
  });

  // Tap 1 on right -> waits for double-tap
  ctrl.registerTouchTap('right');
  assert.equal(streakUpdates.length, 0);
  assert.equal(commits.length, 0);

  // Tap 2 on right after 140ms -> enters Streak Mode (+10s)
  clock.advanceBy(140);
  ctrl.registerTouchTap('right');
  assert.equal(streakUpdates.length, 1);
  assert.equal(streakUpdates[0].totalDeltaSec, 10);
  assert.equal(streakUpdates[0].targetTime, 110);
  assert.equal(commits.length, 0);

  // Tap 3 (single tap!) after 180ms -> extends streak to +20s
  clock.advanceBy(180);
  ctrl.registerTouchTap('right');
  assert.equal(streakUpdates.length, 2);
  assert.equal(streakUpdates[1].totalDeltaSec, 20);
  assert.equal(streakUpdates[1].targetTime, 120);

  // Tap 4 after 200ms -> extends streak to +30s
  clock.advanceBy(200);
  ctrl.registerTouchTap('right');
  assert.equal(streakUpdates[2].totalDeltaSec, 30);

  // Tap 5 after 190ms -> extends streak to +40s
  clock.advanceBy(190);
  ctrl.registerTouchTap('right');
  assert.equal(streakUpdates[3].totalDeltaSec, 40);
  assert.equal(streakUpdates[3].targetTime, 140);
  assert.equal(commits.length, 0, 'Must not commit while user is still rapidly tapping');

  // Stop tapping -> after 350ms, commit fires ONCE with +40s (targetTime = 140)
  clock.advanceBy(350);
  assert.equal(commits.length, 1);
  assert.equal(commits[0].totalDeltaSec, 40);
  assert.equal(commits[0].targetTime, 140);
  assert.equal(singleTaps.length, 0, 'Rapid taps must never trigger single-tap toggle');

  // After remaining 400ms (total 750ms), streak badge hides without duplicate commit
  clock.advanceBy(450);
  assert.equal(commits.length, 1);
  assert.equal(streakEndedCount, 1);
});

test('REQ-PLAYER-001 & REQ-PLAYER-002: Single tap toggles controls without seeking; switching sides flushes previous streak', () => {
  const clock = createFakeTimerHarness();
  let videoTime = 200;
  const singleTaps = [];
  const commits = [];

  const ctrl = createCumulativeSeekController({
    getCurrentTime: () => videoTime,
    getDuration: () => 1000,
    onSingleTap: (z) => singleTaps.push(z),
    onCommitSeek: (c) => {
      commits.push(c);
      videoTime = c.targetTime;
    },
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
    nowFn: clock.nowFn,
  });

  // 1. Center single tap fires immediately (0ms delay)
  ctrl.registerTouchTap('center');
  assert.deepEqual(singleTaps, ['center']);
  assert.equal(commits.length, 0);

  // 2. Left single tap without 2nd tap fires onSingleTap after 300ms
  ctrl.registerTouchTap('left');
  clock.advanceBy(310);
  assert.deepEqual(singleTaps, ['center', 'left']);
  assert.equal(commits.length, 0);

  // 3. Double-tap right (+10s = 210s), then immediately double-tap left (-10s = 200s)
  ctrl.registerTouchTap('right');
  clock.advanceBy(100);
  ctrl.registerTouchTap('right'); // active right streak (+10s)
  clock.advanceBy(100);
  // User switches to left -> flushes +10s commit immediately!
  ctrl.registerTouchTap('left');
  assert.equal(commits.length, 1);
  assert.equal(commits[0].targetTime, 210);

  clock.advanceBy(100);
  ctrl.registerTouchTap('left'); // double-tap left from 210 -> 200
  clock.advanceBy(360);
  assert.equal(commits.length, 2);
  assert.equal(commits[1].targetTime, 200);
});

test('REQ-PLAYER-003..005: NetflixPlayerOverlay implements Long-Press 2x, Screen Lock, AI-safe userVolume, and iOS Pseudo-Fullscreen', () => {
  const overlaySrc = fs.readFileSync(
    path.join(srcDir, 'components/NetflixPlayerOverlay.jsx'),
    'utf8'
  );

  assert.equal(overlaySrc.includes('nfx-hold-2x-badge'), true, 'Has Long-Press 2x speed badge');
  assert.equal(overlaySrc.includes('nfx-lock-button'), true, 'Has Screen Lock button');
  assert.equal(overlaySrc.includes('nfx-unlock-button'), true, 'Has Screen Unlock pill');
  assert.equal(overlaySrc.includes('isPseudoFullscreen'), true, 'Has iOS Pseudo-Fullscreen fallback');
  assert.equal(overlaySrc.includes('userVolume'), true, 'Decouples userVolume from AI ducking');
});

test('REQ-PLAYER-006: Watch.jsx mounts NetflixPlayerOverlay with playsInline, allowSpeedControl=true, and no native controls', () => {
  const watchSrc = fs.readFileSync(path.join(srcDir, 'pages/Watch.jsx'), 'utf8');
  assert.equal(watchSrc.includes('<NetflixPlayerOverlay'), true);
  assert.equal(watchSrc.includes('allowSpeedControl={true}'), true);
  assert.equal(watchSrc.includes('playsInline'), true);
  assert.equal(watchSrc.includes('<video\n          ref={videoRef}\n          controls'), false);
});

test('REQ-PLAYER-007: Room VideoPlayer mounts NetflixPlayerOverlay with allowSpeedControl=false and playsInline', () => {
  const vpSrc = fs.readFileSync(path.join(srcDir, 'components/VideoPlayer.jsx'), 'utf8');
  const roomSrc = fs.readFileSync(path.join(srcDir, 'pages/Room.jsx'), 'utf8');

  assert.equal(vpSrc.includes('<NetflixPlayerOverlay'), true);
  assert.equal(vpSrc.includes('allowSpeedControl={false}'), true);
  assert.equal(vpSrc.includes('playsInline'), true);
  assert.equal(roomSrc.includes('onNextEpisode={() => handleChangeEpisode(currentEpIndex + 1)}'), true);
});

test('REQ-PIP-001: Dual-Engine PiP supports both W3C Picture-in-Picture and Apple iOS WebKit PresentationMode', async () => {
  // 1. W3C Chrome/Android/Desktop engine
  const w3cDoc = {
    pictureInPictureEnabled: true,
    pictureInPictureElement: null,
    async exitPictureInPicture() {
      this.pictureInPictureElement = null;
    },
  };
  const w3cVideo = {
    readyState: 0,
    disablePictureInPicture: false,
    async requestPictureInPicture() {
      w3cDoc.pictureInPictureElement = this;
    },
  };

  assert.equal(isPipSupported(w3cVideo, w3cDoc), true);
  // Before metadata ready (readyState === 0) -> returns not-ready safely
  const notReadyRes = await toggleVideoPip(w3cVideo, w3cDoc);
  assert.equal(notReadyRes.active, false);
  assert.equal(notReadyRes.reason, 'not-ready');

  w3cVideo.readyState = 2;
  const enterW3c = await toggleVideoPip(w3cVideo, w3cDoc);
  assert.equal(enterW3c.active, true);
  assert.equal(enterW3c.engine, 'w3c');
  assert.equal(isVideoInPip(w3cVideo, w3cDoc), true);

  const exitW3c = await toggleVideoPip(w3cVideo, w3cDoc);
  assert.equal(exitW3c.active, false);
  assert.equal(isVideoInPip(w3cVideo, w3cDoc), false);

  // 2. Apple iPhone Safari WebKit engine (where doc.pictureInPictureEnabled is absent/false)
  const iosDoc = { pictureInPictureEnabled: false, pictureInPictureElement: null };
  const iosVideo = {
    readyState: 3,
    webkitPresentationMode: 'inline',
    webkitSupportsPresentationMode(mode) {
      return mode === 'picture-in-picture';
    },
    webkitSetPresentationMode(mode) {
      this.webkitPresentationMode = mode;
    },
  };

  assert.equal(isPipSupported(iosVideo, iosDoc), true);
  const enterIos = await toggleVideoPip(iosVideo, iosDoc);
  assert.equal(enterIos.active, true);
  assert.equal(enterIos.engine, 'webkit');
  assert.equal(isVideoInPip(iosVideo, iosDoc), true);

  const exitIos = await toggleVideoPip(iosVideo, iosDoc);
  assert.equal(exitIos.active, false);
  assert.equal(iosVideo.webkitPresentationMode, 'inline');
  assert.equal(isVideoInPip(iosVideo, iosDoc), false);

  // Pinch distance helper check
  assert.equal(computeTouchDistance({ clientX: 0, clientY: 0 }, { clientX: 30, clientY: 40 }), 50);
});

test('REQ-PIP-002 & REQ-PIP-003: NetflixPlayerOverlay wires PiP button, active banner, webkitpresentationmodechanged, and MediaSession', () => {
  const overlaySrc = fs.readFileSync(
    path.join(srcDir, 'components/NetflixPlayerOverlay.jsx'),
    'utf8'
  );
  assert.equal(overlaySrc.includes('nfx-pip-button'), true);
  assert.equal(overlaySrc.includes('nfx-pip-active-banner'), true);
  assert.equal(overlaySrc.includes('webkitpresentationmodechanged'), true);
  assert.equal(overlaySrc.includes('navigator.mediaSession'), true);
});

test('REQ-IOS18-001..003: index.html uses viewport-fit=cover, index.css defines Dynamic Island/Home Indicator safe-areas, and player supports 19.5:9 Zoom-to-Fill', () => {
  const htmlSrc = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(srcDir, 'index.css'), 'utf8');
  const overlaySrc = fs.readFileSync(
    path.join(srcDir, 'components/NetflixPlayerOverlay.jsx'),
    'utf8'
  );

  assert.equal(htmlSrc.includes('viewport-fit=cover'), true, 'index.html must enable viewport-fit=cover');
  assert.equal(cssSrc.includes('env(safe-area-inset-bottom'), true, 'index.css must pad safe-area-inset-bottom');
  assert.equal(cssSrc.includes('env(safe-area-inset-left'), true, 'index.css must pad safe-area-inset-left for Dynamic Island');
  assert.equal(cssSrc.includes('-webkit-touch-callout: none'), true, 'index.css must suppress iOS Safari long-press callout');
  assert.equal(overlaySrc.includes('nfx-fit-toggle'), true, 'Overlay must expose 19.5:9 Vừa khung / Tràn viền toggle');
  assert.equal(overlaySrc.includes('handleSurfaceTouchMove'), true, 'Overlay must support 2-finger pinch-to-zoom');
});

test('REQ-MOB-001..006: Mobile inputs prevent iOS auto-zoom (text-base), Room has tap-toggle members list, and WebView fullscreen fallback works', () => {
  const chatSrc = fs.readFileSync(path.join(srcDir, 'components/ChatBox.jsx'), 'utf8');
  const navSrc = fs.readFileSync(path.join(srcDir, 'components/Navbar.jsx'), 'utf8');
  const roomSrc = fs.readFileSync(path.join(srcDir, 'pages/Room.jsx'), 'utf8');
  const loginSrc = fs.readFileSync(path.join(srcDir, 'pages/Login.jsx'), 'utf8');
  const overlaySrc = fs.readFileSync(
    path.join(srcDir, 'components/NetflixPlayerOverlay.jsx'),
    'utf8'
  );

  assert.equal(chatSrc.includes('text-base sm:text-sm'), true, 'ChatBox input uses 16px text-base on mobile');
  assert.equal(navSrc.includes('text-base md:text-sm'), true, 'Navbar input/select uses 16px text-base on mobile');
  assert.equal(navSrc.includes('max-h-[calc(100dvh-68px)] overflow-y-auto'), true, 'Navbar mobile menu scrolls cleanly in landscape');
  assert.equal(roomSrc.includes('room-members-toggle'), true, 'Room eye icon supports touch tap toggle');
  assert.equal(loginSrc.includes('px-6 py-9 sm:p-12 md:p-16'), true, 'Login card uses responsive mobile padding');
  assert.equal(
    overlaySrc.includes('const engaged = Boolean('),
    true,
    'Fullscreen checks document.fullscreenElement so WebViews fall back to Pseudo-Fullscreen'
  );
});

test('REQ-IOS18-004: iOS Native Video Fullscreen (webkitEnterFullscreen) hides browser address bar when requested', () => {
  const overlaySrc = fs.readFileSync(
    path.join(srcDir, 'components/NetflixPlayerOverlay.jsx'),
    'utf8'
  );
  assert.equal(isNativeVideoFullscreenSupported(null), false);
  assert.equal(isNativeVideoFullscreenSupported({}), false);

  let entered = false;
  const iosVideo = {
    webkitSupportsFullscreen: true,
    webkitEnterFullscreen() {
      entered = true;
    },
  };
  assert.equal(isNativeVideoFullscreenSupported(iosVideo), true);
  assert.deepEqual(enterNativeVideoFullscreen(iosVideo), { supported: true });
  assert.equal(entered, true);
  assert.equal(overlaySrc.includes('nfx-ios-native-fs'), true);
  assert.equal(overlaySrc.includes('webkitendfullscreen'), true);
});

test('REQ-PLAYER-003 & REQ-MOB-007: Landscape mobile avoids duplicate 10s seek buttons, speed menu auto-closes on hide, and hold-2x badge uses SVG icon', () => {
  const overlaySrc = fs.readFileSync(
    path.join(srcDir, 'components/NetflixPlayerOverlay.jsx'),
    'utf8'
  );

  // 1. Bottom-left ↺10 / 10↻ buttons only appear at md+ (>= 768px), not sm (>= 640px)
  const bottomLeftStepMatches = overlaySrc.match(/hidden md:inline-flex[\s\S]*?(?:↺10|10↻)/g) || [];
  assert.equal(bottomLeftStepMatches.length, 2, 'Bottom-left ↺10 and 10↻ buttons must be hidden below md');
  assert.equal(
    /hidden sm:inline-flex[\s\S]{0,200}(?:↺10|10↻)/.test(overlaySrc),
    false,
    'Should not render duplicate bottom-left ↺10 / 10↻ at sm breakpoint'
  );

  // 2. Speed menu auto-closes when controls hide
  assert.equal(
    /if \(!controlsVisible\)\s*\{\s*setShowSpeedMenu\(false\);\s*\}/.test(overlaySrc),
    true,
    'Speed menu must auto-close when controlsVisible becomes false'
  );

  // 3. Hold-2x badge uses Vector SVG instead of ⚡ emoji
  const holdBadgeSection = overlaySrc.slice(
    overlaySrc.indexOf('data-testid="nfx-hold-2x-badge"'),
    overlaySrc.indexOf('Tốc độ 2x')
  );
  assert.equal(holdBadgeSection.includes('⚡'), false, 'Hold-2x badge must not use ⚡ emoji');
  assert.equal(holdBadgeSection.includes('<svg'), true, 'Hold-2x badge must use Vector SVG');
});

test('REQ-PLAYER-004: Cursor auto-hides while Screen Lock is active and unlock pill is hidden', () => {
  const overlaySrc = fs.readFileSync(
    path.join(srcDir, 'components/NetflixPlayerOverlay.jsx'),
    'utf8'
  );
  assert.equal(
    overlaySrc.includes('isPlaying && (isLocked ? !showUnlockPill : !controlsVisible)'),
    true,
    'Cursor should hide after unlock pill auto-hides in Screen Lock mode'
  );
});
