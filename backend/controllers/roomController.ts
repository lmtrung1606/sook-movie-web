import Blacklist from '../models/Blacklist';
import User from '../models/User';

// Cache blacklist public (TTL 5 phút) — tái dùng logic giống adminController
let publicBlacklistCache: { data: any; expiry: number } | null = null;
const BLACKLIST_CACHE_TTL_MS = 5 * 60 * 1000;

// Lấy danh sách phòng Public đang hoạt động, lọc theo blacklist của user
export const getPublicRooms = async (req, res) => {
  try {
    const { search } = req.query;
    const io = req.app.get('io');
    let rooms: any[] = io.getPublicRooms ? io.getPublicRooms(search) : [];

    // --- Lấy Global Blacklist (cached) ---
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

    let movieSlugs    = [...publicBlacklistCache.data.movieSlugs];
    let categorySlugs = [...publicBlacklistCache.data.categorySlugs];
    let countrySlugs  = [...publicBlacklistCache.data.countrySlugs];

    // --- Merge Personal Blacklist của user (nếu có) ---
    const userId = req.headers['x-user-id'];
    if (userId) {
      try {
        const user = await User.findById(userId).select('personalBlacklist').lean();
        if (user?.personalBlacklist) {
          const pbl = user.personalBlacklist as any;
          movieSlugs    = [...new Set([...movieSlugs,    ...(pbl.movieSlugs    || [])])];
          categorySlugs = [...new Set([...categorySlugs, ...(pbl.categorySlugs || [])])];
          countrySlugs  = [...new Set([...countrySlugs,  ...(pbl.countrySlugs  || [])])];
        }
      } catch { /* userId không hợp lệ — bỏ qua, dùng global BL */ }
    }

    // --- Lọc phòng theo blacklist ---
    rooms = rooms.filter(room => {
      // Lọc theo movie slug
      if (movieSlugs.includes(room.movieSlug)) return false;
      // Lọc theo category slugs (nếu phòng có metadata)
      if (room.movieCategories?.length && room.movieCategories.some((s: string) => categorySlugs.includes(s))) return false;
      // Lọc theo country slugs (nếu phòng có metadata)
      if (room.movieCountry?.length && room.movieCountry.some((s: string) => countrySlugs.includes(s))) return false;
      return true;
    });

    res.json(rooms);
  } catch (error) {
    console.error('Lỗi lấy danh sách phòng:', error);
    res.status(500).json({ message: 'Lỗi server' });
  }
};
