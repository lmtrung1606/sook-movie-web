import User from '../models/User';
import Blacklist from '../models/Blacklist';
import jwt from 'jsonwebtoken';
import axios from 'axios';
import * as maintenance from '../middleware/maintenanceState';
import {
  constantTimeCompare,
  getSessionCookieOptions,
  extractOptionalUserId,
} from '../utils/securityHelpers';
import { getGlobalBlacklist, invalidateGlobalBlacklistCache } from '../services/blacklistService';
import {
  getSeasonalThemeState,
  isPinnableTheme,
  isValidThemeMode,
  updateSeasonalPinnedMovies,
  updateSeasonalThemeMode,
} from '../services/seasonalThemeService';

const getClientIp = (req: any): string => {
  const forwarded = req.headers?.['x-forwarded-for'];
  const raw = Array.isArray(forwarded) ? forwarded[0] : (forwarded || req.ip || 'unknown');
  return String(raw).split(',')[0].trim();
};

// POST /api/admin/login — Admin đăng nhập (tách biệt hoàn toàn khỏi User)
export const login = (req, res) => {
  const { username, password } = req.body;
  const ip = getClientIp(req);

  const adminUsername = process.env.ADMIN_USERNAME;
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!constantTimeCompare(username, adminUsername) || !constantTimeCompare(password, adminPassword)) {
    console.warn(`⚠️ [ADMIN] Đăng nhập thất bại với username="${String(username || '')}" (IP: ${ip})`);
    return res.status(401).json({ message: 'Sai tài khoản hoặc mật khẩu admin' });
  }

  // Tạo JWT với secret riêng (ADMIN_JWT_SECRET) — không dùng chung JWT_SECRET của User
  const token = jwt.sign(
    { role: 'admin', username: adminUsername },
    process.env.ADMIN_JWT_SECRET,
    { expiresIn: '2h' }
  );

  res.cookie('admin_token', token, {
    ...getSessionCookieOptions(req),
    maxAge: 2 * 60 * 60 * 1000, // 2 hours
  });

  console.log(`🔐 [ADMIN] Đăng nhập thành công: ${adminUsername} (IP: ${ip})`);
  res.json({ username: adminUsername, expiresIn: '2 giờ' });
};

// POST /api/admin/logout
export const logout = (req, res) => {
  res.clearCookie('admin_token', getSessionCookieOptions(req));
  console.log(`🔓 [ADMIN] Đăng xuất phiên Admin (IP: ${getClientIp(req)})`);
  res.json({ message: 'Đăng xuất admin thành công' });
};

// GET /api/admin/verify — Verify admin session is valid (server-side check)
export const verify = (req, res) => {
  // If adminAuth middleware passes, admin is authenticated
  res.json({ authenticated: true, username: req.admin.username });
};

// GET /api/admin/stats
export const getStats = async (req, res) => {
  try {
    const io = req.app.get('io');

    const totalUsers = await User.countDocuments();

    const activeRooms = io.getPublicRooms ? io.getPublicRooms() : [];
    const totalActiveRooms = io.getAllRoomsCount ? io.getAllRoomsCount() : activeRooms.length;
    const totalOnlineUsers = io.getTotalOnlineUsers ? io.getTotalOnlineUsers() : 0;

    const soloStats = io.getSoloStats ? io.getSoloStats() : { count: 0, movies: 0 };

    // User đăng ký theo 7 ngày gần nhất
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const registrationsByDay = await User.aggregate([
      { $match: { createdAt: { $gte: sevenDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    const labels = [];
    const data = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      labels.push(dateStr);
      const found = registrationsByDay.find(r => r._id === dateStr);
      data.push(found ? found.count : 0);
    }

    const recentUsers = await User.find()
      .select('username displayName avatarUrl createdAt')
      .sort({ createdAt: -1 })
      .limit(5);

    res.json({
      totalUsers,
      totalActiveRooms,
      totalOnlineUsers,
      soloWatchers: soloStats.count,
      soloMovies: soloStats.movies,
      publicRooms: activeRooms,
      registrationChart: { labels, data },
      recentUsers
    });
  } catch (error) {
    console.error('Admin stats error:', error);
    res.status(500).json({ message: 'Lỗi server' });
  }
};

// GET /api/admin/users — Danh sách user có phân trang + tìm kiếm
export const getUsers = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const search = req.query.search || '';

    const filter = search
      ? {
        $or: [
          { username: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
          { displayName: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } }
        ]
      }
      : {};

    const total = await User.countDocuments(filter);
    const users = await User.find(filter)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    res.json({
      users,
      total,
      page,
      totalPages: Math.ceil(total / limit)
    });
  } catch (error) {
    console.error('Admin getUsers error:', error);
    res.status(500).json({ message: 'Lỗi server' });
  }
};

// DELETE /api/admin/users/:id — Xóa user
export const deleteUser = async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ message: 'Không tìm thấy user' });
    console.log(`🛡️ [ADMIN] ${req.admin?.username || 'admin'} đã xóa user "${user.username}"`);
    res.json({ message: `Đã xóa user "${user.username}" thành công` });
  } catch (error) {
    console.error('Admin deleteUser error:', error);
    res.status(500).json({ message: 'Lỗi server' });
  }
};

// GET /api/admin/rooms — Danh sách tất cả phòng (cả private)
export const getAllRooms = (req, res) => {
  const io = req.app.get('io');
  const rooms = io.getAllRooms ? io.getAllRooms() : [];
  res.json(rooms);
};

// DELETE /api/admin/rooms/:roomId — Force đóng phòng
export const forceCloseRoom = (req, res) => {
  const io = req.app.get('io');
  const { roomId } = req.params;

  if (io.forceCloseRoom) {
    const result = io.forceCloseRoom(roomId);
    if (result) {
      return res.json({ message: `Đã đóng phòng "${roomId}" thành công` });
    }
  }
  res.status(404).json({ message: 'Không tìm thấy phòng' });
};

// =========================================================
// BLACKLIST (Kiểm duyệt)
// =========================================================

// GET /api/admin/blacklist?type=movie|category|country
export const getBlacklist = async (req, res) => {
  try {
    const { type } = req.query;
    const filter = type ? { type } : {};
    const items = await Blacklist.find(filter).sort({ createdAt: -1 });
    res.json(items);
  } catch (error) {
    console.error('Admin getBlacklist error:', error);
    res.status(500).json({ message: 'Lỗi server' });
  }
};

// POST /api/admin/blacklist
export const addToBlacklist = async (req, res) => {
  try {
    const { type, slug, name, thumb_url } = req.body;
    const item = await Blacklist.findOneAndUpdate(
      { type, slug },
      { type, slug, name, thumb_url: thumb_url || '' },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );
    invalidateGlobalBlacklistCache();
    console.log(`🚫 [ADMIN] ${req.admin?.username || 'admin'} đã thêm ${type} "${slug}" ("${name}") vào Global Blacklist`);
    res.status(201).json(item);
  } catch (error: any) {
    // Duplicate key — upsert sẽ không throw, nhưng phòng trường hợp race condition
    if (error.code === 11000) {
      return res.status(409).json({ message: 'Mục này đã có trong danh sách chặn' });
    }
    console.error('Admin addToBlacklist error:', error);
    res.status(500).json({ message: 'Lỗi server' });
  }
};

// DELETE /api/admin/blacklist/:id
export const removeFromBlacklist = async (req, res) => {
  try {
    const item = await Blacklist.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ message: 'Không tìm thấy mục trong blacklist' });
    invalidateGlobalBlacklistCache();
    console.log(`♻️ [ADMIN] ${req.admin?.username || 'admin'} đã gỡ ${item.type} "${item.slug}" khỏi Global Blacklist`);
    res.json({ message: `Đã xóa "${item.name}" khỏi danh sách chặn` });
  } catch (error) {
    console.error('Admin removeFromBlacklist error:', error);
    res.status(500).json({ message: 'Lỗi server' });
  }
};

// GET /api/admin/movies/search?keyword=xxx  (Proxy tìm kiếm cho autocomplete Admin)
export const searchMovieSuggest = async (req, res) => {
  try {
    const { keyword } = req.query;
    const response = await axios.get(
      `https://phimapi.com/v1/api/tim-kiem?keyword=${encodeURIComponent(String(keyword))}&limit=8`,
      { timeout: 5000 }
    );
    const items = response.data?.data?.items || [];
    res.json(items);
  } catch (error) {
    console.error('Admin searchMovieSuggest error:', error);
    res.status(502).json({ message: 'Không thể kết nối tới nguồn dữ liệu phim' });
  }
};

// GET /api/admin/blacklist/public  (PUBLIC — user frontend dùng để lọc)
// Trả về { movieSlugs: [...], categorySlugs: [...], countrySlugs: [...] }
// Có server-side in-memory cache 5 phút để tránh query MongoDB mỗi page load
// Nếu request có userId header (từ JWT user), merge personal BL vào kết quả
export const getPublicBlacklist = async (req, res) => {
  try {
    // --- Global BL (dùng chung 1 nguồn cache duy nhất từ blacklistService) ---
    const globalBl = await getGlobalBlacklist();

    // --- Personal BL (lấy userId chính chủ từ JWT Cookie đã ký - REQ-SEC-005) ---
    const userId = extractOptionalUserId(req);
    if (userId) {
      try {
        const user = await User.findById(userId).select('personalBlacklist').lean();
        if (user?.personalBlacklist) {
          const pbl = user.personalBlacklist as any;
          return res.json({
            movieSlugs:    [...new Set([...globalBl.movieSlugs,    ...(pbl.movieSlugs    || [])])],
            categorySlugs: [...new Set([...globalBl.categorySlugs, ...(pbl.categorySlugs || [])])],
            countrySlugs:  [...new Set([...globalBl.countrySlugs,  ...(pbl.countrySlugs  || [])])],
          });
        }
      } catch { /* Nếu userId không hợp lệ, trả global BL bình thường */ }
    }

    res.json(globalBl);
  } catch (error) {
    console.error('getPublicBlacklist error:', error);
    res.json({ movieSlugs: [], categorySlugs: [], countrySlugs: [] });
  }
};

// =========================================================
// PER-USER PERSONAL BLACKLIST
// =========================================================

// GET /api/admin/users/:userId/blacklist — Lấy personal BL của 1 user
export const getUserPersonalBlacklist = async (req, res) => {
  try {
    const user = await User.findById(req.params.userId)
      .select('username displayName avatarUrl personalBlacklist').lean();
    if (!user) return res.status(404).json({ message: 'Không tìm thấy user' });
    res.json(user);
  } catch (error) {
    console.error('getUserPersonalBlacklist error:', error);
    res.status(500).json({ message: 'Lỗi server' });
  }
};

// POST /api/admin/users/:userId/blacklist — Thêm item vào personal BL
// Body: { type: 'movie'|'category'|'country', slug, name, thumb_url? }
export const addToUserBlacklist = async (req, res) => {
  try {
    const { type, slug, name, thumb_url } = req.body;
    const user = await User.findById(req.params.userId);
    if (!user) return res.status(404).json({ message: 'Không tìm thấy user' });

    const fieldMap = { movie: 'movieSlugs', category: 'categorySlugs', country: 'countrySlugs' };
    const field = `personalBlacklist.${fieldMap[type as string]}`;

    // $addToSet — idempotent, tự tránh duplicate
    await User.findByIdAndUpdate(req.params.userId, {
      $addToSet: { [field]: slug },
    });

    console.log(`🚫 [ADMIN] ${req.admin?.username || 'admin'} đã thêm ${type} "${slug}" vào Blacklist cá nhân của "${user.username}"`);
    res.status(201).json({ message: `Đã thêm "${name}" vào BL cá nhân của ${user.username}` });
  } catch (error) {
    console.error('addToUserBlacklist error:', error);
    res.status(500).json({ message: 'Lỗi server' });
  }
};

// DELETE /api/admin/users/:userId/blacklist — Xóa item khỏi personal BL
// Body: { type, slug }
export const removeFromUserBlacklist = async (req, res) => {
  try {
    const { type, slug } = req.body;
    const user = await User.findById(req.params.userId);
    if (!user) return res.status(404).json({ message: 'Không tìm thấy user' });

    const fieldMap = { movie: 'movieSlugs', category: 'categorySlugs', country: 'countrySlugs' };
    const field = `personalBlacklist.${fieldMap[type as string]}`;

    await User.findByIdAndUpdate(req.params.userId, {
      $pull: { [field]: slug },
    });

    console.log(`♻️ [ADMIN] ${req.admin?.username || 'admin'} đã gỡ ${type} "${slug}" khỏi Blacklist cá nhân của "${user.username}"`);
    res.json({ message: `Đã xóa "${slug}" khỏi BL cá nhân của ${user.username}` });
  } catch (error) {
    console.error('removeFromUserBlacklist error:', error);
    res.status(500).json({ message: 'Lỗi server' });
  }
};

// =========================================================
// MAINTENANCE MODE
// =========================================================

// GET /api/admin/maintenance — PUBLIC (frontend cần check trạng thái)
export const getMaintenanceStatus = (req, res) => {
  const state = maintenance.getState();
  res.json({
    enabled: state.enabled,
    message: state.message,
    enabledAt: state.enabledAt,
  });
};

// POST /api/admin/maintenance — PROTECTED (bật maintenance)
export const enableMaintenance = (req, res) => {
  const { message } = req.body;
  maintenance.enable(message || '', req.admin.username);
  const state = maintenance.getState();
  console.log(`🔧 [ADMIN] ${req.admin.username} đã BẬT chế độ bảo trì${message ? ` ("${message}")` : ''}`);

  // Broadcast tới tất cả socket đang kết nối → user thấy trang bảo trì NGAY LẬP TỨC
  const io = req.app.get('io');
  if (io?.broadcastMaintenance) {
    io.broadcastMaintenance(true, state.message);
  }

  res.json({
    enabled: state.enabled,
    message: state.message,
    enabledAt: state.enabledAt,
    enabledBy: state.enabledBy,
  });
};

// DELETE /api/admin/maintenance — PROTECTED (tắt maintenance)
export const disableMaintenance = (req, res) => {
  maintenance.disable();
  console.log(`✅ [ADMIN] ${req.admin.username} đã TẮT chế độ bảo trì`);

  // Broadcast tới tất cả socket → user có thể truy cập lại
  const io = req.app.get('io');
  if (io?.broadcastMaintenance) {
    io.broadcastMaintenance(false, '');
  }

  res.json({ enabled: false, message: '' });
};

// GET /api/admin/theme — PUBLIC (lấy chủ đề lễ hội đang áp dụng, đọc từ RAM cache O(1))
export const getSeasonalTheme = async (_req, res) => {
  try {
    const state = await getSeasonalThemeState();
    res.json(state);
  } catch (error) {
    console.error('Get seasonal theme error:', error);
    res.status(500).json({ message: 'Lỗi tải chủ đề lễ hội.' });
  }
};

// PUT /api/admin/theme — PROTECTED (Admin chuyển chế độ chủ đề lễ hội + broadcast Socket.IO)
export const updateSeasonalTheme = async (req, res) => {
  try {
    const rawMode = req.body?.mode;
    if (!isValidThemeMode(rawMode)) {
      return res.status(400).json({
        message:
          'Chế độ chủ đề lễ hội không hợp lệ. Chỉ chấp nhận: auto, none, christmas, new-year, lunar-tet, valentine, vn-national, mid-autumn, halloween.',
      });
    }

    const actor = req.admin?.username || 'admin';
    const nextState = await updateSeasonalThemeMode(rawMode, actor);
    console.log(
      `🎨 [ADMIN] ${actor} đổi chủ đề lễ hội -> mode="${nextState.mode}" (effective="${nextState.effectiveTheme}")`
    );

    const io = req.app.get('io');
    if (io?.broadcastSeasonalTheme) {
      io.broadcastSeasonalTheme(nextState);
    } else if (io?.emit) {
      io.emit('seasonal-theme-updated', nextState);
    }

    res.json(nextState);
  } catch (error) {
    console.error('Update seasonal theme error:', error);
    res.status(500).json({ message: 'Lỗi cập nhật chủ đề lễ hội.' });
  }
};

// PUT /api/admin/theme/pins — PROTECTED (Admin ghim / gỡ ghim phim ưu tiên lên đầu Kệ Phim Lễ Hội)
export const updateSeasonalPins = async (req, res) => {
  try {
    const rawTheme = req.body?.theme;
    if (!isPinnableTheme(rawTheme)) {
      return res.status(400).json({
        message: 'Chủ đề lễ hội cần ghim phim không hợp lệ.',
      });
    }

    if (!Array.isArray(req.body?.movies)) {
      return res.status(400).json({
        message: 'Danh sách movies phải là một mảng.',
      });
    }

    const actor = req.admin?.username || 'admin';
    const nextState = await updateSeasonalPinnedMovies(rawTheme, req.body.movies, actor);
    console.log(
      `📌 [ADMIN] ${actor} cập nhật phim ghim cho mùa "${rawTheme}" (${nextState.pinnedMoviesByTheme[rawTheme]?.length || 0} phim)`
    );

    const io = req.app.get('io');
    if (io?.broadcastSeasonalTheme) {
      io.broadcastSeasonalTheme(nextState);
    } else if (io?.emit) {
      io.emit('seasonal-theme-updated', nextState);
    }

    res.json(nextState);
  } catch (error) {
    console.error('Update seasonal pinned movies error:', error);
    res.status(500).json({ message: 'Lỗi cập nhật danh sách phim ghim.' });
  }
};
