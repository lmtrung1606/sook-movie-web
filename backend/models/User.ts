import mongoose  from 'mongoose';

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    minlength: 3
  },
  password: {
    type: String,
    required: true,
    minlength: 6
  },
  displayName: {
    type: String,
    trim: true
  },
  avatarUrl: {
    type: String,
    default: 'https://api.dicebear.com/7.x/avataaars/svg?seed=fallback'
  },
  favorites: [{
    slug: String,
    name: String,
    thumb_url: String,
    addedAt: {
      type: Date,
      default: Date.now
    }
  }],
  watchHistory: [{
    slug: String,
    name: String,
    thumb_url: String,
    episodeIndex: Number,
    episodeName: {
      type: String,
      default: ''
    },
    time: Number,
    duration: {
      type: Number,
      default: 0
    },
    updatedAt: {
      type: Date,
      default: Date.now
    }
  }],

  // Personal blacklist — áp dụng riêng cho từng user (quản lý bởi Admin)
  personalBlacklist: {
    movieSlugs:    { type: [String], default: [] },
    categorySlugs: { type: [String], default: [] },
    countrySlugs:  { type: [String], default: [] },
  }
}, {
  timestamps: true
});

export default mongoose.model('User', userSchema);
