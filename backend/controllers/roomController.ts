// Lấy danh sách phòng Public đang hoạt động
export const getPublicRooms = (req, res) => {
  try {
    const io = req.app.get('io');
    const rooms = io.getPublicRooms ? io.getPublicRooms() : [];
    res.json(rooms);
  } catch (error) {
    console.error('Lỗi lấy danh sách phòng:', error);
    res.status(500).json({ message: 'Lỗi server' });
  }
};
