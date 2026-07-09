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
