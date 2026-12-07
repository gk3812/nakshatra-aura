import express from 'express';
import { authenticate } from '../middleware/auth.js';
import {
  getMe,
  login,
  markNotificationsRead,
  register,
  sendOtp,
  updateProfile,
  verifyOtp
} from '../controllers/authController.js';

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/otp/send', sendOtp);
router.post('/otp/verify', verifyOtp);
router.get('/me', authenticate, getMe);
router.put('/profile', authenticate, updateProfile);
router.post('/notifications/read', authenticate, markNotificationsRead);

export default router;
