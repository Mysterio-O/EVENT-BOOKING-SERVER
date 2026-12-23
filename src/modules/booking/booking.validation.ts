import { z } from 'zod';

const BOOKING_STATUSES = [
  'PENDING',
  'PAID',
  'APPROVED',
  'COMPLETED',
  'CANCELLED',
] as const;

const PAYMENT_STATUSES = ['UNPAID', 'PAID', 'REFUNDED'] as const;

export const bookingIdParamSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid booking ID format'),
  }),
});

export const createBookingSchema = z.object({
  body: z.object({
    eventId: z
      .string({ required_error: 'Event ID is required' })
      .uuid('Invalid event ID format'),
    quantity: z.coerce
      .number({ required_error: 'Ticket quantity is required' })
      .int('Ticket quantity must be a whole number')
      .min(1, 'You must book at least 1 ticket')
      .max(10, 'You can book up to 10 tickets per order'),
    attendeePhone: z
      .string()
      .trim()
      .max(30, 'Phone number cannot exceed 30 characters')
      .optional(),
    notes: z
      .string()
      .trim()
      .max(500, 'Notes cannot exceed 500 characters')
      .optional(),
  }),
});

export const verifyPaymentSchema = z.object({
  body: z.object({
    sessionId: z
      .string({ required_error: 'Stripe session ID is required' })
      .trim()
      .min(1, 'Stripe session ID cannot be empty'),
  }),
});

export const updateBookingSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid booking ID format'),
  }),
  body: z
    .object({
      quantity: z.coerce
        .number()
        .int('Quantity must be a whole number')
        .min(1, 'Quantity must be at least 1')
        .max(10, 'Quantity cannot exceed 10')
        .optional(),
      attendeePhone: z.string().trim().max(30).nullable().optional(),
      notes: z.string().trim().max(500).nullable().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least one field to update',
    }),
});

// PAID can ONLY be set via server-side Stripe verification (/verify-payment)
export const updateBookingStatusSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid booking ID format'),
  }),
  body: z.object({
    status: z.enum(['APPROVED', 'COMPLETED', 'CANCELLED'], {
      required_error: 'Target booking status is required',
    }),
  }),
});

export const myBookingsQuerySchema = z.object({
  query: z.object({
    status: z.enum(BOOKING_STATUSES).optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(50).optional(),
  }),
});

export const organizerBookingsQuerySchema = z.object({
  query: z.object({
    eventId: z.string().uuid('Invalid event ID').optional(),
    status: z.enum(BOOKING_STATUSES).optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(50).optional(),
  }),
});

export const adminBookingsQuerySchema = z.object({
  query: z.object({
    search: z.string().trim().optional(),
    status: z.enum(BOOKING_STATUSES).optional(),
    paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(50).optional(),
  }),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>['body'];
export type UpdateBookingInput = z.infer<typeof updateBookingSchema>['body'];
export type TargetBookingStatus = z.infer<typeof updateBookingStatusSchema>['body']['status'];
export type MyBookingsQuery = z.infer<typeof myBookingsQuerySchema>['query'];
export type OrganizerBookingsQuery = z.infer<typeof organizerBookingsQuerySchema>['query'];
export type AdminBookingsQuery = z.infer<typeof adminBookingsQuerySchema>['query'];
