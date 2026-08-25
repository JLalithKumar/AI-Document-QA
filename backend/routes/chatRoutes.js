const express = require('express');
const router = express.Router();
const {
  createSession,
  getSessions,
  getSessionById,
  sendMessage,
} = require('../controllers/chatController');
const { protect } = require('../middleware/authMiddleware');

router.post('/sessions', protect, createSession);
router.get('/sessions', protect, getSessions);
router.get('/sessions/:id', protect, getSessionById);
router.post('/sessions/:id/message', protect, sendMessage);

module.exports = router;
