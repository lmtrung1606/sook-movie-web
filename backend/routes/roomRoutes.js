const express = require('express');
const router = express.Router();
const roomController = require('../controllers/roomController');

// @route   GET api/rooms
// @desc    Get list of public active rooms
// @access  Public
router.get('/', roomController.getPublicRooms);

module.exports = router;
