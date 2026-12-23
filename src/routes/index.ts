import { Router } from 'express';
import { authRoutes } from '../modules/auth/auth.route';
import { eventRoutes } from '../modules/event/event.route';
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

// Remaining module routes will be mounted in Phases 6–7:
// router.use('/bookings', bookingRoutes);
// router.use('/stats', statsRoutes);

export const apiV1Router = router;
