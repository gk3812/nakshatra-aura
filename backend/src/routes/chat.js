import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { askAstrologer, getQuota, getSessionMessages, listSessions } from '../controllers/chatController.js';

const router = express.Router();

router.get('/quota', authenticate, getQuota);
router.get('/sessions', authenticate, listSessions);
router.get('/sessions/:id', authenticate, getSessionMessages);
router.post('/ask', authenticate, askAstrologer);

export default router;
