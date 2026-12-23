import { Router } from 'express';
import { authRoutes } from '../modules/auth/auth.route';
import { bookingRoutes } from '../modules/booking/booking.route';
import { eventRoutes } from '../modules/event/event.route';
import { statsRoutes } from '../modules/stats/stats.route';
import { userRoutes } from '../modules/user/user.route';
import { sendResponse } from '../utils/sendResponse';

const router = Router();

router.get('/health', (_req, res) => {
  sendResponse(res, {
    statusCode: 200,
    message: 'Event Ticket API is healthy',
    data: {
      status: 'ok',
      timestamp: new Date().toISOString(),
    },
  });
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/events', eventRoutes);
router.use('/bookings', bookingRoutes);
router.use('/stats', statsRoutes);

export const apiV1Router = router;
