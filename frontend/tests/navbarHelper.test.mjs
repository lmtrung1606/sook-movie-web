import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DETAIL_PAGE_SELECT_PLACEHOLDER,
  parseFilterOptionValue,
  buildHomeFilterUrl,
  resolveNavbarSelectValue,
} from '../src/utils/navbarHelper.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe('Shared Netflix Navbar Routing & Filter Helpers (REQ-UI-NFX-004)', () => {
  it('[REQ-UI-NFX-004] uses hidden Trang Chủ placeholder on /movie/:slug so selecting Trang Chủ or any Category triggers navigation back to Home', () => {
    const detailVal = resolveNavbarSelectValue({
      isHomePage: false,
      currentFilter: { type: 'home', slug: 'home', name: 'Trang Chủ' },
    });
    assert.equal(detailVal, DETAIL_PAGE_SELECT_PLACEHOLDER);

    const homeVal = resolveNavbarSelectValue({
      isHomePage: true,
      currentFilter: { type: 'the-loai', slug: 'hanh-dong', name: 'Hành Động' },
    });
    assert.equal(homeVal, 'the-loai|hanh-dong|Hành Động');
  });

  it('[REQ-UI-NFX-004] parses dropdown values and builds exact Home query URLs matching Home.jsx useSearchParams', () => {
    const parsed = parseFilterOptionValue('danh-sach|phim-thuyet-minh|Phim Thuyết Minh');
    assert.deepEqual(parsed, {
      type: 'danh-sach',
      slug: 'phim-thuyet-minh',
      name: 'Phim Thuyết Minh',
    });

    const url = buildHomeFilterUrl({ ...parsed, page: '1' });
    const sp = new URLSearchParams(url.slice(2));
    assert.equal(sp.get('type'), 'danh-sach');
    assert.equal(sp.get('slug'), 'phim-thuyet-minh');
    assert.equal(sp.get('name'), 'Phim Thuyết Minh');
    assert.equal(sp.get('page'), '1');

    assert.equal(parseFilterOptionValue(DETAIL_PAGE_SELECT_PLACEHOLDER), null);
  });

  it('[REQ-UI-NFX-005] Lobby.jsx uses Netflix Obsidian Cinema design, vector SVGs (no cartoon clapperboard emoji), shimmer skeletons, and preserves realtime lobby socket sync', () => {
    const lobbySrc = fs.readFileSync(
      path.join(__dirname, '../src/pages/Lobby.jsx'),
      'utf8'
    );
    assert.equal(lobbySrc.includes('🎬'), false, 'Must replace cartoon clapperboard emoji with vector SVG');
    assert.ok(lobbySrc.includes('skeleton-shimmer'), 'Must render Netflix skeleton shimmer while loading');
    assert.ok(lobbySrc.includes("socket.emit('join-lobby')"), 'Must preserve join-lobby socket subscription');
    assert.ok(lobbySrc.includes("socket.on('lobby-updated'"), 'Must preserve realtime lobby-updated handler');
    assert.ok(lobbySrc.includes('handleClearSearch'), 'Must support 1-click search filter reset');
  });

  it('[REQ-UI-NFX-004 & REQ-MOB-001] Navbar search auto-suggest flows in-drawer on mobile (relative md:absolute) without overflow clipping or premature onPointerDown navigation', () => {
    const navSrc = fs.readFileSync(
      path.join(__dirname, '../src/components/Navbar.jsx'),
      'utf8'
    );
    assert.ok(
      navSrc.includes('relative md:absolute md:top-full'),
      'Mobile suggestions must stay in normal flow inside mobile drawer and float absolute on md+'
    );
    assert.ok(
      navSrc.includes('searchContainerRef'),
      'Must dismiss suggestions via outside-click ref instead of premature 200ms onBlur'
    );
    assert.equal(
      navSrc.includes('onPointerDown={(e) => {'),
      false,
      'Must use standard onClick on suggestion items so mobile touch scrolling does not accidentally navigate'
    );
  });
});
