import express  from 'express';
const router = express.Router();
import * as authController from '../controllers/authController';
import auth  from '../middleware/authMiddleware';
import { loginLimiter, registerLimiter }  from '../middleware/rateLimiter';
import { loginValidation, registerValidation, historySyncValidation }  from '../middleware/inputValidation';

// @route   POST api/auth/register
// @desc    Register user
// @access  Public
router.post('/register', registerLimiter, registerValidation, authController.register);

// @route   POST api/auth/login
// @desc    Login user & get token
// @access  Public
router.post('/login', loginLimiter, loginValidation, authController.login);

// @route   GET api/auth/me
// @desc    Get current user profile
// @access  Private
router.get('/me', auth, authController.me);

// @route   GET api/auth/socket-ticket
// @desc    Issue 60s short-lived JWT ticket for WebSocket handshake (Incognito / Safari ITP safe)
// @access  Private
router.get('/socket-ticket', auth, authController.getSocketTicket);

// @route   POST api/auth/logout
// @desc    Logout user
// @access  Public
router.post('/logout', authController.logout);

// @route   POST api/auth/history
// @desc    Sync watch history
// @access  Private
router.post('/history', auth, historySyncValidation, authController.syncHistory);

// @route   DELETE api/auth/history/:slug
// @desc    Remove an item from watch history
// @access  Private
router.delete('/history/:slug', auth, authController.removeHistory);

export default router;
