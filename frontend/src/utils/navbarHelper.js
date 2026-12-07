/**
 * Bộ hàm định tuyến & xử lý trạng thái cho thanh điều hướng dùng chung <Navbar />
 * Đảm bảo mọi thao tác từ Trang Poster Phim (/movie/:slug) hoạt động đồng nhất 100% như ở Trang Chủ (/)
 * Refs: REQ-UI-NFX-004
 */

export const DETAIL_PAGE_SELECT_PLACEHOLDER = '__detail_page__';

export const parseFilterOptionValue = (rawValue) => {
  if (!rawValue || typeof rawValue !== 'string' || rawValue === DETAIL_PAGE_SELECT_PLACEHOLDER) {
    return null;
  }
  const parts = rawValue.split('|');
  if (parts.length < 3) return null;
  const [type, slug, ...nameParts] = parts;
  const name = nameParts.join('|');
  if (!type || !slug || !name) return null;
  return { type, slug, name };
};

export const buildHomeFilterParams = ({
  type = 'home',
  slug = 'home',
  name = 'Trang Chủ',
  page = '1',
} = {}) => ({
  type,
  slug,
  name,
  page: String(page || '1'),
});

export const buildHomeFilterUrl = (filterObj) => {
  const params = new URLSearchParams(buildHomeFilterParams(filterObj));
  return `/?${params.toString()}`;
};

export const resolveNavbarSelectValue = ({
  isHomePage = true,
  currentFilter = { type: 'home', slug: 'home', name: 'Trang Chủ' },
} = {}) => {
  if (!isHomePage) {
    // Dùng option ẩn hiển thị chữ "Trang Chủ" để khi đang ở /movie/:slug mà bấm chọn "Trang Chủ" trong menu thì sự kiện onChange vẫn kích hoạt!
    return DETAIL_PAGE_SELECT_PLACEHOLDER;
  }
  const type = currentFilter?.type || 'home';
  const slug = currentFilter?.slug || 'home';
  const name = currentFilter?.name || 'Trang Chủ';
  return `${type}|${slug}|${name}`;
};
