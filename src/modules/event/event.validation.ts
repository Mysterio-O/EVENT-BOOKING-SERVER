import { z } from 'zod';

const EVENT_CATEGORIES = [
  'CONFERENCE',
  'WORKSHOP',
  'CONCERT',
  'SPORTS',
  'MEETUP',
  'OTHER',
] as const;

const EVENT_STATUSES = ['PUBLISHED', 'CANCELLED'] as const;

export const eventIdParamSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid event ID format'),
  }),
});

export const createEventSchema = z.object({
  body: z.object({
    title: z
      .string({ required_error: 'Title is required' })
      .trim()
      .min(3, 'Title must be at least 3 characters')
      .max(120, 'Title cannot exceed 120 characters'),
    description: z
      .string({ required_error: 'Description is required' })
      .trim()
      .min(10, 'Description must be at least 10 characters')
      .max(3000, 'Description cannot exceed 3000 characters'),
    category: z.enum(EVENT_CATEGORIES, {
      required_error: 'Category is required',
    }),
    venue: z
      .string({ required_error: 'Venue is required' })
      .trim()
      .min(2, 'Venue must be at least 2 characters')
      .max(150, 'Venue cannot exceed 150 characters'),
    city: z
      .string({ required_error: 'City is required' })
      .trim()
      .min(2, 'City must be at least 2 characters')
      .max(80, 'City cannot exceed 80 characters'),
    eventDate: z.coerce
      .date({ required_error: 'Event date is required' })
      .refine((date) => date.getTime() > Date.now(), {
        message: 'Event date must be in the future',
      }),
    imageUrl: z
      .string({ required_error: 'Image URL is required' })
      .trim()
      .url('Please provide a valid image URL'),
    price: z.coerce
      .number({ required_error: 'Ticket price is required' })
      .min(1, 'Ticket price must be at least $1.00 for Stripe Checkout')
      .max(100000, 'Ticket price cannot exceed $100,000'),
    totalSeats: z.coerce
      .number({ required_error: 'Total seats is required' })
      .int('Total seats must be a whole number')
      .min(1, 'Total seats must be at least 1')
      .max(100000, 'Total seats cannot exceed 100,000'),
  }),
});

export const updateEventSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid event ID format'),
  }),
  body: z
    .object({
      title: z.string().trim().min(3).max(120).optional(),
      description: z.string().trim().min(10).max(3000).optional(),
      category: z.enum(EVENT_CATEGORIES).optional(),
      venue: z.string().trim().min(2).max(150).optional(),
      city: z.string().trim().min(2).max(80).optional(),
      eventDate: z.coerce
        .date()
        .refine((date) => date.getTime() > Date.now(), {
          message: 'Event date must be in the future',
        })
        .optional(),
      imageUrl: z.string().trim().url('Please provide a valid image URL').optional(),
      price: z.coerce.number().min(1).max(100000).optional(),
      totalSeats: z.coerce.number().int().min(1).max(100000).optional(),
      status: z.enum(EVENT_STATUSES).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least one field to update',
    }),
});

export const publicEventsQuerySchema = z.object({
  query: z
    .object({
      search: z.string().trim().optional(),
      category: z.enum(EVENT_CATEGORIES).optional(),
      city: z.string().trim().optional(),
      minPrice: z.coerce.number().nonnegative().optional(),
      maxPrice: z.coerce.number().nonnegative().optional(),
      upcomingOnly: z.enum(['true', 'false']).optional(),
      sortBy: z.enum(['eventDate', 'price', 'createdAt']).optional(),
      sortOrder: z.enum(['asc', 'desc']).optional(),
      page: z.coerce.number().int().positive().optional(),
      limit: z.coerce.number().int().positive().max(50).optional(),
    })
    .refine(
      (q) =>
        q.minPrice === undefined ||
        q.maxPrice === undefined ||
        q.minPrice <= q.maxPrice,
      {
        message: 'minPrice cannot be greater than maxPrice',
        path: ['minPrice'],
      }
    ),
});

export const myEventsQuerySchema = z.object({
  query: z.object({
    search: z.string().trim().optional(),
    status: z.enum(EVENT_STATUSES).optional(),
    sortBy: z.enum(['eventDate', 'price', 'createdAt']).optional(),
    sortOrder: z.enum(['asc', 'desc']).optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(50).optional(),
  }),
});

export const adminEventsQuerySchema = z.object({
  query: z.object({
    search: z.string().trim().optional(),
    category: z.enum(EVENT_CATEGORIES).optional(),
    status: z.enum(EVENT_STATUSES).optional(),
    sortBy: z.enum(['eventDate', 'price', 'createdAt']).optional(),
    sortOrder: z.enum(['asc', 'desc']).optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(50).optional(),
  }),
});

export type CreateEventInput = z.infer<typeof createEventSchema>['body'];
export type UpdateEventInput = z.infer<typeof updateEventSchema>['body'];
export type PublicEventsQuery = z.infer<typeof publicEventsQuerySchema>['query'];
export type MyEventsQuery = z.infer<typeof myEventsQuerySchema>['query'];
export type AdminEventsQuery = z.infer<typeof adminEventsQuerySchema>['query'];
