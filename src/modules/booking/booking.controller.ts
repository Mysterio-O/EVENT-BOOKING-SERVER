import { Request, Response } from 'express';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import { BookingService } from './booking.service';
import {
  AdminBookingsQuery,
  MyBookingsQuery,
  OrganizerBookingsQuery,
} from './booking.validation';

const createBooking = catchAsync(async (req: Request, res: Response) => {
  const result = await BookingService.createBooking(req.user!, req.body);

  sendResponse(res, {
    statusCode: 201,
    message: 'Booking created and Stripe Checkout session initialized',
    data: result,
  });
});

const createCheckoutForPendingBooking = catchAsync(
  async (req: Request, res: Response) => {
    const result = await BookingService.createCheckoutForPendingBooking(
      req.params.id,
      req.user!
    );

    sendResponse(res, {
      statusCode: 200,
      message: 'Stripe Checkout session generated for pending booking',
      data: result,
    });
  }
);

const verifyPayment = catchAsync(async (req: Request, res: Response) => {
  const booking = await BookingService.verifyPayment(
    req.body.sessionId,
    req.user!.userId
  );

  sendResponse(res, {
    statusCode: 200,
    message: 'Payment verified and tickets confirmed successfully',
    data: booking,
  });
});

const getMyBookings = catchAsync(async (req: Request, res: Response) => {
  const result = await BookingService.getMyBookings(
    req.user!.userId,
    req.query as unknown as MyBookingsQuery
  );

  sendResponse(res, {
    statusCode: 200,
    message: 'Your bookings retrieved successfully',
    meta: result.meta,
    data: result.data,
  });
});

const getOrganizerBookings = catchAsync(async (req: Request, res: Response) => {
  const result = await BookingService.getOrganizerBookings(
    req.user!.userId,
    req.query as unknown as OrganizerBookingsQuery
  );

  sendResponse(res, {
    statusCode: 200,
    message: 'Event bookings retrieved successfully',
    meta: result.meta,
    data: result.data,
  });
});

const getAllBookings = catchAsync(async (req: Request, res: Response) => {
  const result = await BookingService.getAllBookings(
    req.query as unknown as AdminBookingsQuery
  );

  sendResponse(res, {
    statusCode: 200,
    message: 'All platform bookings and payments retrieved successfully',
    meta: result.meta,
    data: result.data,
  });
});

const getBookingById = catchAsync(async (req: Request, res: Response) => {
  const booking = await BookingService.getBookingById(req.params.id, req.user!);

  sendResponse(res, {
    statusCode: 200,
    message: 'Booking details retrieved successfully',
    data: booking,
  });
});

const updateBookingDetails = catchAsync(async (req: Request, res: Response) => {
  const booking = await BookingService.updateBookingDetails(
    req.params.id,
    req.user!.userId,
    req.body
  );

  sendResponse(res, {
    statusCode: 200,
    message: 'Booking updated successfully',
    data: booking,
  });
});

const updateBookingStatus = catchAsync(async (req: Request, res: Response) => {
  const booking = await BookingService.updateBookingStatus(
    req.params.id,
    req.user!,
    req.body.status
  );

  sendResponse(res, {
    statusCode: 200,
    message: `Booking status updated to ${booking.status}`,
    data: booking,
  });
});

const deleteBooking = catchAsync(async (req: Request, res: Response) => {
  const result = await BookingService.deleteBooking(req.params.id, req.user!);

  sendResponse(res, {
    statusCode: 200,
    message: 'Booking deleted successfully',
    data: result,
  });
});

export const BookingController = {
  createBooking,
  createCheckoutForPendingBooking,
  verifyPayment,
  getMyBookings,
  getOrganizerBookings,
  getAllBookings,
  getBookingById,
  updateBookingDetails,
  updateBookingStatus,
  deleteBooking,
};
