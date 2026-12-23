import { Router } from 'express';
import { validateRequest } from '../../middlewares/validateRequest';
import { verifyJWT } from '../../middlewares/verifyJWT';
import { verifyRole } from '../../middlewares/verifyRole';
import { EventController } from './event.controller';
import {
  adminEventsQuerySchema,
  createEventSchema,
  eventIdParamSchema,
  myEventsQuerySchema,
  publicEventsQuerySchema,
  updateEventSchema,
} from './event.validation';

const router = Router();

// Public storefront listing with server-side search, filter, sort & pagination
router.get(
  '/',
  validateRequest(publicEventsQuerySchema),
  EventController.getPublicEvents
);

// Static role-scoped routes MUST be declared before /:id
router.get(
  '/my-events',
  verifyJWT,
  verifyRole('ORGANIZER'),
  validateRequest(myEventsQuerySchema),
  EventController.getMyEvents
);

router.get(
  '/admin/all',
  verifyJWT,
  verifyRole('ADMIN'),
  validateRequest(adminEventsQuerySchema),
  EventController.getAllEventsForAdmin
);

router.post(
  '/',
  verifyJWT,
  verifyRole('ORGANIZER', 'ADMIN'),
  validateRequest(createEventSchema),
  EventController.createEvent
);

router.get(
  '/:id',
  validateRequest(eventIdParamSchema),
  EventController.getEventById
);

router.patch(
  '/:id',
  verifyJWT,
  verifyRole('ORGANIZER', 'ADMIN'),
  validateRequest(updateEventSchema),
  EventController.updateEvent
);

router.delete(
  '/:id',
  verifyJWT,
  verifyRole('ORGANIZER', 'ADMIN'),
  validateRequest(eventIdParamSchema),
  EventController.deleteEvent
);

export const eventRoutes = router;
