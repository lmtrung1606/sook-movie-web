const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const adminAuth = require('../middleware/adminAuthMiddleware');

// === PUBLIC (không cần auth) ===
router.post('/login', adminController.login);
router.post('/logout', adminController.logout);

// === PROTECTED (phải có admin token) ===
router.get('/stats', adminAuth, adminController.getStats);
router.get('/users', adminAuth, adminController.getUsers);
router.delete('/users/:id', adminAuth, adminController.deleteUser);
router.get('/rooms', adminAuth, adminController.getAllRooms);
router.delete('/rooms/:roomId', adminAuth, adminController.forceCloseRoom);

module.exports = router;
