import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  normalizeWatchHistoryItem,
  mergeWatchHistory,
} from '../src/utils/watchHistoryHelper.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const srcDir = path.resolve(__dirname, '../src');

test('REQ-ROOM-015: VideoPlayer guards empty url, avoids react-player v2 crashes, and prevents 0:00 reset on late join', () => {
  const videoPlayerSrc = fs.readFileSync(path.join(srcDir, 'components/VideoPlayer.jsx'), 'utf8');

  // Must NOT pass invalid v2 event props to ReactPlayer v3 / HTMLVideoElement
  assert.equal(videoPlayerSrc.includes('onBuffer='), false, 'Should not use legacy v2 onBuffer prop');
  assert.equal(videoPlayerSrc.includes('onBufferEnd='), false, 'Should not use legacy v2 onBufferEnd prop');
  assert.equal(videoPlayerSrc.includes('onSeek='), false, 'Should not use legacy v2 onSeek prop');

  // Must handle autoplayBlocked catch-up without emitting play(0)
  assert.equal(
    videoPlayerSrc.includes('autoplayBlockedRef.current && remoteSyncRef.current?.isPlaying'),
    true,
    'Should catch up locally when recovering from blocked autoplay'
  );
  assert.equal(
    videoPlayerSrc.includes('!hasUrl'),
    true,
    'Should guard against empty url before mounting media element'
  );
});

test('REQ-ROOM-016 & REQ-ROOM-017: Room resolves short URL movie slug and passes chatHistory to ChatBox', () => {
  const roomSrc = fs.readFileSync(path.join(srcDir, 'pages/Room.jsx'), 'utf8');
  const chatBoxSrc = fs.readFileSync(path.join(srcDir, 'components/ChatBox.jsx'), 'utf8');

  assert.equal(roomSrc.includes('response.movie?.slug'), true, 'Room should fallback to response.movie.slug');
  assert.equal(roomSrc.includes('initialMessages={initialChatMessages}'), true, 'Room should pass initialChatMessages');
  assert.equal(chatBoxSrc.includes('m.senderUsername === user.username'), true, 'ChatBox should compute isMe from senderUsername');
});

test('REQ-ROOM-018: MovieDetail modal displays max 5 users per room', () => {
  const detailSrc = fs.readFileSync(path.join(srcDir, 'pages/MovieDetail.jsx'), 'utf8');
  assert.equal(detailSrc.includes('Tối đa 5 người trong 1 phòng'), true);
  assert.equal(detailSrc.includes('Tối đa 3 người trong 1 phòng'), false);
});

test('REQ-AUTH-013: watchHistoryHelper normalizes DB { time, duration } into { currentTime, time, duration } for MovieCarousel progress bar', () => {
  const dbOnlyItem = normalizeWatchHistoryItem({
    slug: 'luu-thuy-dieu-dieu',
    name: 'Lưu Thủy Điều Điều',
    episodeIndex: 1,
    episodeName: 'Tập 02',
    time: 660,
    duration: 2640,
    updatedAt: '2026-12-06T12:00:00.000Z',
  });
  assert.equal(dbOnlyItem.currentTime, 660);
  assert.equal(dbOnlyItem.time, 660);
  assert.equal(dbOnlyItem.duration, 2640);
  assert.equal(dbOnlyItem.episodeName, 'Tập 02');

  const merged = mergeWatchHistory(
    [
      {
        slug: 'phim-a',
        name: 'Phim A',
        episodeIndex: 0,
        time: 500,
        duration: 2000,
        updatedAt: '2026-12-06T12:05:00.000Z',
      },
    ],
    [
      {
        slug: 'phim-a',
        name: 'Phim A',
        episodeIndex: 0,
        currentTime: 300,
        duration: 2000,
        updatedAt: new Date('2026-12-06T12:00:00.000Z').getTime(),
      },
    ]
  );
  assert.equal(merged.length, 1);
  assert.equal(merged[0].currentTime, 500);
  assert.equal(merged[0].duration, 2000);
});

test('REQ-AUTH-014 & REQ-AUTH-015: AuthContext exposes removeWatchHistoryItem and Room.jsx syncs watch history', () => {
  const authSrc = fs.readFileSync(path.join(srcDir, 'context/AuthContext.jsx'), 'utf8');
  const roomSrc = fs.readFileSync(path.join(srcDir, 'pages/Room.jsx'), 'utf8');
  const carouselSrc = fs.readFileSync(path.join(srcDir, 'components/MovieCarousel.jsx'), 'utf8');

  assert.equal(authSrc.includes('removeWatchHistoryItem'), true);
  assert.equal(roomSrc.includes('syncRemoteRoomHistory'), true);
  assert.equal(carouselSrc.includes('movie.currentTime ?? movie.time'), true);
});

test('REQ-AUTH-016 & REQ-SOLO-001: AuthContext reconciles /api/auth/me on mount + storage sync, and Watch.jsx handles reconnect & idle solo release', () => {
  const authSrc = fs.readFileSync(path.join(srcDir, 'context/AuthContext.jsx'), 'utf8');
  const watchSrc = fs.readFileSync(path.join(srcDir, 'pages/Watch.jsx'), 'utf8');

  assert.equal(
    authSrc.includes("window.addEventListener('storage', handleStorageChange)"),
    true,
    'AuthContext should sync multi-tab login/logout via storage event'
  );
  assert.equal(
    authSrc.includes("if (user) {\n      // Verify user existence"),
    false,
    'AuthContext should reconcile /api/auth/me even when localStorage user is initially null'
  );
  assert.equal(
    watchSrc.includes("socket.on('connect', emitJoinSolo)"),
    true,
    'Watch.jsx should re-emit join-solo-watch upon socket reconnect'
  );
  assert.equal(
    watchSrc.includes("socket.emit('leave-solo-watch')"),
    true,
    'Watch.jsx should emit leave-solo-watch on ended / 15m paused hidden idle'
  );
});
