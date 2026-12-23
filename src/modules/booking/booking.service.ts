import {
  BookingStatus,
  EventStatus,
  PaymentStatus,
  Prisma,
  Role,
} from '@prisma/client';
import { env } from '../../config/env';
import { prisma } from '../../config/prisma';
import { getStripeClient } from '../../config/stripe';
import { AppError } from '../../errors/AppError';
import { AuthUserPayload } from '../../types/express';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination';
import {
  AdminBookingsQuery,
  CreateBookingInput,
  MyBookingsQuery,
  OrganizerBookingsQuery,
  TargetBookingStatus,
  UpdateBookingInput,
} from './booking.validation';

const EVENT_SUMMARY_SELECT = {
  id: true,
  title: true,
  category: true,
  venue: true,
  city: true,
  eventDate: true,
  imageUrl: true,
  price: true,
  availableSeats: true,
  totalSeats: true,
  status: true,
  organizerId: true,
} as const;

const USER_SUMMARY_SELECT = {
  id: true,
  name: true,
  email: true,
  avatarUrl: true,
} as const;

const createStripeCheckoutSession = async (params: {
  bookingId: string;
  userId: string;
  customerEmail: string;
  eventId: string;
  eventTitle: string;
  eventVenue: string;
  eventCity: string;
  eventImageUrl: string;
  quantity: number;
  unitPrice: number;
}) => {
  const stripe = getStripeClient();
  const primaryClientUrl = env.ALLOWED_ORIGINS[0] || 'http://localhost:3000';
  const unitAmountCents = Math.round(params.unitPrice * 100);

  return stripe.checkout.sessions.create({
    mode: 'payment',
    payment_method_types: ['card'],
    customer_email: params.customerEmail,
    client_reference_id: params.bookingId,
    line_items: [
      {
        quantity: params.quantity,
        price_data: {
          currency: 'usd',
          unit_amount: unitAmountCents,
          product_data: {
            name: params.eventTitle,
            description: `${params.eventVenue}, ${params.eventCity}`,
            images: params.eventImageUrl ? [params.eventImageUrl] : [],
          },
        },
      },
    ],
    metadata: {
      bookingId: params.bookingId,
      userId: params.userId,
      eventId: params.eventId,
    },
    success_url: `${primaryClientUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}&booking_id=${params.bookingId}`,
    cancel_url: `${primaryClientUrl}/checkout/cancel?booking_id=${params.bookingId}`,
  });
};

const createBooking = async (
  user: AuthUserPayload,
  payload: CreateBookingInput
) => {
  const event = await prisma.event.findUnique({
    where: { id: payload.eventId },
  });

  if (!event) {
    throw new AppError(404, 'Event not found');
  }

  if (event.status !== EventStatus.PUBLISHED) {
    throw new AppError(400, 'This event is no longer accepting bookings');
  }

  if (event.eventDate.getTime() <= Date.now()) {
    throw new AppError(400, 'Cannot book tickets for a past event');
  }

  if (event.organizerId === user.userId) {
    throw new AppError(400, 'Organizers cannot book tickets for their own events');
  }

  if (event.availableSeats < payload.quantity) {
    throw new AppError(
      409,
      `Only ${event.availableSeats} seat(s) remaining for this event`
    );
  }

  const unitPrice = Number(event.price);
  const totalAmount = Number((unitPrice * payload.quantity).toFixed(2));

  const createdBooking = await prisma.booking.create({
    data: {
      userId: user.userId,
      eventId: event.id,
      quantity: payload.quantity,
      unitPrice,
      totalAmount,
      attendeePhone: payload.attendeePhone || null,
      notes: payload.notes || null,
      status: BookingStatus.PENDING,
      paymentStatus: PaymentStatus.UNPAID,
    },
  });

  try {
    const session = await createStripeCheckoutSession({
      bookingId: createdBooking.id,
      userId: user.userId,
      customerEmail: user.email,
      eventId: event.id,
      eventTitle: event.title,
      eventVenue: event.venue,
      eventCity: event.city,
      eventImageUrl: event.imageUrl,
      quantity: payload.quantity,
      unitPrice,
    });

    const updatedBooking = await prisma.booking.update({
      where: { id: createdBooking.id },
      data: { stripeSessionId: session.id },
      include: {
        event: { select: EVENT_SUMMARY_SELECT },
      },
    });

    return {
      booking: updatedBooking,
      checkoutUrl: session.url,
    };
  } catch (error) {
    // Clean up orphan PENDING booking if Stripe Checkout session creation fails
    await prisma.booking.delete({ where: { id: createdBooking.id } }).catch(() => {});
    throw error;
  }
};

const releaseOrExpirePreviousSession = async (
  oldSessionId: string | null
): Promise<void> => {
  if (!oldSessionId || oldSessionId.startsWith('cs_test_seed_')) {
    return;
  }

  const stripe = getStripeClient();

  try {
    const existingSession = await stripe.checkout.sessions.retrieve(oldSessionId);

    if (existingSession.payment_status === 'paid') {
      throw new AppError(
        409,
        'This booking was already paid in an earlier Stripe checkout tab. Please refresh to confirm your tickets.'
      );
    }

    if (existingSession.status === 'open') {
      await stripe.checkout.sessions.expire(oldSessionId);
    }
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    // Ignore Stripe errors if the previous session is already expired or inaccessible
  }
};

const createCheckoutForPendingBooking = async (
  bookingId: string,
  user: AuthUserPayload
) => {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { event: true },
  });

  if (!booking) {
    throw new AppError(404, 'Booking not found');
  }

  if (booking.userId !== user.userId) {
    throw new AppError(403, 'Forbidden: You can only pay for your own bookings');
  }

  if (
    booking.status !== BookingStatus.PENDING ||
    booking.paymentStatus !== PaymentStatus.UNPAID
  ) {
    throw new AppError(400, 'Only pending unpaid bookings can resume checkout');
  }

  if (booking.event.status !== EventStatus.PUBLISHED) {
    throw new AppError(400, 'This event is no longer accepting bookings');
  }

  if (booking.event.eventDate.getTime() <= Date.now()) {
    throw new AppError(400, 'Cannot pay for an event that has already passed');
  }

  if (booking.event.availableSeats < booking.quantity) {
    throw new AppError(
      409,
      `Only ${booking.event.availableSeats} seat(s) remaining for this event`
    );
  }

  // Expire any open prior Stripe session so it cannot be paid in a stale browser tab
  await releaseOrExpirePreviousSession(booking.stripeSessionId);

  const session = await createStripeCheckoutSession({
    bookingId: booking.id,
    userId: user.userId,
    customerEmail: user.email,
    eventId: booking.event.id,
    eventTitle: booking.event.title,
    eventVenue: booking.event.venue,
    eventCity: booking.event.city,
    eventImageUrl: booking.event.imageUrl,
    quantity: booking.quantity,
    unitPrice: Number(booking.unitPrice),
  });

  const updatedBooking = await prisma.booking.update({
    where: { id: booking.id },
    data: { stripeSessionId: session.id },
    include: {
      event: { select: EVENT_SUMMARY_SELECT },
    },
  });

  return {
    booking: updatedBooking,
    checkoutUrl: session.url,
  };
};

/**
 * Server-side Stripe verification + atomic seat decrement transaction.
 * Idempotent: refreshing /checkout/success multiple times will NEVER double-deduct seats.
 */
const verifyPayment = async (sessionId: string, userId: string) => {
  const stripe = getStripeClient();

  let session;
  try {
    session = await stripe.checkout.sessions.retrieve(sessionId);
  } catch {
    throw new AppError(400, 'Invalid Stripe Checkout session ID');
  }

  if (session.payment_status !== 'paid') {
    throw new AppError(400, 'Payment has not been completed on Stripe');
  }

  const paymentIntentId =
    typeof session.payment_intent === 'string'
      ? session.payment_intent
      : session.payment_intent?.id ?? null;

  const result = await prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { stripeSessionId: session.id },
      include: {
        event: { select: EVENT_SUMMARY_SELECT },
      },
    });

    if (!booking) {
      throw new AppError(404, 'No booking found for this Stripe session');
    }

    if (booking.userId !== userId) {
      throw new AppError(403, 'Forbidden: This booking belongs to another user');
    }

    // Idempotency guard: already confirmed on an earlier call
    if (booking.paymentStatus === PaymentStatus.PAID) {
      return { alreadyConfirmed: true, booking };
    }

    if (booking.status === BookingStatus.CANCELLED) {
      throw new AppError(409, 'This booking was already cancelled');
    }

    // Atomic conditional update prevents race-condition overselling
    const seatUpdate = await tx.event.updateMany({
      where: {
        id: booking.eventId,
        availableSeats: { gte: booking.quantity },
      },
      data: {
        availableSeats: { decrement: booking.quantity },
      },
    });

    if (seatUpdate.count === 0) {
      await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: BookingStatus.CANCELLED,
          paymentStatus: PaymentStatus.REFUNDED,
          stripePaymentIntentId: paymentIntentId,
        },
      });
      return { soldOut: true, paymentIntentId };
    }

    const confirmedBooking = await tx.booking.update({
      where: { id: booking.id },
      data: {
        status: BookingStatus.PAID,
        paymentStatus: PaymentStatus.PAID,
        stripePaymentIntentId: paymentIntentId,
        paidAt: new Date(),
      },
      include: {
        event: { select: EVENT_SUMMARY_SELECT },
      },
    });

    return { alreadyConfirmed: false, booking: confirmedBooking };
  });

  if ('soldOut' in result && result.soldOut) {
    if (result.paymentIntentId) {
      await stripe.refunds
        .create({ payment_intent: result.paymentIntentId })
        .catch(() => {});
    }
    throw new AppError(
      409,
      'Remaining seats sold out while your payment was processing. Your payment has been refunded.'
    );
  }

  return result.booking;
};

const getMyBookings = async (userId: string, query: MyBookingsQuery) => {
  const { page, limit, skip } = parsePagination(
    query,
    ['createdAt'],
    'createdAt',
    'desc'
  );

  const where: Prisma.BookingWhereInput = {
    userId,
    ...(query.status ? { status: query.status } : {}),
  };

  const [bookings, total] = await Promise.all([
    prisma.booking.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        event: { select: EVENT_SUMMARY_SELECT },
      },
    }),
    prisma.booking.count({ where }),
  ]);

  return {
    meta: buildPaginationMeta(page, limit, total),
    data: bookings,
  };
};

const getOrganizerBookings = async (
  organizerId: string,
  query: OrganizerBookingsQuery
) => {
  const { page, limit, skip } = parsePagination(
    query,
    ['createdAt'],
    'createdAt',
    'desc'
  );

  const where: Prisma.BookingWhereInput = {
    event: { organizerId },
    ...(query.eventId ? { eventId: query.eventId } : {}),
    ...(query.status ? { status: query.status } : {}),
  };

  const [bookings, total] = await Promise.all([
    prisma.booking.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: USER_SUMMARY_SELECT },
        event: { select: EVENT_SUMMARY_SELECT },
      },
    }),
    prisma.booking.count({ where }),
  ]);

  return {
    meta: buildPaginationMeta(page, limit, total),
    data: bookings,
  };
};

const getAllBookings = async (query: AdminBookingsQuery) => {
  const { page, limit, skip } = parsePagination(
    query,
    ['createdAt'],
    'createdAt',
    'desc'
  );

  const where: Prisma.BookingWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.paymentStatus ? { paymentStatus: query.paymentStatus } : {}),
  };

  if (query.search) {
    where.OR = [
      { user: { name: { contains: query.search, mode: 'insensitive' } } },
      { user: { email: { contains: query.search, mode: 'insensitive' } } },
      { event: { title: { contains: query.search, mode: 'insensitive' } } },
      { stripeSessionId: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  const [bookings, total] = await Promise.all([
    prisma.booking.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: USER_SUMMARY_SELECT },
        event: {
          select: {
            ...EVENT_SUMMARY_SELECT,
            organizer: { select: USER_SUMMARY_SELECT },
          },
        },
      },
    }),
    prisma.booking.count({ where }),
  ]);

  return {
    meta: buildPaginationMeta(page, limit, total),
    data: bookings,
  };
};

const getBookingById = async (bookingId: string, user: AuthUserPayload) => {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      user: { select: USER_SUMMARY_SELECT },
      event: { select: EVENT_SUMMARY_SELECT },
    },
  });

  if (!booking) {
    throw new AppError(404, 'Booking not found');
  }

  const isOwner = booking.userId === user.userId;
  const isEventOrganizer = booking.event.organizerId === user.userId;
  const isAdmin = user.role === Role.ADMIN;

  if (!isOwner && !isEventOrganizer && !isAdmin) {
    throw new AppError(403, 'Forbidden: You do not have access to this booking');
  }

  return booking;
};

const updateBookingDetails = async (
  bookingId: string,
  userId: string,
  payload: UpdateBookingInput
) => {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { event: true },
  });

  if (!booking) {
    throw new AppError(404, 'Booking not found');
  }

  if (booking.userId !== userId) {
    throw new AppError(403, 'Forbidden: You can only edit your own bookings');
  }

  if (
    booking.status === BookingStatus.COMPLETED ||
    booking.status === BookingStatus.CANCELLED
  ) {
    throw new AppError(400, 'Cannot edit a completed or cancelled booking');
  }

  const updateData: Prisma.BookingUpdateInput = {
    ...(payload.attendeePhone !== undefined
      ? { attendeePhone: payload.attendeePhone }
      : {}),
    ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
  };

  if (payload.quantity !== undefined && payload.quantity !== booking.quantity) {
    if (
      booking.status !== BookingStatus.PENDING ||
      booking.paymentStatus !== PaymentStatus.UNPAID
    ) {
      throw new AppError(
        400,
        'Ticket quantity can only be modified while the booking is still PENDING and unpaid'
      );
    }

    if (booking.event.availableSeats < payload.quantity) {
      throw new AppError(
        409,
        `Only ${booking.event.availableSeats} seat(s) remaining for this event`
      );
    }

    // Expire any open Stripe session for the old quantity before clearing stripeSessionId
    await releaseOrExpirePreviousSession(booking.stripeSessionId);

    updateData.quantity = payload.quantity;
    updateData.totalAmount = Number(
      (Number(booking.unitPrice) * payload.quantity).toFixed(2)
    );
    // Clear old Stripe session so next checkout uses the updated quantity
    updateData.stripeSessionId = null;
  }

  return prisma.booking.update({
    where: { id: bookingId },
    data: updateData,
    include: {
      event: { select: EVENT_SUMMARY_SELECT },
    },
  });
};

const updateBookingStatus = async (
  bookingId: string,
  user: AuthUserPayload,
  nextStatus: TargetBookingStatus
) => {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { event: true },
  });

  if (!booking) {
    throw new AppError(404, 'Booking not found');
  }

  if (
    booking.status === BookingStatus.COMPLETED ||
    booking.status === BookingStatus.CANCELLED
  ) {
    throw new AppError(
      400,
      `Booking is already ${booking.status} and cannot be changed further`
    );
  }

  // Ownership & role authorization per transition
  if (user.role === Role.ATTENDEE) {
    if (booking.userId !== user.userId) {
      throw new AppError(403, 'Forbidden: You can only cancel your own bookings');
    }
    if (nextStatus !== BookingStatus.CANCELLED) {
      throw new AppError(403, 'Forbidden: Attendees can only cancel bookings');
    }
    if (
      booking.status !== BookingStatus.PENDING &&
      booking.status !== BookingStatus.PAID
    ) {
      throw new AppError(
        400,
        'Approved bookings can only be cancelled by the event organizer or an admin'
      );
    }
  } else if (user.role === Role.ORGANIZER) {
    if (booking.event.organizerId !== user.userId) {
      throw new AppError(
        403,
        'Forbidden: You can only manage bookings for your own events'
      );
    }
  }

  // Enforce valid state machine transitions for ORGANIZER & ADMIN
  const validTransitions: Record<BookingStatus, TargetBookingStatus[]> = {
    PENDING: ['CANCELLED'],
    PAID: ['APPROVED', 'CANCELLED'],
    APPROVED: ['COMPLETED', 'CANCELLED'],
    COMPLETED: [],
    CANCELLED: [],
  };

  if (!validTransitions[booking.status].includes(nextStatus)) {
    throw new AppError(
      400,
      `Invalid status transition from ${booking.status} to ${nextStatus}`
    );
  }

  const shouldRestoreSeats =
    nextStatus === BookingStatus.CANCELLED &&
    (booking.status === BookingStatus.PAID ||
      booking.status === BookingStatus.APPROVED);

  const updatedBooking = await prisma.$transaction(async (tx) => {
    // Conditional optimistic lock prevents concurrent requests from double-restoring seats
    const statusUpdate = await tx.booking.updateMany({
      where: {
        id: bookingId,
        status: booking.status,
      },
      data: {
        status: nextStatus,
        ...(shouldRestoreSeats ? { paymentStatus: PaymentStatus.REFUNDED } : {}),
      },
    });

    if (statusUpdate.count === 0) {
      throw new AppError(
        409,
        'Booking status was already updated by another request. Please refresh and try again.'
      );
    }

    if (shouldRestoreSeats) {
      await tx.event.update({
        where: { id: booking.eventId },
        data: {
          availableSeats: { increment: booking.quantity },
        },
      });
    }

    return tx.booking.findUniqueOrThrow({
      where: { id: bookingId },
      include: {
        user: { select: USER_SUMMARY_SELECT },
        event: { select: EVENT_SUMMARY_SELECT },
      },
    });
  });

  // Trigger real Stripe refund when cancelling a Stripe-paid booking
  if (shouldRestoreSeats && booking.stripePaymentIntentId) {
    try {
      const stripe = getStripeClient();
      await stripe.refunds.create({
        payment_intent: booking.stripePaymentIntentId,
      });
    } catch (error) {
      console.error(
        `Stripe refund failed for booking ${bookingId} (paymentIntent: ${booking.stripePaymentIntentId}):`,
        error
      );
    }
  }

  return updatedBooking;
};

const deleteBooking = async (bookingId: string, user: AuthUserPayload) => {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
  });

  if (!booking) {
    throw new AppError(404, 'Booking not found');
  }

  if (user.role !== Role.ADMIN && booking.userId !== user.userId) {
    throw new AppError(403, 'Forbidden: You can only delete your own bookings');
  }

  if (
    booking.status !== BookingStatus.PENDING &&
    booking.status !== BookingStatus.CANCELLED
  ) {
    throw new AppError(
      409,
      'Active paid, approved, or completed bookings cannot be deleted. Cancel the booking first if eligible.'
    );
  }

  await prisma.booking.delete({ where: { id: bookingId } });
  return { id: bookingId };
};

export const BookingService = {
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
