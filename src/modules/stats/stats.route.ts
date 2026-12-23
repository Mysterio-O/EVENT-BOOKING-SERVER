import { Router } from 'express';
import { verifyJWT } from '../../middlewares/verifyJWT';
import { verifyRole } from '../../middlewares/verifyRole';
import { StatsController } from './stats.controller';

const router = Router();

router.get(
  '/attendee',
  verifyJWT,
  verifyRole('ATTENDEE'),
  StatsController.getAttendeeStats
);

router.get(
  '/organizer',
  verifyJWT,
  verifyRole('ORGANIZER'),
  StatsController.getOrganizerStats
);

router.get(
  '/admin',
  verifyJWT,
  verifyRole('ADMIN'),
  StatsController.getAdminStats
);

export const statsRoutes = router;
