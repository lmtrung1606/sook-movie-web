import User from '../models/User';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getSessionCookieOptions, issueSocketAuthTicket } from '../utils/securityHelpers';

// Register
export const register = async (req, res) => {
  try {
    const { username, password } = req.body;

    // Check if user exists
    const existingUser = await User.findOne({ username });
    if (existingUser) {
      return res.status(400).json({ message: 'Tài khoản đã tồn tại' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create new user with default avatar
    const defaultAvatar = `https://api.dicebear.com/7.x/avataaars/svg?seed=${username}`;
    const newUser = new User({
      username,
      password: hashedPassword,
      displayName: username,
      avatarUrl: defaultAvatar
    });

    await newUser.save();

    console.log(`🆕 [AUTH] Đăng ký tài khoản mới: ${username}`);
    res.status(201).json({ message: 'Đăng ký thành công!' });
  } catch (error) {
    console.error("Lỗi đăng ký:", error);
    res.status(500).json({ message: 'Lỗi server' });
  }
};

// Login
export const login = async (req, res) => {
  try {
    const { username, password, rememberMe } = req.body;

    // Find user & check password (gộp thông báo lỗi chống Username Enumeration - REQ-SEC-004)
    const user = await User.findOne({ username });
    if (!user) {
      return res.status(400).json({ message: 'Sai tài khoản hoặc mật khẩu' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Sai tài khoản hoặc mật khẩu' });
    }

    // Dữ liệu mã hóa vào JWT (Chỉ giữ thông tin cơ bản để token nhẹ)
    const tokenPayload = {
      user: {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl
      }
    };

    // Dữ liệu trả về bằng JSON cho Frontend (Đầy đủ thông tin)
    const responseUser = {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      favorites: user.favorites || [],
      watchHistory: user.watchHistory || [],
      personalBlacklist: user.personalBlacklist || { movieSlugs: [], categorySlugs: [], countrySlugs: [] },
    };

    // Configure expiration based on rememberMe
    const jwtExpiresIn = rememberMe ? '30d' : '1d';
    const cookieMaxAge = rememberMe ? 30 * 24 * 60 * 60 * 1000 : undefined; // undefined = session cookie (clears when browser closes)

    jwt.sign(
      tokenPayload,
      process.env.JWT_SECRET as string,
      { expiresIn: jwtExpiresIn },
      (err, token) => {
        if (err) throw err;

        const cookieOptions: any = getSessionCookieOptions(req);
        if (cookieMaxAge) {
          cookieOptions.maxAge = cookieMaxAge;
        }

        res.cookie('token', token, cookieOptions);

        console.log(`🔑 [AUTH] User đăng nhập: ${user.username}`);
        res.json({ user: responseUser });
      }
    );
  } catch (error) {
    console.error("Lỗi đăng nhập:", error);
    res.status(500).json({ message: 'Lỗi server' });
  }
};

// Get current user (me)
export const me = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'Tài khoản không tồn tại' });
    }
    res.json({
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      favorites: user.favorites || [],
      watchHistory: user.watchHistory || [],
      personalBlacklist: user.personalBlacklist || { movieSlugs: [], categorySlugs: [], countrySlugs: [] },
    });
  } catch (error) {
    console.error("Lỗi lấy thông tin user:", error);
    res.status(500).json({ message: 'Lỗi server' });
  }
};

// Cấp vé xác thực ngắn hạn 60s cho kết nối WebSocket trực tiếp (REQ-AUTH-011)
export const getSocketTicket = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('username displayName avatarUrl').lean();
    if (!user) {
      return res.status(404).json({ message: 'Tài khoản không tồn tại' });
    }
    const ticket = issueSocketAuthTicket({
      id: String(user._id),
      username: user.username,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
    });
    res.json({ ticket });
  } catch (error) {
    console.error('Lỗi cấp vé socket:', error);
    res.status(500).json({ message: 'Lỗi server' });
  }
};

// Logout (truyền đúng thuộc tính SameSite/Secure để trình duyệt xóa sạch cookie cross-site - REQ-SEC-004)
export const logout = (req, res) => {
  res.clearCookie('token', getSessionCookieOptions(req));
  res.json({ message: 'Đăng xuất thành công' });
};

// Sync Watch History
export const syncHistory = async (req, res) => {
  try {
    const { slug, name, thumb_url, episodeIndex, time } = req.body;
    
    if (!slug) return res.status(400).json({ message: 'Missing slug' });

    const user = await User.findById(req.user.id).select('watchHistory');
    if (!user) return res.status(404).json({ message: 'User not found' });

    const historyIndex = user.watchHistory.findIndex(h => h.slug === slug);
    if (historyIndex !== -1) {
      user.watchHistory[historyIndex].episodeIndex = episodeIndex;
      user.watchHistory[historyIndex].time = time;
      user.watchHistory[historyIndex].updatedAt = new Date();
    } else {
      user.watchHistory.push({
        slug, name, thumb_url, episodeIndex, time, updatedAt: new Date()
      });
    }

    // Keep only last 50 watched movies to avoid DB bloat
    if (user.watchHistory.length > 50) {
      user.watchHistory.sort((a: any, b: any) => b.updatedAt.getTime() - a.updatedAt.getTime());
      user.watchHistory.splice(50);
    }

    await user.save();
    res.json({ message: 'History synced', watchHistory: user.watchHistory });
  } catch (error) {
    console.error('Error syncing history:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

export const removeHistory = async (req, res) => {
  try {
    const { slug } = req.params;
    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $pull: { watchHistory: { slug } } },
      { returnDocument: 'after' }
    );

    if (!user) return res.status(404).json({ message: 'User not found' });
    
    res.json({ message: 'History removed', watchHistory: user.watchHistory });
  } catch (error) {
    console.error('Error removing history:', error);
    res.status(500).json({ message: 'Server error' });
  }
};
