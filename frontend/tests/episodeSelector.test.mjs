import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildEpisodeRanges,
  findRangeIdForEpisode,
  filterAndSortEpisodes,
} from '../src/utils/episodeSelectorCore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const srcDir = path.resolve(__dirname, '../src');

const makeEpisodes = (count) =>
  Array.from({ length: count }, (_, idx) => ({
    name: `Tập ${String(idx + 1).padStart(2, '0')}`,
    slug: `tap-${idx + 1}`,
    link_m3u8: `https://example.com/${idx + 1}.m3u8`,
  }));

test('REQ-EP-001: buildEpisodeRanges splits 125 episodes into 50-ep chunks and finds active range for currentEpIndex', () => {
  const rangesAsc = buildEpisodeRanges(125, 50, 'asc');
  assert.equal(rangesAsc.length, 3);
  assert.deepEqual(
    rangesAsc.map((r) => r.label),
    ['1–50', '51–100', '101–125']
  );

  assert.equal(findRangeIdForEpisode(rangesAsc, 0), '0-49');
  assert.equal(findRangeIdForEpisode(rangesAsc, 74), '50-99');
  assert.equal(findRangeIdForEpisode(rangesAsc, 124), '100-124');

  const rangesDesc = buildEpisodeRanges(125, 50, 'desc');
  assert.deepEqual(
    rangesDesc.map((r) => r.label),
    ['101–125', '51–100', '1–50']
  );
});

test('REQ-EP-002 & REQ-EP-003: filterAndSortEpisodes slices by activeRange, searches across all episodes by number/name, and preserves originalIndex on desc sort', () => {
  const episodes = makeEpisodes(125);

  // Slice theo cụm 51-100
  const rangesAsc = buildEpisodeRanges(125, 50, 'asc');
  const sliceMid = filterAndSortEpisodes(episodes, {
    query: '',
    sortOrder: 'asc',
    activeRange: rangesAsc[1],
  });
  assert.equal(sliceMid.length, 50);
  assert.equal(sliceMid[0].originalIndex, 50);
  assert.equal(sliceMid[49].originalIndex, 99);

  // Tìm tập 120 (nằm ngoài cụm hiện tại) vẫn ra đúng originalIndex = 119
  const found120 = filterAndSortEpisodes(episodes, {
    query: '120',
    sortOrder: 'asc',
    activeRange: rangesAsc[0],
  });
  assert.equal(found120.length, 1);
  assert.equal(found120[0].originalIndex, 119);
  assert.equal(found120[0].ep.name, 'Tập 120');

  // Tìm không dấu "tap 5" vẫn khớp "Tập 05" / "Tập 50"...
  const foundAccentless = filterAndSortEpisodes(episodes, {
    query: 'tap 125',
    sortOrder: 'asc',
    activeRange: rangesAsc[0],
  });
  assert.equal(foundAccentless.length, 1);
  assert.equal(foundAccentless[0].originalIndex, 124);

  // Đảo chiều desc trên cụm cuối 101-125: tập 125 (index 124) lên đầu
  const rangesDesc = buildEpisodeRanges(125, 50, 'desc');
  const sliceDesc = filterAndSortEpisodes(episodes, {
    query: '',
    sortOrder: 'desc',
    activeRange: rangesDesc[0],
  });
  assert.equal(sliceDesc.length, 25);
  assert.equal(sliceDesc[0].originalIndex, 124);
  assert.equal(sliceDesc[24].originalIndex, 100);
});

test('REQ-EP-003 & REQ-EP-004: EpisodeSelector uses text-base mobile input and is shared by both Watch.jsx and Room.jsx', () => {
  const selectorSrc = fs.readFileSync(path.join(srcDir, 'components/EpisodeSelector.jsx'), 'utf8');
  const watchSrc = fs.readFileSync(path.join(srcDir, 'pages/Watch.jsx'), 'utf8');
  const roomSrc = fs.readFileSync(path.join(srcDir, 'pages/Room.jsx'), 'utf8');

  assert.equal(selectorSrc.includes('text-base md:text-sm'), true, 'Search input must prevent iOS auto-zoom');
  assert.equal(selectorSrc.includes('episode-range-tabs'), true);
  assert.equal(selectorSrc.includes('episode-sort-toggle'), true);
  assert.equal(watchSrc.includes('<EpisodeSelector'), true, 'Watch.jsx must mount shared EpisodeSelector');
  assert.equal(roomSrc.includes('<EpisodeSelector'), true, 'Room.jsx must mount shared EpisodeSelector');
});
