import apiClient from './apiClient';

const BL_CACHE_PREFIX = 'sook_blacklist_cache_';
const BL_CACHE_TTL_MS = 5 * 60 * 1000; // 5 phút
const EMPTY_BLACKLIST = { movieSlugs: [], categorySlugs: [], countrySlugs: [] };

const getCacheKey = (userId) => `${BL_CACHE_PREFIX}${userId || 'guest'}`;

export const loadBlacklistCache = (userId) => {
  try {
    const key = getCacheKey(userId);
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || Date.now() > parsed.expiry || !parsed.data) {
      localStorage.removeItem(key);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
};

export const saveBlacklistCache = (userId, data) => {
  try {
    const key = getCacheKey(userId);
    localStorage.setItem(
      key,
      JSON.stringify({ data, expiry: Date.now() + BL_CACHE_TTL_MS })
    );
  } catch {
    // Ignore storage quota errors
  }
};

/**
 * Lấy danh sách Blacklist (kết hợp Global + Personal nếu có userId),
 * ưu tiên tái sử dụng cache localStorage 5 phút để không gọi lặp API khi chuyển trang (REQ-OPT-007).
 */
export const fetchBlacklistWithCache = async (userId) => {
  const cached = loadBlacklistCache(userId);
  if (cached) {
    return cached;
  }

  try {
    const res = await apiClient.get('/api/admin/blacklist/public');
    const data = res.data || EMPTY_BLACKLIST;
    saveBlacklistCache(userId, data);
    return data;
  } catch {
    return EMPTY_BLACKLIST;
  }
};
