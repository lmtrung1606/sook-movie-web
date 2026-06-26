import express from 'express';
import { trackVisit } from '../controllers/trackingController';

const router = express.Router();

router.post('/visit', trackVisit);

export default router;
