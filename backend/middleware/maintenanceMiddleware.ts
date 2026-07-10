// Middleware chặn tất cả request khi maintenance mode bật
// Bypass: /api/admin/* (admin panel vẫn hoạt động bình thường)
import { isEnabled, getState } from './maintenanceState';

export default function maintenanceMiddleware(req, res, next) {
  // Luôn cho phép admin routes đi qua (admin cần truy cập để tắt maintenance)
  if (req.path.startsWith('/api/admin')) {
    return next();
  }

  if (isEnabled()) {
    const state = getState();
    return res.status(503).json({
      maintenance: true,
      message: state.message,
      enabledAt: state.enabledAt,
    });
  }

  next();
}
