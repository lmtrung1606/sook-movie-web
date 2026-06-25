import express  from 'express';
const router = express.Router();
import * as authController from '../controllers/authController';
import auth  from '../middleware/authMiddleware';

// @route   POST api/auth/register
// @desc    Register user
// @access  Public
router.post('/register', authController.register);

// @route   POST api/auth/login
// @desc    Login user & get token
// @access  Public
router.post('/login', authController.login);

// @route   GET api/auth/me
// @desc    Get current user profile
// @access  Private
router.get('/me', auth, authController.me);

// @route   POST api/auth/logout
// @desc    Logout user
// @access  Public
router.post('/logout', authController.logout);

export default router;
