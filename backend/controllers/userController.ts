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
