const User = require('../models/User');

exports.updateProfile = async (req, res) => {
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
      avatarUrl: user.avatarUrl
    });
  } catch (error) {
    console.error("Lỗi cập nhật profile:", error);
    res.status(500).json({ message: 'Lỗi server' });
  }
};
