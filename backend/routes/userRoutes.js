const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const auth = require('../middleware/authMiddleware');

// @route   PUT api/users/profile
// @desc    Update user profile
// @access  Private
router.put('/profile', auth, userController.updateProfile);

// @route   POST api/users/favorites
// @desc    Toggle favorite movie
// @access  Private
router.post('/favorites', auth, userController.toggleFavorite);

module.exports = router;
