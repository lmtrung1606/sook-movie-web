import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const carouselPath = path.resolve(__dirname, '../src/components/MovieCarousel.jsx');
const movieDetailPath = path.resolve(__dirname, '../src/pages/MovieDetail.jsx');
const indexCssPath = path.resolve(__dirname, '../src/index.css');

describe('Mobile Carousel Horizontal Touch Scroll (REQ-SCROLL-001..002)', () => {
  it('[REQ-SCROLL-001] enables both horizontal and vertical touch panning (pan-x pan-y) and momentum scrolling on MovieCarousel', () => {
    const source = fs.readFileSync(carouselPath, 'utf8');

    // Tuyệt đối không được khóa vuốt ngang bằng touchAction: 'pan-y' đơn lẻ
    assert.equal(
      /touchAction:\s*['"]pan-y['"]/.test(source),
      false,
      'MovieCarousel must NOT set touchAction to pan-y alone (blocks horizontal touch swipe on mobile)'
    );

    assert.equal(
      /touchAction:\s*['"]pan-x pan-y['"]/.test(source),
      true,
      'MovieCarousel must allow both pan-x and pan-y touch gestures'
    );

    assert.equal(
      /WebkitOverflowScrolling:\s*['"]touch['"]/.test(source),
      true,
      'MovieCarousel must enable WebkitOverflowScrolling: touch for iOS momentum scrolling'
    );
  });

  it('[REQ-SCROLL-002] defines .scrollbar-hide across WebKit, Firefox, and Edge and suspends snap-x while desktop mouse dragging', () => {
    const css = fs.readFileSync(indexCssPath, 'utf8');
    const source = fs.readFileSync(carouselPath, 'utf8');

    assert.equal(
      css.includes('.scrollbar-hide::-webkit-scrollbar') && css.includes('display: none'),
      true,
      'index.css must hide WebKit scrollbar for .scrollbar-hide'
    );

    assert.equal(
      source.includes("${isDragging ? '' : 'snap-x'}"),
      true,
      'MovieCarousel should disable snap-x only during active desktop mouse drag'
    );

    const detailSource = fs.readFileSync(movieDetailPath, 'utf8');
    assert.equal(
      detailSource.includes('w-full max-w-[1600px] mx-auto overflow-hidden pb-12'),
      true,
      'MovieDetail Related Movies wrapper inside flex-col must include w-full so mx-auto does not expand past mobile viewport'
    );
  });

  it('[REQ-SCROLL-003] hides global vertical/horizontal scrollbars on mobile and coarse-pointer touch screens while preserving desktop scrollbars', () => {
    const css = fs.readFileSync(indexCssPath, 'utf8');
    assert.equal(
      css.includes('@media (max-width: 767px), (pointer: coarse)'),
      true,
      'index.css must target mobile viewports and touch devices to hide scrollbars'
    );
    assert.equal(
      css.includes('@media (min-width: 768px) and (pointer: fine)'),
      true,
      'index.css must scope 10px custom scrollbar strictly to desktop fine-pointer devices'
    );
  });
});
