import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_API_URL || '';
const socket = io(SOCKET_URL, {
  autoConnect: false,
  withCredentials: true,
  transports: ['websocket', 'polling'],
  reconnectionAttempts: 10,
  reconnectionDelay: 1000,
  timeout: 20000,
});

export default socket;
