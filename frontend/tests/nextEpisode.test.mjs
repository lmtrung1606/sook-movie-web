import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatEpisodeLabel,
  getNextPlayableEpisode,
  shouldShowNextEpisode,
} from '../src/utils/nextEpisode.js';

test('REQ-NEXT-001: a valid credits marker takes priority over the 30-second fallback', () => {
  assert.equal(shouldShowNextEpisode(89, 120, { creditsStart: 90 }), false);
  assert.equal(shouldShowNextEpisode(90, 120, { creditsStart: 90 }), true);
  assert.equal(shouldShowNextEpisode(90, 120, { credits_start: '100' }), false);
  assert.equal(shouldShowNextEpisode(100, 120, { credits_start: '100' }), true);
  assert.equal(shouldShowNextEpisode(80, 120, { creditsStart: 80 }), true);
  assert.equal(shouldShowNextEpisode(120, 120, { creditsStart: 80 }), false);
});

test('REQ-NEXT-002: missing or invalid markers fall back to the last 30 seconds', () => {
  for (const creditsStart of [undefined, null, ' ', 'abc', false, -1, 120, Infinity]) {
    assert.equal(shouldShowNextEpisode(89.99, 120, { creditsStart }), false);
    assert.equal(shouldShowNextEpisode(90, 120, { creditsStart }), true);
  }
  for (const duration of [0, NaN, Infinity]) {
    assert.equal(shouldShowNextEpisode(0, duration), false);
  }
  assert.equal(shouldShowNextEpisode(0, 20), true);
});

test('REQ-NEXT-003: only a playable following episode qualifies, excluding films', () => {
  const episodes = [{ link_m3u8: 'first.m3u8' }, { link_m3u8: 'second.m3u8' }];
  assert.equal(getNextPlayableEpisode('series', episodes, 0), episodes[1]);
  assert.equal(getNextPlayableEpisode('series', episodes, 1), null);
  assert.equal(getNextPlayableEpisode('single', episodes, 0), null);
  assert.equal(getNextPlayableEpisode('series', [episodes[0], { name: '02' }], 0), null);
});

test('REQ-NEXT-004: a numeric or already-prefixed episode name receives one label', () => {
  assert.equal(formatEpisodeLabel('02'), 'Tập 02');
  assert.equal(formatEpisodeLabel(' Tập 02 '), 'Tập 02');
  assert.equal(formatEpisodeLabel('TẬP 02'), 'TẬP 02');
  assert.equal(formatEpisodeLabel(''), 'Tập tiếp theo');
});
