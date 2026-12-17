import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isAdSegmentUri, stripHlsAds, createAdFreeHlsConfig } from '../src/utils/hlsAdFilter.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.resolve(__dirname, '../src');

test('REQ-HLS-AD-001: isAdSegmentUri detects KKPhim convertv9, convertv9i999, and /v9/.../segment_ ad patterns', () => {
  assert.equal(isAdSegmentUri('convertv9/6vAqaq0Y.ts'), true);
  assert.equal(isAdSegmentUri('convertv9i999/25dlam9h.ts'), true);
  assert.equal(isAdSegmentUri('/v9/d3b54219ece57fa7c8af6d2076384ce0/segment_0001.ts'), true);
  assert.equal(isAdSegmentUri('IwRVVDyV.ts'), false);
  assert.equal(isAdSegmentUri('3500kb/hls/index.m3u8'), false);
  assert.equal(isAdSegmentUri('#EXT-X-DISCONTINUITY'), false);
});

test('REQ-HLS-AD-001: stripHlsAds removes both pre-roll convertv9 and mid-roll /v9/segment_ blocks cleanly', () => {
  const samplePlaylist = [
    '#EXTM3U',
    '#EXT-X-VERSION:3',
    '#EXT-X-TARGETDURATION:7',
    '#EXT-X-MEDIA-SEQUENCE:0',
    '#EXTINF:3.367,',
    'IwRVVDyV.ts',
    '#EXT-X-DISCONTINUITY',
    '#EXTINF:5.333,',
    'convertv9/6vAqaq0Y.ts',
    '#EXT-X-DISCONTINUITY',
    '#EXT-X-DISCONTINUITY',
    '#EXTINF:3.767,',
    'convertv9/lHWrmiZK.ts',
    '#EXT-X-DISCONTINUITY',
    '#EXTINF:3.4,',
    'jKmnTNSo.ts',
    '#EXTINF:5.267,',
    'UrmcNWVf.ts',
    '#EXT-X-DISCONTINUITY',
    '#EXT-X-KEY:METHOD=NONE',
    '#EXTINF:5.833,',
    '/v9/d3b54219ece57fa7c8af6d2076384ce0/segment_0001.ts',
    '#EXTINF:2.733,',
    '/v9/d3b54219ece57fa7c8af6d2076384ce0/segment_0002.ts',
    '#EXT-X-DISCONTINUITY',
    '#EXTINF:5.833,',
    'rKmeFcKf.ts',
    '#EXT-X-ENDLIST',
  ].join('\n');

  const result = stripHlsAds(samplePlaylist);
  assert.equal(result.removedSegments, 4);
  assert.equal(result.removedDurationSec, 17.666);
  assert.equal(result.text.includes('convertv9/'), false);
  assert.equal(result.text.includes('/v9/d3b54219ece57fa7c8af6d2076384ce0/'), false);
  assert.equal(result.text.includes('#EXT-X-KEY:METHOD=NONE'), false);
  // Giữ lại đúng 1 #EXT-X-DISCONTINUITY tại mỗi điểm nối giữa các đoạn phim (tránh lệch Audio/Video PTS sau ad)
  const discMatches = result.text.match(/#EXT-X-DISCONTINUITY/g) || [];
  assert.equal(discMatches.length, 2);
  assert.equal(result.text.includes('IwRVVDyV.ts'), true);
  assert.equal(result.text.includes('jKmnTNSo.ts'), true);
  assert.equal(result.text.includes('UrmcNWVf.ts'), true);
  assert.equal(result.text.includes('rKmeFcKf.ts'), true);
  assert.equal(result.text.endsWith('#EXT-X-ENDLIST'), true);

  // Pre-roll thuần ở đầu playlist (trước đó chỉ có header #EXTM3U) KHÔNG chèn #EXT-X-DISCONTINUITY thừa
  const prerollOnly = [
    '#EXTM3U',
    '#EXT-X-VERSION:3',
    '#EXT-X-DISCONTINUITY',
    '#EXTINF:5.0,',
    'convertv9/preroll.ts',
    '#EXT-X-DISCONTINUITY',
    '#EXTINF:4.0,',
    'main_001.ts',
    '#EXT-X-ENDLIST',
  ].join('\n');
  const prerollRes = stripHlsAds(prerollOnly);
  assert.equal(prerollRes.removedSegments, 1);
  assert.equal(prerollRes.text.includes('#EXT-X-DISCONTINUITY'), false);
  assert.equal(prerollRes.text.includes('main_001.ts'), true);
});

test('REQ-HLS-AD-002: stripHlsAds preserves Master playlists and non-ad DISCONTINUITY blocks', () => {
  const masterPlaylist = [
    '#EXTM3U',
    '#EXT-X-STREAM-INF:BANDWIDTH=3500000,RESOLUTION=1920x1080',
    '3500kb/hls/index.m3u8',
  ].join('\n');
  assert.equal(stripHlsAds(masterPlaylist).text, masterPlaylist);

  const legitDiscontinuity = [
    '#EXTM3U',
    '#EXTINF:4.0,',
    'part1_001.ts',
    '#EXT-X-DISCONTINUITY',
    '#EXTINF:4.0,',
    'part2_001.ts',
    '#EXT-X-ENDLIST',
  ].join('\n');
  const cleanRes = stripHlsAds(legitDiscontinuity);
  assert.equal(cleanRes.removedSegments, 0);
  assert.equal(cleanRes.text, legitDiscontinuity);
});

test('REQ-HLS-AD-003: stripHlsAds processes 3,000+ line playlist in < 15ms and integrates into Watch.jsx & VideoPlayer.jsx', () => {
  const lines = ['#EXTM3U', '#EXT-X-VERSION:3', '#EXT-X-TARGETDURATION:6'];
  for (let i = 0; i < 1500; i++) {
    lines.push('#EXTINF:3.5,', `seg_${i}.ts`);
  }
  lines.splice(100, 0, '#EXT-X-DISCONTINUITY', '#EXTINF:5.0,', 'convertv9/ad_1.ts', '#EXT-X-DISCONTINUITY');
  lines.push('#EXT-X-ENDLIST');
  const bigPlaylist = lines.join('\n');

  const t0 = performance.now();
  const res = stripHlsAds(bigPlaylist);
  const elapsedMs = performance.now() - t0;

  assert.equal(res.removedSegments, 1);
  assert.equal(elapsedMs < 15, true, `Expected < 15ms, got ${elapsedMs.toFixed(2)}ms`);

  class FakeBaseLoader {
    load(context, config, callbacks) {
      callbacks.onSuccess(
        {
          url: context.url,
          data: '#EXTM3U\n#EXTINF:4.0,\na.ts\n#EXT-X-DISCONTINUITY\n#EXTINF:5.0,\nconvertv9/ad.ts\n#EXT-X-DISCONTINUITY\n#EXTINF:4.0,\nb.ts\n#EXT-X-ENDLIST',
        },
        {},
        context,
        null
      );
    }
  }
  const hlsConfig = createAdFreeHlsConfig({ DefaultConfig: { loader: FakeBaseLoader } });
  const loader = new hlsConfig.pLoader({});
  let loadedData = '';
  loader.load(
    { type: 'level', url: 'https://cdn.example/3500kb/hls/index.m3u8' },
    {},
    {
      onSuccess: (resp) => {
        loadedData = resp.data;
      },
    }
  );
  assert.equal(loadedData.includes('convertv9/ad.ts'), false);
  assert.equal(loadedData.includes('a.ts') && loadedData.includes('b.ts'), true);

  const watchSrc = fs.readFileSync(path.join(srcDir, 'pages/Watch.jsx'), 'utf8');
  const playerSrc = fs.readFileSync(path.join(srcDir, 'components/VideoPlayer.jsx'), 'utf8');
  assert.equal(watchSrc.includes('new Hls(createAdFreeHlsConfig(Hls))'), true);
  assert.equal(playerSrc.includes('new Hls(createAdFreeHlsConfig(Hls))'), true);
});

test('REQ-HLS-AD-004 & REQ-HLS-AD-005: stripHlsAds restores inherited #EXT-X-KEY across dropped ad blocks and configures AV sync parameters', () => {
  // Trường hợp segment 1 dùng AES-128, quảng cáo đặt METHOD=NONE, segment 2 không mã hóa nhưng không ghi lại METHOD=NONE
  const encryptedThenClear = [
    '#EXTM3U',
    '#EXT-X-KEY:METHOD=AES-128,URI="https://cdn.example/key.bin"',
    '#EXTINF:4.0,',
    'part1.ts',
    '#EXT-X-DISCONTINUITY',
    '#EXT-X-KEY:METHOD=NONE',
    '#EXTINF:5.0,',
    'convertv9/ad_1.ts',
    '#EXT-X-DISCONTINUITY',
    '#EXTINF:4.0,',
    'part2_clear.ts',
    '#EXT-X-ENDLIST',
  ].join('\n');

  const keyRes = stripHlsAds(encryptedThenClear);
  assert.equal(keyRes.removedSegments, 1);
  assert.equal(keyRes.text.includes('convertv9/ad_1.ts'), false);
  // Sau điểm nối DISCONTINUITY phải có #EXT-X-KEY:METHOD=NONE để không dùng nhầm key AES-128 của part1 cho part2_clear
  const lines = keyRes.text.split('\n');
  const discIdx = lines.indexOf('#EXT-X-DISCONTINUITY');
  assert.equal(discIdx > 0, true);
  assert.equal(lines[discIdx + 1], '#EXT-X-KEY:METHOD=NONE');

  class FakeLoader {}
  const cfg = createAdFreeHlsConfig({ DefaultConfig: { loader: FakeLoader } });
  assert.equal(typeof cfg.pLoader, 'function');
  assert.equal(cfg.maxAudioFramesDrift, 1);
  assert.equal(cfg.maxBufferHole, 0.5);
  assert.equal(cfg.nudgeOffset, 0.1);
  assert.equal(cfg.nudgeMaxRetry, 5);
});
