import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SEASONAL_THEME_META,
  buildSeasonalCuratedMovies,
  computeNewYearCountdown,
  interleaveMovieBuckets,
  normalizeReactionKind,
  resolveEffectiveSeasonalTheme,
  shouldRenderSeasonalCanvas,
} from '../src/utils/seasonalThemeCore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const srcDir = path.resolve(__dirname, '../src');

test('REQ-THEME-002: resolveEffectiveSeasonalTheme maps Vietnam (UTC+7) holiday windows accurately', () => {
  assert.equal(
    resolveEffectiveSeasonalTheme('auto', new Date('2026-12-16T10:00:00+07:00')),
    'christmas'
  );
  assert.equal(
    resolveEffectiveSeasonalTheme('auto', new Date('2026-12-27T10:00:00+07:00')),
    'none'
  );
  assert.equal(
    resolveEffectiveSeasonalTheme('auto', new Date('2026-12-31T22:30:00+07:00')),
    'new-year'
  );
  assert.equal(
    resolveEffectiveSeasonalTheme('auto', new Date('2027-01-02T09:00:00+07:00')),
    'new-year'
  );
  assert.equal(
    resolveEffectiveSeasonalTheme('auto', new Date('2026-02-17T08:00:00+07:00')),
    'lunar-tet'
  );
  assert.equal(
    resolveEffectiveSeasonalTheme('auto', new Date('2027-02-06T08:00:00+07:00')),
    'lunar-tet'
  );
  assert.equal(
    resolveEffectiveSeasonalTheme('auto', new Date('2027-02-14T20:00:00+07:00')),
    'valentine'
  );
  assert.equal(
    resolveEffectiveSeasonalTheme('auto', new Date('2026-04-30T09:00:00+07:00')),
    'vn-national'
  );
  assert.equal(
    resolveEffectiveSeasonalTheme('auto', new Date('2026-09-02T09:00:00+07:00')),
    'vn-national'
  );
  assert.equal(
    resolveEffectiveSeasonalTheme('auto', new Date('2026-09-25T19:00:00+07:00')),
    'mid-autumn'
  );
  assert.equal(
    resolveEffectiveSeasonalTheme('auto', new Date('2026-10-31T21:00:00+07:00')),
    'halloween'
  );
  assert.equal(
    resolveEffectiveSeasonalTheme('auto', new Date('2026-08-10T12:00:00+07:00')),
    'none'
  );

  // Manual override modes
  assert.equal(
    resolveEffectiveSeasonalTheme('christmas', new Date('2026-08-10T12:00:00+07:00')),
    'christmas'
  );
  assert.equal(
    resolveEffectiveSeasonalTheme('none', new Date('2026-12-24T20:00:00+07:00')),
    'none'
  );
});

test('REQ-THEME-003: shouldRenderSeasonalCanvas strictly disables canvas on /watch, /room, /admin, and none theme', () => {
  assert.equal(shouldRenderSeasonalCanvas('/', 'christmas'), true);
  assert.equal(shouldRenderSeasonalCanvas('/lobby', 'new-year'), true);
  assert.equal(shouldRenderSeasonalCanvas('/movie/mai', 'lunar-tet'), true);
  assert.equal(shouldRenderSeasonalCanvas('/filter', 'christmas'), true);

  // Zero-lag playback & admin exclusions
  assert.equal(shouldRenderSeasonalCanvas('/watch/mai', 'christmas'), false);
  assert.equal(shouldRenderSeasonalCanvas('/room/abc123', 'new-year'), false);
  assert.equal(shouldRenderSeasonalCanvas('/admin', 'lunar-tet'), false);
  assert.equal(shouldRenderSeasonalCanvas('/admin/login', 'christmas'), false);
  assert.equal(shouldRenderSeasonalCanvas('/', 'none'), false);
});

test('REQ-THEME-002: computeNewYearCountdown computes exact time remaining to 00:00 Jan 1 (UTC+7)', () => {
  // 23:58:30 on Dec 31, 2026 (VN time) -> 90 seconds left to 2027
  const eve = computeNewYearCountdown(new Date('2026-12-31T23:58:30+07:00'));
  assert.equal(eve.isNewYearArrived, false);
  assert.equal(eve.targetYear, 2027);
  assert.equal(eve.totalSeconds, 90);
  assert.equal(eve.days, 0);
  assert.equal(eve.hours, 0);
  assert.equal(eve.minutes, 1);
  assert.equal(eve.seconds, 30);

  // 00:05:00 on Jan 1, 2027 (VN time) -> New Year arrived!
  const jan1 = computeNewYearCountdown(new Date('2027-01-01T00:05:00+07:00'));
  assert.equal(jan1.isNewYearArrived, true);
  assert.equal(jan1.targetYear, 2027);
});

test('REQ-THEME-004 & REQ-THEME-005: Zero OS/Unicode holiday emojis anywhere in seasonal UI, ChatBox, or Navbar, and NO toggle button on Navbar', () => {
  const bannedEmojiRegex =
    /[\u{2744}\u{1F384}\u{1F381}\u{2764}\u{1F386}\u{1F338}\u{1F9E7}\u{2728}\u{1F383}\u{1F47B}\u{1F987}\u{1F498}\u{1F3EE}]/u;

  const filesToAudit = [
    'utils/seasonalThemeCore.js',
    'context/SeasonalThemeContext.jsx',
    'components/seasonal/SeasonalIcons.jsx',
    'components/seasonal/SeasonalCanvasOverlay.jsx',
    'components/seasonal/SeasonalEditorialPill.jsx',
    'components/seasonal/SeasonalHeaderGarland.jsx',
    'components/seasonal/SeasonalShowcaseSection.jsx',
    'components/admin/SeasonalThemeTab.jsx',
    'components/ChatBox.jsx',
    'components/Navbar.jsx',
  ];

  for (const rel of filesToAudit) {
    const content = fs.readFileSync(path.join(srcDir, rel), 'utf8');
    assert.equal(
      bannedEmojiRegex.test(content),
      false,
      `File ${rel} must NOT contain cheap Unicode emojis (❄️ 🎄 🎁 ❤️ 🎆 🌸 🧧 ✨)`
    );
  }

  // Verify Navbar has SookSeasonalWordmark + SeasonalHeaderGarland and NO user-facing seasonal toggle button
  const navSrc = fs.readFileSync(path.join(srcDir, 'components/Navbar.jsx'), 'utf8');
  assert.equal(navSrc.includes('<SookSeasonalWordmark'), true, 'Navbar renders SookSeasonalWordmark');
  assert.equal(navSrc.includes('<SeasonalHeaderGarland'), true, 'Navbar renders SeasonalHeaderGarland');
  assert.equal(navSrc.includes('applyThemePayload'), false, 'Navbar must not expose a theme toggle button');

  // Verify ChatBox uses ReactionVectorIcon instead of ❤️
  const chatSrc = fs.readFileSync(path.join(srcDir, 'components/ChatBox.jsx'), 'utf8');
  assert.equal(chatSrc.includes('<ReactionVectorIcon'), true, 'ChatBox renders custom ReactionVectorIcon');
});

test('REQ-THEME-004, REQ-THEME-005 & REQ-THEME-008: Evergreen Classics Pool includes Home Alone, interleaves diverse franchises, and puts Admin Pinned Movies #1', () => {
  assert.equal(
    SEASONAL_THEME_META.christmas.apiSearchQueries.includes('home alone'),
    true,
    'Christmas Evergreen Classics Pool must query Home Alone'
  );

  const interleaved = interleaveMovieBuckets([
    [{ slug: 'home-alone-1' }, { slug: 'home-alone-2' }],
    [{ slug: 'the-grinch' }],
    [{ slug: 'klaus' }],
  ]);
  assert.deepEqual(
    interleaved.map((m) => m.slug),
    ['home-alone-1', 'the-grinch', 'klaus', 'home-alone-2'],
    'Round-robin interleaving showcases diverse holiday franchises up front'
  );

  const sampleRows = [
    {
      isAdminPinned: true,
      items: [{ slug: 'admin-pinned-1', name: 'Phim Admin Ghim Số 1' }],
    },
    {
      isDedicatedSeasonal: true,
      items: [{ slug: 'home-alone-1', name: 'Ở Nhà Một Mình' }],
    },
    {
      items: [
        { slug: 'action-1', name: 'Điệp Viên Bóng Đêm', category: [{ slug: 'hanh-dong' }] },
        { slug: 'xmas-1', name: 'Đêm Giáng Sinh Diệu Kỳ', category: [{ slug: 'gia-dinh' }] },
      ],
    },
  ];

  const curated = buildSeasonalCuratedMovies(sampleRows, 'christmas', 10);
  assert.equal(curated[0].slug, 'admin-pinned-1', 'Admin pinned movie ranks #1');
  assert.equal(curated[1].slug, 'home-alone-1', 'Evergreen Classic ranks #2');
  assert.equal(curated[2].slug, 'xmas-1', 'Keyword match ranks #3');

  assert.equal(normalizeReactionKind({ kind: 'blossom' }), 'blossom');
  assert.equal(normalizeReactionKind({ kind: 'pumpkin' }), 'pumpkin');
  assert.equal(normalizeReactionKind({ kind: 'double-heart' }), 'double-heart');
  assert.equal(normalizeReactionKind('unknown_payload'), 'heart');
  assert.equal(SEASONAL_THEME_META.christmas.reactions.length, 3);
  assert.equal(SEASONAL_THEME_META.halloween.reactions.length, 3);
});

test('REQ-THEME-004 (Responsive): Garland preserves 1:1 bulb aspect ratio on mobile, SOOK uses em scaling, and Showcase avoids double padding', () => {
  const garlandSrc = fs.readFileSync(
    path.join(srcDir, 'components/seasonal/SeasonalHeaderGarland.jsx'),
    'utf8'
  );
  const iconsSrc = fs.readFileSync(
    path.join(srcDir, 'components/seasonal/SeasonalIcons.jsx'),
    'utf8'
  );
  const pillSrc = fs.readFileSync(
    path.join(srcDir, 'components/seasonal/SeasonalEditorialPill.jsx'),
    'utf8'
  );
  const showcaseSrc = fs.readFileSync(
    path.join(srcDir, 'components/seasonal/SeasonalShowcaseSection.jsx'),
    'utf8'
  );
  const adminTabsSrc = fs.readFileSync(
    path.join(srcDir, 'components/admin/AdminTabs.jsx'),
    'utf8'
  );

  // Never squish 1440px string lights with preserveAspectRatio="none" on 375px phones
  assert.equal(garlandSrc.includes('preserveAspectRatio="none"'), false);
  assert.equal(garlandSrc.includes('preserveAspectRatio="xMidYMin slice"'), true);

  // SOOK wordmark accessories use font-relative 'em' units
  assert.equal(iconsSrc.includes('w-[0.94em]'), true);

  // Mobile Hero pill hides secondary English badge & '|' pipe below sm breakpoint
  assert.equal(pillSrc.includes('hidden sm:inline'), true);

  // Showcase aligns header to MovieCarousel's internal px-4 md:px-6 without outer horizontal p-4
  assert.equal(showcaseSrc.includes('px-4 md:px-6'), true);

  // AdminTabs supports horizontal swipe on narrow mobile viewports
  assert.equal(adminTabsSrc.includes('overflow-x-auto'), true);

  // Hero sections on Home & MovieDetail must enforce flex top clearance (pt-28 md:pt-32) instead of unbounded upward absolute bottom-1/4
  const homeSrc = fs.readFileSync(path.join(srcDir, 'pages/Home.jsx'), 'utf8');
  const detailSrc = fs.readFileSync(path.join(srcDir, 'pages/MovieDetail.jsx'), 'utf8');
  assert.equal(homeSrc.includes('pt-28 md:pt-32'), true, 'Home Hero enforces top ceiling below Navbar & Garland');
  assert.equal(homeSrc.includes('md:bottom-1/4'), false, 'Home Hero must not grow upward into SOOK logo');
  assert.equal(detailSrc.includes('pt-28 md:pt-32'), true, 'MovieDetail Hero enforces top ceiling below Navbar & Garland');
  assert.equal(detailSrc.includes('md:bottom-1/4'), false, 'MovieDetail Hero must not grow upward into SOOK logo');
});
