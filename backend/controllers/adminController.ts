import User from '../models/User';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';

// Timing-safe string comparison to prevent timing attacks (OWASP A04)
const safeCompare = (a: string, b: string): boolean => {
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'utf-8'), Buffer.from(b, 'utf-8'));
  } catch {
    return false; // Different lengths
  }
};

// POST /api/admin/login — Admin đăng nhập (tách biệt hoàn toàn khỏi User)
export const login = (req, res) => {
  const { username, password } = req.body;

  const adminUsername = process.env.ADMIN_USERNAME;
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!safeCompare(username, adminUsername) || !safeCompare(password, adminPassword)) {
    return res.status(401).json({ message: 'Sai tài khoản hoặc mật khẩu admin' });
  }

  // Tạo JWT với secret riêng (ADMIN_JWT_SECRET) — không dùng chung JWT_SECRET của User
  const token = jwt.sign(
    { role: 'admin', username: adminUsername },
    process.env.ADMIN_JWT_SECRET,
    { expiresIn: '2h' }
  );

  const isProduction = process.env.NODE_ENV === 'production' || (req.headers.origin && req.headers.origin.startsWith('https://'));

  res.cookie('admin_token', token, {
    httpOnly: true,
    secure: !!isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    maxAge: 2 * 60 * 60 * 1000 // 2 hours
  });

  res.json({ username: adminUsername, expiresIn: '2 giờ' });
};

// POST /api/admin/logout
export const logout = (req, res) => {
  res.clearCookie('admin_token');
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
