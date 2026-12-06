import jwt from 'jsonwebtoken';
import User from '../models/User';
import { getSessionCookieOptions } from '../utils/securityHelpers';

export const updateProfile = async (req, res) => {
  try {
    const { displayName, avatarUrl } = req.body;
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'Không tìm thấy user' });

    if (displayName) user.displayName = displayName.trim();
    if (avatarUrl) user.avatarUrl = avatarUrl.trim();

    await user.save();

    // Cấp lại cookie JWT chứa displayName & avatarUrl mới để Socket nhận diện ngay không cần đăng xuất (REQ-USER-006)
    const existingRawToken = req.cookies?.token;
    const decodedExisting: any = existingRawToken ? jwt.decode(existingRawToken) : null;
    const wasRememberMe =
      decodedExisting?.exp &&
      decodedExisting?.iat &&
      decodedExisting.exp - decodedExisting.iat > 2 * 24 * 3600;
    const nowSec = Math.floor(Date.now() / 1000);
    const remainingSec =
      wasRememberMe && decodedExisting?.exp > nowSec
        ? Math.max(3600, decodedExisting.exp - nowSec)
        : 24 * 3600;

    const refreshedToken = jwt.sign(
      {
        user: {
          id: user.id,
          username: user.username,
          displayName: user.displayName,
          avatarUrl: user.avatarUrl,
        },
      },
      process.env.JWT_SECRET as string,
      { expiresIn: remainingSec }
    );

    const cookieOptions: any = getSessionCookieOptions(req);
    if (wasRememberMe) {
      cookieOptions.maxAge = remainingSec * 1000;
    }
    res.cookie('token', refreshedToken, cookieOptions);

    res.json({
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      favorites: user.favorites || []
    });
  } catch (error) {
    console.error("Lỗi cập nhật profile:", error);
    res.status(500).json({ message: 'Lỗi server' });
  }
};

export const toggleFavorite = async (req, res) => {
  try {
    const { slug, name, thumb_url } = req.body;
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'Không tìm thấy user' });

    const existingIndex = user.favorites.findIndex(f => f.slug === slug);
    let isAdded = false;

    if (existingIndex >= 0) {
      user.favorites.splice(existingIndex, 1);
    } else {
      user.favorites.push({ slug, name, thumb_url });
      isAdded = true;
    }

    await user.save();

    res.json({
      message: isAdded ? 'Đã thêm vào danh sách yêu thích' : 'Đã xóa khỏi danh sách yêu thích',
      favorites: user.favorites
    });
  } catch (error) {
    console.error("Lỗi cập nhật favorites:", error);
    res.status(500).json({ message: 'Lỗi server' });
  }
};

// GET — Lấy danh sách yêu thích
export const getFavorites = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'Không tìm thấy user' });

    res.json({ favorites: user.favorites || [] });
  } catch (error) {
    console.error("Lỗi lấy favorites:", error);
    res.status(500).json({ message: 'Lỗi server' });
  }
};

// POST — Thêm phim vào yêu thích (không toggle, chỉ thêm)
export const addFavorite = async (req, res) => {
  try {
    const { slug, name, thumb_url } = req.body;
    if (!slug || !name) {
      return res.status(400).json({ message: 'Thiếu slug hoặc name' });
    }

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'Không tìm thấy user' });

    const exists = user.favorites.some(f => f.slug === slug);
    if (exists) {
      return res.status(409).json({ message: 'Phim đã có trong danh sách yêu thích' });
    }

    user.favorites.push({ slug, name, thumb_url });
    await user.save();

    res.status(201).json({
      message: 'Đã thêm vào danh sách yêu thích',
      favorites: user.favorites
    });
  } catch (error) {
    console.error("Lỗi thêm favorite:", error);
    res.status(500).json({ message: 'Lỗi server' });
  }
};

// DELETE — Xoá phim khỏi yêu thích theo slug
export const removeFavorite = async (req, res) => {
  try {
    const { slug } = req.params;
    if (!slug) {
      return res.status(400).json({ message: 'Thiếu slug' });
    }

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'Không tìm thấy user' });

    const index = user.favorites.findIndex(f => f.slug === slug);
    if (index < 0) {
      return res.status(404).json({ message: 'Phim không có trong danh sách yêu thích' });
    }

    user.favorites.splice(index, 1);
    await user.save();

    res.json({
      message: 'Đã xóa khỏi danh sách yêu thích',
      favorites: user.favorites
    });
  } catch (error) {
    console.error("Lỗi xoá favorite:", error);
    res.status(500).json({ message: 'Lỗi server' });
  }
};
