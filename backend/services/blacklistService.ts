import Blacklist from '../models/Blacklist';
import User from '../models/User';

// Cache blacklist public (TTL 5 phút)
let publicBlacklistCache: { data: any; expiry: number } | null = null;
const BLACKLIST_CACHE_TTL_MS = 5 * 60 * 1000;

/**
 * Xóa cache Global Blacklist ngay lập tức khi Admin thêm/xóa mục cấm
 */
export const invalidateGlobalBlacklistCache = () => {
  publicBlacklistCache = null;
};

/**
 * Lấy Global Blacklist (có cache)
 */
export const getGlobalBlacklist = async () => {
  const now = Date.now();
  if (!publicBlacklistCache || now >= publicBlacklistCache.expiry) {
    const all = await Blacklist.find({}, 'type slug').lean();
    publicBlacklistCache = {
      data: {
        movieSlugs:    all.filter(i => i.type === 'movie').map(i => i.slug),
        categorySlugs: all.filter(i => i.type === 'category').map(i => i.slug),
        countrySlugs:  all.filter(i => i.type === 'country').map(i => i.slug),
      },
      expiry: now + BLACKLIST_CACHE_TTL_MS,
    };
  }
  return publicBlacklistCache.data;
};

/**
 * Kiểm tra xem một phim có bị cấm theo Global Blacklist không
 */
export const isBlacklistedGlobally = async (movieSlug: string, categories: string[] = [], country: string[] = []): Promise<boolean> => {
  const { movieSlugs, categorySlugs, countrySlugs } = await getGlobalBlacklist();
  if (movieSlugs.includes(movieSlug)) return true;
  if (categories && categories.length > 0 && categories.some(s => categorySlugs.includes(s))) return true;
  if (country && country.length > 0 && country.some(s => countrySlugs.includes(s))) return true;
  return false;
};

/**
 * Kiểm tra xem một phim có bị cấm theo Personal Blacklist của user không
 */
export const isBlacklistedPersonally = async (username: string, movieSlug: string, categories: string[] = [], country: string[] = []): Promise<boolean> => {
  if (!username) return false;
  try {
    const user = await User.findOne({ username }).select('personalBlacklist').lean();
    if (!user || !user.personalBlacklist) return false;
    
    const pbl = user.personalBlacklist as any;
    if (pbl.movieSlugs && pbl.movieSlugs.includes(movieSlug)) return true;
    if (categories && categories.length > 0 && pbl.categorySlugs && categories.some(s => pbl.categorySlugs.includes(s))) return true;
    if (country && country.length > 0 && pbl.countrySlugs && country.some(s => pbl.countrySlugs.includes(s))) return true;
  } catch (err) {
    console.error('Error checking personal blacklist:', err);
  }
  return false;
};
