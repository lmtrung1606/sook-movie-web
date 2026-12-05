import { io } from 'socket.io-client';
import apiClient from '../utils/apiClient';

// WebSocket nối trực tiếp tới Backend (Render) để không qua trung gian Vercel
const SOCKET_URL = import.meta.env.VITE_API_URL || '';

const socket = io(SOCKET_URL, {
  autoConnect: false,
  withCredentials: true,
  transports: ['websocket', 'polling'],
  reconnectionAttempts: 10,
  reconnectionDelay: 1000,
  timeout: 20000,
  // Tự động lấy vé xác thực ngắn hạn 60s qua First-Party Cookie để chạy mượt trên cả Chrome Ẩn danh, Safari iOS, Brave (REQ-AUTH-012)
  auth: async (cb) => {
    try {
      const hasSavedUser = Boolean(localStorage.getItem('user'));
      if (!hasSavedUser) {
        cb({});
        return;
      }
      const res = await apiClient.get('/api/auth/socket-ticket');
      cb(res.data?.ticket ? { ticket: res.data.ticket } : {});
    } catch {
      cb({});
    }
  },
});

export default socket;
