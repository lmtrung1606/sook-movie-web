import dotenv from 'dotenv';
dotenv.config();

// Validate required environment variables at startup
const requiredEnvVars = ['JWT_SECRET', 'ADMIN_JWT_SECRET', 'ADMIN_USERNAME', 'ADMIN_PASSWORD'];
for (const envVar of requiredEnvVars) {
  if (!process.env[envVar]) {
    console.error(`❌ Missing required environment variable: ${envVar}`);
    process.exit(1);
  }
}
import express from 'express';
import { apiLimiter } from './middleware/rateLimiter';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import setupSocket from './socket/socketHandler';
import mongoose from 'mongoose';
import authRoutes from './routes/authRoutes';
import userRoutes from './routes/userRoutes';
import roomRoutes from './routes/roomRoutes';
import adminRoutes from './routes/adminRoutes';
import aiRoutes from './routes/aiRoutes';
import dubbingRoutes from './routes/dubbingRoutes';
const app = express();
app.set('trust proxy', 1);

const isLocalOrigin = (origin: string) => {
  return /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+|172\.(1[6-9]|2[0-9]|3[0-1])\.\d+\.\d+):\d+$/.test(origin);
};

const allowedOrigins = [
  'https://sook-movie-web.vercel.app',
  process.env.FRONTEND_URL
].filter(Boolean) as string[];

const isVercelOrigin = (origin: string) => {
  return origin.endsWith('.vercel.app');
};

const verifyOrigin = (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
  if (!origin || allowedOrigins.includes(origin) || isLocalOrigin(origin) || isVercelOrigin(origin)) {
    callback(null, true);
  } else {
    console.error(`Blocked origin by CORS: ${origin}`);
    callback(new Error('Not allowed by CORS'));
  }
};

app.use(cors({
  origin: verifyOrigin,
  credentials: true
}));
app.use(helmet());
app.use(cookieParser());
app.use(express.json());

// Kết nối MongoDB
const mongoURI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/sook_movie';
mongoose.connect(mongoURI)
  .then(() => console.log('✅ MongoDB Connected'))
  .catch(err => console.error('❌ MongoDB Connection Error:', err));

// Rate limiting (OWASP A06)
app.use('/api/', apiLimiter);

// Maintenance mode — chặn tất cả request trừ /api/admin/*
import maintenanceMiddleware from './middleware/maintenanceMiddleware';
app.use(maintenanceMiddleware);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/dubbing', dubbingRoutes);

// Health check endpoint for Keep-Alive
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'OK', message: 'Server is awake' });
});

// Global error handler — doesn't leak stack traces in production (OWASP A02)
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err.message);
  const statusCode = err.statusCode || 500;
  const message = process.env.NODE_ENV === 'production'
    ? 'Lỗi server nội bộ'
    : err.message || 'Lỗi server nội bộ';
  res.status(statusCode).json({ message });
});

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: verifyOrigin as any,
    methods: ['GET', 'POST'],
    credentials: true
  }
});

setupSocket(io);
app.set('io', io); // Cho phép REST API truy cập io instance

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`🚀 Backend Server đang chạy tại http://localhost:${PORT}`);
});
