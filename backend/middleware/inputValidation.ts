import { body, query, validationResult } from 'express-validator';

// Middleware kiểm tra kết quả validation (OWASP A05 — Injection)
export const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ message: errors.array()[0].msg });
  }
  next();
};

// Sanitize chuỗi để chống NoSQL injection (loại bỏ MongoDB operators)
export const sanitizeMongoQuery = (value: string): string => {
  if (typeof value !== 'string') return '';
  return value.replace(/[\${}]/g, '');
};

// Escape regex special characters để chống regex injection
export const escapeRegex = (str: string): string => {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

// =============================================
// Validation rules cho User Login
// =============================================
export const loginValidation = [
  body('username')
    .trim()
    .notEmpty().withMessage('Tên tài khoản không được để trống')
    .isLength({ min: 3, max: 30 }).withMessage('Tên tài khoản phải từ 3-30 ký tự')
    .matches(/^[a-zA-Z0-9_]+$/).withMessage('Tên tài khoản chỉ chứa chữ cái, số và dấu gạch dưới'),
  body('password')
    .notEmpty().withMessage('Mật khẩu không được để trống'),
  validate
];

// =============================================
// Validation rules cho User Register
// =============================================
export const registerValidation = [
  body('username')
    .trim()
    .notEmpty().withMessage('Tên tài khoản không được để trống')
    .isLength({ min: 3, max: 30 }).withMessage('Tên tài khoản phải từ 3-30 ký tự')
    .matches(/^[a-zA-Z0-9_]+$/).withMessage('Tên tài khoản chỉ chứa chữ cái, số và dấu gạch dưới'),
  body('password')
    .isLength({ min: 6, max: 100 }).withMessage('Mật khẩu phải từ 6-100 ký tự'),
  validate
];

// =============================================
// Validation rules cho Admin Login
// =============================================
export const adminLoginValidation = [
  body('username')
    .trim()
    .notEmpty().withMessage('Tên tài khoản không được để trống'),
  body('password')
    .notEmpty().withMessage('Mật khẩu không được để trống'),
  validate
];

// =============================================
// Validation rules cho Admin User Search
// =============================================
export const userSearchValidation = [
  query('search')
    .optional()
    .customSanitizer(sanitizeMongoQuery),
  query('page')
    .optional()
    .isInt({ min: 1 }).withMessage('Page phải là số nguyên dương'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 }).withMessage('Limit phải từ 1-50'),
  validate
];

// =============================================
// Validation rules cho Blacklist
// =============================================
export const blacklistAddValidation = [
  body('type')
    .trim()
    .notEmpty().withMessage('type không được để trống')
    .isIn(['movie', 'category', 'country']).withMessage('type phải là movie, category hoặc country'),
  body('slug')
    .trim()
    .notEmpty().withMessage('slug không được để trống')
    .isLength({ max: 200 }).withMessage('slug quá dài')
    .customSanitizer(sanitizeMongoQuery),
  body('name')
    .trim()
    .notEmpty().withMessage('name không được để trống')
    .isLength({ max: 300 }).withMessage('name quá dài'),
  body('thumb_url')
    .optional()
    .isLength({ max: 500 }).withMessage('thumb_url quá dài'),
  validate
];

// Validation cho keyword tìm kiếm phim (admin autocomplete)
export const movieSearchValidation = [
  query('keyword')
    .trim()
    .notEmpty().withMessage('keyword không được để trống')
    .isLength({ max: 200 }).withMessage('keyword quá dài')
    .customSanitizer(sanitizeMongoQuery),
  validate
];

// =============================================
// Validation rules cho Per-User Blacklist
// =============================================
export const userBlacklistAddValidation = [
  body('type')
    .trim()
    .notEmpty().withMessage('type không được để trống')
    .isIn(['movie', 'category', 'country']).withMessage('type phải là movie, category hoặc country'),
  body('slug')
    .trim()
    .notEmpty().withMessage('slug không được để trống')
    .isLength({ max: 200 }).withMessage('slug quá dài')
    .customSanitizer(sanitizeMongoQuery),
  body('name')
    .trim()
    .notEmpty().withMessage('name không được để trống')
    .isLength({ max: 300 }).withMessage('name quá dài'),
  validate
];

// =============================================
// Validation rules cho Cập nhật Hồ sơ, Yêu thích & Lịch sử xem (REQ-SEC-006)
// =============================================
export const profileUpdateValidation = [
  body('displayName')
    .optional()
    .trim()
    .isLength({ min: 1, max: 40 }).withMessage('Tên hiển thị phải từ 1-40 ký tự')
    .custom((val) => !/[<>]/.test(val)).withMessage('Tên hiển thị không được chứa ký tự thẻ HTML'),
  body('avatarUrl')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 500 }).withMessage('URL ảnh đại diện quá dài')
    .isURL({ protocols: ['https'], require_protocol: true }).withMessage('Ảnh đại diện phải là đường dẫn HTTPS hợp lệ'),
  validate,
];

export const historySyncValidation = [
  body('slug')
    .trim()
    .notEmpty().withMessage('Missing slug')
    .isLength({ max: 200 }).withMessage('Slug quá dài')
    .customSanitizer(sanitizeMongoQuery),
  body('name')
    .optional()
    .trim()
    .isLength({ max: 300 }).withMessage('Tên phim quá dài'),
  body('thumb_url')
    .optional()
    .trim()
    .isLength({ max: 500 }).withMessage('URL ảnh thu nhỏ quá dài'),
  body('episodeIndex')
    .optional()
    .isInt({ min: 0, max: 5000 }).withMessage('episodeIndex không hợp lệ'),
  body('episodeName')
    .optional()
    .trim()
    .isLength({ max: 120 }).withMessage('Tên tập quá dài'),
  body('time')
    .optional()
    .isFloat({ min: 0, max: 86400 }).withMessage('Thời gian xem không hợp lệ'),
  body('duration')
    .optional()
    .isFloat({ min: 0, max: 86400 }).withMessage('Thời lượng phim không hợp lệ'),
  validate,
];

export const favoriteBodyValidation = [
  body('slug')
    .trim()
    .notEmpty().withMessage('Thiếu slug')
    .isLength({ max: 200 }).withMessage('Slug quá dài')
    .customSanitizer(sanitizeMongoQuery),
  body('name')
    .optional()
    .trim()
    .isLength({ max: 300 }).withMessage('Tên phim quá dài'),
  body('thumb_url')
    .optional()
    .trim()
    .isLength({ max: 500 }).withMessage('URL ảnh thu nhỏ quá dài'),
  validate,
];
