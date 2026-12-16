import rateLimit from 'express-rate-limit';

const isDev = process.env.NODE_ENV !== 'production';

// Rate limit cho login endpoints — chống brute-force (OWASP A06)
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 phút
  max: isDev ? 100 : 5,    // 5 lần thử / 15 phút (100 cho dev/test)
  message: { message: 'Quá nhiều lần đăng nhập thất bại. Vui lòng thử lại sau 15 phút.' },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true, // Chỉ đếm request thất bại
});

// Rate limit cho register — chống tạo account hàng loạt (OWASP A06)
export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 giờ
  max: isDev ? 100 : 3,    // 3 lần / giờ (100 cho dev/test)
  message: { message: 'Quá nhiều lần đăng ký. Vui lòng thử lại sau 1 giờ.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Rate limit chung cho tất cả API — chống DoS (OWASP A06)
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 phút
  max: isDev ? 1000 : 300,  // 300 requests / 15 phút trên production (tránh chặn nhầm Wi-Fi gia đình/quán cafe)
  skip: (req) => req.originalUrl.startsWith('/api/dubbing'),
  message: { message: 'Quá nhiều yêu cầu. Vui lòng thử lại sau.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Rate limit riêng cho luồng AI Thuyết Minh (phụ đề + câu thoại TTS liên tục theo thời gian thực)
export const dubbingLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 phút
  max: isDev ? 5000 : 600, // Đủ cho ~600 câu thoại / 5 phút mà vẫn chống lạm dụng DoS
  message: { message: 'Quá nhiều yêu cầu thuyết minh. Vui lòng chờ giây lát.' },
  standardHeaders: true,
  legacyHeaders: false,
});
