import express  from 'express';
const router = express.Router();
import * as adminController from '../controllers/adminController';
import adminAuth  from '../middleware/adminAuthMiddleware';
import { loginLimiter }  from '../middleware/rateLimiter';
import { adminLoginValidation, userSearchValidation }  from '../middleware/inputValidation';

// === PUBLIC (không cần auth) ===
router.post('/login', loginLimiter, adminLoginValidation, adminController.login);
router.post('/logout', adminController.logout);

// === PROTECTED (phải có admin token) ===
router.get('/verify', adminAuth, adminController.verify);
router.get('/stats', adminAuth, adminController.getStats);
router.get('/users', adminAuth, userSearchValidation, adminController.getUsers);
router.delete('/users/:id', adminAuth, adminController.deleteUser);
router.get('/rooms', adminAuth, adminController.getAllRooms);
router.delete('/rooms/:roomId', adminAuth, adminController.forceCloseRoom);

export default router;
