import express  from 'express';
const router = express.Router();
import * as adminController from '../controllers/adminController';
import adminAuth  from '../middleware/adminAuthMiddleware';

// === PUBLIC (không cần auth) ===
router.post('/login', adminController.login);
router.post('/logout', adminController.logout);

// === PROTECTED (phải có admin token) ===
router.get('/stats', adminAuth, adminController.getStats);
router.get('/users', adminAuth, adminController.getUsers);
router.delete('/users/:id', adminAuth, adminController.deleteUser);
router.get('/rooms', adminAuth, adminController.getAllRooms);
router.delete('/rooms/:roomId', adminAuth, adminController.forceCloseRoom);

export default router;
