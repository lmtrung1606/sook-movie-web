const jwt = require('jsonwebtoken');

module.exports = function(req, res, next) {
  const token = req.cookies.token || req.header('x-auth-token');
  if (!token) {
    return res.status(401).json({ message: 'Không có token, từ chối truy cập' });
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret_key_sook_movie');
    req.user = decoded.user;
    next();
  } catch (err) {
    res.status(401).json({ message: 'Token không hợp lệ' });
  }
};
