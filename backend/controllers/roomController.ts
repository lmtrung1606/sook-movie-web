import User from '../models/User';
import { getGlobalBlacklist } from '../services/blacklistService';
import { extractOptionalUserId } from '../utils/securityHelpers';

// Lấy danh sách phòng Public đang hoạt động, lọc theo blacklist của user
export const getPublicRooms = async (req, res) => {
  try {
    const { search } = req.query;
    const io = req.app.get('io');
    let rooms: any[] = io.getPublicRooms ? io.getPublicRooms(search) : [];

    // --- Lấy Global Blacklist (cached) ---
    const globalBlacklist = await getGlobalBlacklist();
    let movieSlugs    = [...globalBlacklist.movieSlugs];
    let categorySlugs = [...globalBlacklist.categorySlugs];
    let countrySlugs  = [...globalBlacklist.countrySlugs];

    // --- Merge Personal Blacklist của user chính chủ từ JWT Cookie (REQ-SEC-005) ---
    const userId = extractOptionalUserId(req);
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

