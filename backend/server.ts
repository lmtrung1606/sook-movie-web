import express  from 'express';
import http  from 'http';
import { Server }  from 'socket.io';
import cors  from 'cors';
import helmet  from 'helmet';
import cookieParser  from 'cookie-parser';
import setupSocket  from './socket/socketHandler';
require('dotenv').config();
import mongoose  from 'mongoose';
import authRoutes  from './routes/authRoutes';
import userRoutes  from './routes/userRoutes';
import roomRoutes  from './routes/roomRoutes';
import adminRoutes  from './routes/adminRoutes';
import trackingRoutes from './routes/trackingRoutes';
const app = express();

const allowedOrigins = [
  'http://localhost:5173',
  'https://sook-movie-web.vercel.app',
  process.env.FRONTEND_URL
].filter(Boolean);

app.use(cors({
  origin: function (origin, callback) {
    // allow requests with no origin (like mobile apps or curl requests)
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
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

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/tracking', trackingRoutes);

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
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
