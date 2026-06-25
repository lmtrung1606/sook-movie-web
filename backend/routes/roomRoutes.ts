import express  from 'express';
const router = express.Router();
import * as roomController from '../controllers/roomController';

// @route   GET api/rooms
// @desc    Get list of public active rooms
// @access  Public
router.get('/', roomController.getPublicRooms);

export default router;
