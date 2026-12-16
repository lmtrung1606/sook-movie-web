import express from 'express';
const router = express.Router();
import * as adminController from '../controllers/adminController';
import adminAuth from '../middleware/adminAuthMiddleware';
import { loginLimiter } from '../middleware/rateLimiter';
import {
  adminLoginValidation,
  userSearchValidation,
  blacklistAddValidation,
  userBlacklistAddValidation,
  movieSearchValidation,
} from '../middleware/inputValidation';

// === PUBLIC (không cần auth) ===
router.post('/login', loginLimiter, adminLoginValidation, adminController.login);
router.post('/logout', adminController.logout);

// PUBLIC — user frontend gọi để fetch danh sách slug bị chặn
// PHẢI khai báo trước /blacklist/:id để tránh Express match "public" như một :id
router.get('/blacklist/public', adminController.getPublicBlacklist);

// PUBLIC — frontend check trạng thái maintenance mode
router.get('/maintenance', adminController.getMaintenanceStatus);

// PUBLIC — frontend đọc cấu hình chủ đề lễ hội hiện hành (REQ-THEME-001, REQ-THEME-002)
router.get('/theme', adminController.getSeasonalTheme);

// === PROTECTED (phải có admin token) ===
router.get('/verify', adminAuth, adminController.verify);
router.get('/stats', adminAuth, adminController.getStats);
router.get('/users', adminAuth, userSearchValidation, adminController.getUsers);
router.delete('/users/:id', adminAuth, adminController.deleteUser);
router.get('/rooms', adminAuth, adminController.getAllRooms);
router.delete('/rooms/:roomId', adminAuth, adminController.forceCloseRoom);

// Maintenance mode toggle (PROTECTED)
router.post('/maintenance', adminAuth, adminController.enableMaintenance);
router.delete('/maintenance', adminAuth, adminController.disableMaintenance);

// Seasonal holiday theme mode & editorial pinned movies control (PROTECTED — REQ-THEME-001, REQ-THEME-008)
router.put('/theme', adminAuth, adminController.updateSeasonalTheme);
router.put('/theme/pins', adminAuth, adminController.updateSeasonalPins);

// Global Blacklist routes (PROTECTED)
router.get('/blacklist', adminAuth, adminController.getBlacklist);
router.post('/blacklist', adminAuth, blacklistAddValidation, adminController.addToBlacklist);
router.delete('/blacklist/:id', adminAuth, adminController.removeFromBlacklist);

// Per-user Personal Blacklist routes (PROTECTED)
router.get('/users/:userId/blacklist', adminAuth, adminController.getUserPersonalBlacklist);
router.post('/users/:userId/blacklist', adminAuth, userBlacklistAddValidation, adminController.addToUserBlacklist);
router.delete('/users/:userId/blacklist', adminAuth, adminController.removeFromUserBlacklist);

// Movie search proxy cho autocomplete Admin (PROTECTED)
router.get('/movies/search', adminAuth, movieSearchValidation, adminController.searchMovieSuggest);

export default router;
