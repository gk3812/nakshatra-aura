import express from 'express';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import { generateKundli, getKundliById, getMyKundlis } from '../controllers/kundliController.js';

const router = express.Router();

router.post('/generate', optionalAuth, generateKundli);
router.get('/my', authenticate, getMyKundlis);
router.get('/:id', optionalAuth, getKundliById);

export default router;
