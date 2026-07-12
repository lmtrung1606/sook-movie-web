import User  from '../models/User';

export const updateProfile = async (req, res) => {
  try {
    const { displayName, avatarUrl } = req.body;
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'Không tìm thấy user' });

    if (displayName) user.displayName = displayName;
    if (avatarUrl) user.avatarUrl = avatarUrl;

    await user.save();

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
