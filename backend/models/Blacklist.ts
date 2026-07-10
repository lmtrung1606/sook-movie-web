import mongoose from 'mongoose';

const blacklistSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['movie', 'category', 'country'],
      required: true,
    },
    slug: {
      type: String,
      required: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    // Only populated for type === 'movie'
    thumb_url: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

// Compound unique index: một slug chỉ được xuất hiện 1 lần mỗi type
blacklistSchema.index({ type: 1, slug: 1 }, { unique: true });

export default mongoose.model('Blacklist', blacklistSchema);
