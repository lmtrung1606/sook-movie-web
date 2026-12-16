import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { Request, CookieOptions } from 'express';

/**
 * Các hàm tiện ích bảo mật trung tâm (CORS, Cookie Cross-Site, Constant-Time Hash Compare, JWT Cookie Parser)
 * Refs: REQ-SEC-001, REQ-SEC-002, REQ-SEC-004, REQ-SEC-005
 */

const PROJECT_VERCEL_PREVIEW_REGEX =
  /^https:\/\/(?:sook-prv-9x4m7k|sook-movie(?:-web)?)(?:-[a-z0-9-]+)?-lmtrung1606s-projects\.vercel\.app$/i;

const LOCAL_DEV_ORIGIN_REGEX =
  /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+|172\.(1[6-9]|2[0-9]|3[0-1])\.\d+\.\d+):\d+$/;

/**
 * Kiểm tra chặt chẽ Origin của request CORS (REQ-SEC-001)
 * Chỉ cho phép domain chính thức, preview của đúng project trên Vercel, hoặc mạng local khi không ở production.
 */
export const isAllowedCorsOrigin = (
  origin: string | undefined,
  options?: { frontendUrl?: string; nodeEnv?: string }
): boolean => {
  if (!origin) return true; // Server-to-server hoặc same-origin không gắn Origin header

  const normalized = origin.trim().replace(/\/+$/, '');
  const frontendUrl = (options?.frontendUrl ?? process.env.FRONTEND_URL ?? '')
    .trim()
    .replace(/\/+$/, '');
  const nodeEnv = options?.nodeEnv ?? process.env.NODE_ENV ?? 'development';

  const exactAllowed = new Set<string>(['https://sook-prv-9x4m7k.vercel.app']);
  if (frontendUrl) {
    exactAllowed.add(frontendUrl);
  }

  if (exactAllowed.has(normalized)) return true;
  if (PROJECT_VERCEL_PREVIEW_REGEX.test(normalized)) return true;
  if (nodeEnv !== 'production' && LOCAL_DEV_ORIGIN_REGEX.test(normalized)) return true;

  return false;
};

/**
 * Sinh bộ tùy chọn Cookie đồng nhất cho cả setCookie và clearCookie trên môi trường Cross-Site HTTPS (REQ-SEC-004)
 */
export const getSessionCookieOptions = (req: Request): CookieOptions => {
  const origin = String(req.headers?.origin || '');
  const isProduction =
    process.env.NODE_ENV === 'production' || origin.startsWith('https://');

  return {
    httpOnly: true,
    secure: Boolean(isProduction),
    sameSite: isProduction ? 'none' : 'lax',
    path: '/',
  };
};

/**
 * So sánh 2 chuỗi trong thời gian hằng số không làm lộ độ dài mật khẩu nhờ băm SHA-256 cố định 32 bytes (REQ-SEC-004)
 */
export const constantTimeCompare = (a: unknown, b: unknown): boolean => {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) {
    return false;
  }
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
};

/**
 * Phân tích chuỗi Cookie thô trên HTTP/WebSocket handshake header
 */
export const parseCookieHeader = (cookieHeader = ''): Record<string, string> => {
  const result: Record<string, string> = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return result;

  cookieHeader.split(';').forEach((pair) => {
    const idx = pair.indexOf('=');
    if (idx <= 0) return;
    const key = pair.slice(0, idx).trim();
    const rawVal = pair.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  });
  return result;
};

/**
 * Giải mã thông tin user từ cookie `token` trên kết nối Socket.IO (REQ-SEC-002)
 */
export const verifySocketJwtCookie = (
  cookieHeader?: string
): { id: string; username: string; displayName?: string; avatarUrl?: string } | null => {
  if (!cookieHeader || !process.env.JWT_SECRET) return null;
  const cookies = parseCookieHeader(cookieHeader);
  const token = cookies.token;
  if (!token) return null;

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET) as any;
    if (decoded?.user?.id && decoded?.user?.username) {
      return decoded.user;
    }
    return null;
  } catch {
    return null;
  }
};

/**
 * Cấp vé xác thực Socket ngắn hạn 60s cho trình duyệt chặn Third-Party Cookies (REQ-AUTH-011)
 */
export const issueSocketAuthTicket = (user: {
  id: string;
  username: string;
  displayName?: string;
  avatarUrl?: string;
}): string => {
  return jwt.sign(
    {
      purpose: 'socket-ticket',
      user: {
        id: String(user.id),
        username: user.username,
        displayName: user.displayName || user.username,
        avatarUrl: user.avatarUrl || '',
      },
    },
    process.env.JWT_SECRET as string,
    { expiresIn: '60s' }
  );
};

/**
 * Xác minh vé xác thực Socket ngắn hạn từ socket.handshake.auth.ticket (REQ-AUTH-012)
 */
export const verifySocketAuthTicket = (
  ticket: unknown
): { id: string; username: string; displayName?: string; avatarUrl?: string } | null => {
  if (typeof ticket !== 'string' || !ticket.trim() || !process.env.JWT_SECRET) {
    return null;
  }
  try {
    const decoded = jwt.verify(ticket.trim(), process.env.JWT_SECRET) as any;
    if (
      decoded?.purpose === 'socket-ticket' &&
      decoded?.user?.id &&
      decoded?.user?.username
    ) {
      return decoded.user;
    }
    return null;
  } catch {
    return null;
  }
};

/**
 * Trích xuất userId đã xác thực từ JWT Cookie cho các API công khai cần trộn Personal Blacklist (REQ-SEC-005)
 */
export const extractOptionalUserId = (req: Request): string | null => {
  const token = req.cookies?.token;
  if (!token || !process.env.JWT_SECRET) return null;
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET) as any;
    return decoded?.user?.id ? String(decoded.user.id) : null;
  } catch {
    return null;
  }
};
