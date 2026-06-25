import express  from 'express';
const router = express.Router();
import * as userController from '../controllers/userController';
import auth  from '../middleware/authMiddleware';

// @route   PUT api/users/profile
// @desc    Update user profile
// @access  Private
router.put('/profile', auth, userController.updateProfile);

// @route   POST api/users/favorites
// @desc    Toggle favorite movie
// @access  Private
router.post('/favorites', auth, userController.toggleFavorite);

export default router;
