import mongoose from 'mongoose';

const visitLogSchema = new mongoose.Schema({
  ip: { type: String, required: true },
  deviceId: { type: String, required: true },
  userAgent: { type: String, default: 'Unknown' },
  username: { type: String, default: 'Guest' },
  location: { type: String, default: 'Unknown' },
  visitedAt: { 
    type: Date, 
    default: Date.now,
    expires: '7d' // TTL Index: Tự động xóa sau 7 ngày
  }
});

export default mongoose.model('VisitLog', visitLogSchema);
