import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { getWallet, validateReferralCode } from '../controllers/referralController.js';

const router = express.Router();

router.get('/wallet', authenticate, getWallet);
router.post('/validate-code', validateReferralCode);

export default router;
