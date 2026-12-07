import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DETAIL_PAGE_SELECT_PLACEHOLDER,
  parseFilterOptionValue,
  buildHomeFilterUrl,
  resolveNavbarSelectValue,
} from '../src/utils/navbarHelper.js';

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
});
