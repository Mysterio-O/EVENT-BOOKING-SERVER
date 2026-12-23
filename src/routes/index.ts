import { Router } from 'express';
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

// Feature module routes will be mounted here in Phases 3–7:
// router.use('/auth', authRoutes);
// router.use('/users', userRoutes);
// router.use('/events', eventRoutes);
// router.use('/bookings', bookingRoutes);
// router.use('/stats', statsRoutes);

export const apiV1Router = router;
