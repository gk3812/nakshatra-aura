import express from 'express';
import { authenticate } from '../middleware/auth.js';
import {
  createBooking,
  getMySubscriptionsAndBookings,
  listPlans,
  purchaseSubscription
} from '../controllers/subscriptionController.js';

const router = express.Router();

router.get('/plans', listPlans);
router.get('/my', authenticate, getMySubscriptionsAndBookings);
router.post('/purchase', authenticate, purchaseSubscription);
router.post('/bookings/create', authenticate, createBooking);

export default router;
