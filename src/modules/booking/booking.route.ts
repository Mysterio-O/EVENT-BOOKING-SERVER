import { Router } from 'express';
import { validateRequest } from '../../middlewares/validateRequest';
import { verifyJWT } from '../../middlewares/verifyJWT';
import { verifyRole } from '../../middlewares/verifyRole';
import { BookingController } from './booking.controller';
import {
  adminBookingsQuerySchema,
  bookingIdParamSchema,
  createBookingSchema,
  myBookingsQuerySchema,
  organizerBookingsQuerySchema,
  updateBookingSchema,
  updateBookingStatusSchema,
  verifyPaymentSchema,
} from './booking.validation';

const router = Router();

// Static routes MUST be registered before /:id
router.post(
  '/verify-payment',
  verifyJWT,
  verifyRole('ATTENDEE'),
  validateRequest(verifyPaymentSchema),
  BookingController.verifyPayment
);

router.get(
  '/my-bookings',
  verifyJWT,
  verifyRole('ATTENDEE'),
  validateRequest(myBookingsQuerySchema),
  BookingController.getMyBookings
);

router.get(
  '/organizer-bookings',
  verifyJWT,
  verifyRole('ORGANIZER'),
  validateRequest(organizerBookingsQuerySchema),
  BookingController.getOrganizerBookings
);

router.post(
  '/',
  verifyJWT,
  verifyRole('ATTENDEE'),
  validateRequest(createBookingSchema),
  BookingController.createBooking
);

router.get(
  '/',
  verifyJWT,
  verifyRole('ADMIN'),
  validateRequest(adminBookingsQuerySchema),
  BookingController.getAllBookings
);

router.post(
  '/:id/checkout',
  verifyJWT,
  verifyRole('ATTENDEE'),
  validateRequest(bookingIdParamSchema),
  BookingController.createCheckoutForPendingBooking
);

router.patch(
  '/:id/status',
  verifyJWT,
  verifyRole('ATTENDEE', 'ORGANIZER', 'ADMIN'),
  validateRequest(updateBookingStatusSchema),
  BookingController.updateBookingStatus
);

router.get(
  '/:id',
  verifyJWT,
  validateRequest(bookingIdParamSchema),
  BookingController.getBookingById
);

router.patch(
  '/:id',
  verifyJWT,
  verifyRole('ATTENDEE'),
  validateRequest(updateBookingSchema),
  BookingController.updateBookingDetails
);

router.delete(
  '/:id',
  verifyJWT,
  verifyRole('ATTENDEE', 'ADMIN'),
  validateRequest(bookingIdParamSchema),
  BookingController.deleteBooking
);

export const bookingRoutes = router;
