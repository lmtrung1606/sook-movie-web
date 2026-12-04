import express  from 'express';
const router = express.Router();
import * as userController from '../controllers/userController';
import auth  from '../middleware/authMiddleware';
import { profileUpdateValidation, favoriteBodyValidation } from '../middleware/inputValidation';

// @route   PUT api/users/profile
// @desc    Update user profile
// @access  Private
router.put('/profile', auth, profileUpdateValidation, userController.updateProfile);

// @route   POST api/users/favorites
// @desc    Toggle favorite movie (legacy — kept for backward compatibility)
// @access  Private
router.post('/favorites', auth, favoriteBodyValidation, userController.toggleFavorite);

// @route   GET api/users/favorites
// @desc    Get all favorite movies
// @access  Private
router.get('/favorites', auth, userController.getFavorites);

// @route   POST api/users/favorites/add
// @desc    Add a movie to favorites
// @access  Private
router.post('/favorites/add', auth, favoriteBodyValidation, userController.addFavorite);

// @route   DELETE api/users/favorites/:slug
// @desc    Remove a movie from favorites by slug
// @access  Private
router.delete('/favorites/:slug', auth, userController.removeFavorite);

export default router;
