import express from 'express';
import {
  getDubbingCapabilities,
  getSubtitles,
  loadSubtitleTrack,
  translateCues,
  streamTTS,
} from '../controllers/dubbingController';
import { dubbingLimiter } from '../middleware/rateLimiter';

const router = express.Router();

// Áp dụng dubbingLimiter chuyên biệt cho luồng đọc thoại thời gian thực
router.use(dubbingLimiter);
router.get('/capabilities', getDubbingCapabilities);
router.get('/subtitles', getSubtitles);
router.get('/subtitles/load', loadSubtitleTrack);
router.post('/translate-cues', translateCues);
router.get('/tts', streamTTS);

export default router;
