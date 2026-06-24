const jwt = require('jsonwebtoken');

// Middleware xác thực Admin — HOÀN TOÀN ĐỘC LẬP với User auth
// Dùng JWT secret riêng (ADMIN_JWT_SECRET), header riêng (x-admin-token)
module.exports = function(req, res, next) {
  const token = req.header('x-admin-token');
  
  if (!token) {
    return res.status(401).json({ message: 'Không có admin token, từ chối truy cập' });
  }

  try {
    const decoded = jwt.verify(token, process.env.ADMIN_JWT_SECRET);
    
    // Kiểm tra role phải là 'admin'
    if (decoded.role !== 'admin') {
      return res.status(403).json({ message: 'Không phải tài khoản admin' });
    }

    req.admin = decoded;
    next();
  } catch (err) {
    res.status(401).json({ message: 'Admin token không hợp lệ hoặc đã hết hạn' });
  }
};
