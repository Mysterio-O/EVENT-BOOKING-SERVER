import { BookingStatus, EventStatus, Prisma, Role } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../errors/AppError';
import { AuthUserPayload } from '../../types/express';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination';
import {
  AdminEventsQuery,
  CreateEventInput,
  MyEventsQuery,
  PublicEventsQuery,
  UpdateEventInput,
} from './event.validation';

const ORGANIZER_PUBLIC_SELECT = {
  id: true,
  name: true,
  avatarUrl: true,
} as const;

const ALLOWED_SORT_FIELDS = ['eventDate', 'price', 'createdAt'] as const;

const createEvent = async (organizerId: string, payload: CreateEventInput) => {
  return prisma.event.create({
    data: {
      ...payload,
      availableSeats: payload.totalSeats,
      organizerId,
    },
    include: {
      organizer: { select: ORGANIZER_PUBLIC_SELECT },
    },
  });
};

const getPublicEvents = async (query: PublicEventsQuery) => {
  const { page, limit, skip, sortBy, sortOrder } = parsePagination(
    query,
    ALLOWED_SORT_FIELDS,
    'eventDate',
    'asc'
  );

  const where: Prisma.EventWhereInput = {
    status: EventStatus.PUBLISHED,
  };

  if (query.search) {
    where.OR = [
      { title: { contains: query.search, mode: 'insensitive' } },
      { description: { contains: query.search, mode: 'insensitive' } },
      { venue: { contains: query.search, mode: 'insensitive' } },
      { city: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  if (query.category) {
    where.category = query.category;
  }

  if (query.city) {
    where.city = { contains: query.city, mode: 'insensitive' };
  }

  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    where.price = {
      ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
      ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
    };
  }

  if (query.upcomingOnly === 'true') {
    where.eventDate = { gte: new Date() };
  }

  const [events, total] = await Promise.all([
    prisma.event.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        organizer: { select: ORGANIZER_PUBLIC_SELECT },
      },
    }),
    prisma.event.count({ where }),
  ]);

  return {
    meta: buildPaginationMeta(page, limit, total),
    data: events,
  };
};

const getMyEvents = async (organizerId: string, query: MyEventsQuery) => {
  const { page, limit, skip, sortBy, sortOrder } = parsePagination(
    query,
    ALLOWED_SORT_FIELDS,
    'createdAt',
    'desc'
  );

  const where: Prisma.EventWhereInput = { organizerId };

  if (query.search) {
    where.OR = [
      { title: { contains: query.search, mode: 'insensitive' } },
      { city: { contains: query.search, mode: 'insensitive' } },
      { venue: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  if (query.status) {
    where.status = query.status;
  }

  const [events, total] = await Promise.all([
    prisma.event.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        _count: { select: { bookings: true } },
      },
    }),
    prisma.event.count({ where }),
  ]);

  return {
    meta: buildPaginationMeta(page, limit, total),
    data: events,
  };
};

const getAllEventsForAdmin = async (query: AdminEventsQuery) => {
  const { page, limit, skip, sortBy, sortOrder } = parsePagination(
    query,
    ALLOWED_SORT_FIELDS,
    'createdAt',
    'desc'
  );

  const where: Prisma.EventWhereInput = {};

  if (query.search) {
    where.OR = [
      { title: { contains: query.search, mode: 'insensitive' } },
      { city: { contains: query.search, mode: 'insensitive' } },
      { venue: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  if (query.category) {
    where.category = query.category;
  }

  if (query.status) {
    where.status = query.status;
  }

  const [events, total] = await Promise.all([
    prisma.event.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      include: {
        organizer: { select: { ...ORGANIZER_PUBLIC_SELECT, email: true } },
        _count: { select: { bookings: true } },
      },
    }),
    prisma.event.count({ where }),
  ]);

  return {
    meta: buildPaginationMeta(page, limit, total),
    data: events,
  };
};

const getEventById = async (eventId: string) => {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: {
      organizer: { select: ORGANIZER_PUBLIC_SELECT },
    },
  });

  if (!event) {
    throw new AppError(404, 'Event not found');
  }

  return event;
};

const updateEvent = async (
  eventId: string,
  user: AuthUserPayload,
  payload: UpdateEventInput
) => {
  const existing = await prisma.event.findUnique({
    where: { id: eventId },
  });

  if (!existing) {
    throw new AppError(404, 'Event not found');
  }

  // Ownership check: Organizers can only update their own events
  if (user.role !== Role.ADMIN && existing.organizerId !== user.userId) {
    throw new AppError(403, 'Forbidden: You can only edit your own events');
  }

  if (payload.totalSeats !== undefined) {
    const bookedSeats = existing.totalSeats - existing.availableSeats;
    if (payload.totalSeats < bookedSeats) {
      throw new AppError(
        400,
        `Total seats cannot be less than already booked seats (${bookedSeats})`
      );
    }

    const seatDelta = payload.totalSeats - existing.totalSeats;
    const { totalSeats, ...otherFields } = payload;

    return prisma.$transaction(async (tx) => {
      // Atomic relative update prevents overwriting concurrent ticket seat deductions
      const result = await tx.event.updateMany({
        where: {
          id: eventId,
          totalSeats: existing.totalSeats,
          ...(seatDelta < 0 ? { availableSeats: { gte: -seatDelta } } : {}),
        },
        data: {
          ...otherFields,
          totalSeats,
          availableSeats: { increment: seatDelta },
        },
      });

      if (result.count === 0) {
        throw new AppError(
          409,
          'Seat availability changed while updating this event. Please refresh and try again.'
        );
      }

      return tx.event.findUniqueOrThrow({
        where: { id: eventId },
        include: {
          organizer: { select: ORGANIZER_PUBLIC_SELECT },
        },
      });
    });
  }

  return prisma.event.update({
    where: { id: eventId },
    data: payload,
    include: {
      organizer: { select: ORGANIZER_PUBLIC_SELECT },
    },
  });
};

const deleteEvent = async (eventId: string, user: AuthUserPayload) => {
  const existing = await prisma.event.findUnique({
    where: { id: eventId },
  });

  if (!existing) {
    throw new AppError(404, 'Event not found');
  }

  // Ownership check: Organizers can only delete their own events
  if (user.role !== Role.ADMIN && existing.organizerId !== user.userId) {
    throw new AppError(403, 'Forbidden: You can only delete your own events');
  }

  const activeBookingsCount = await prisma.booking.count({
    where: {
      eventId,
      status: {
        in: [BookingStatus.PAID, BookingStatus.APPROVED, BookingStatus.COMPLETED],
      },
    },
  });

  if (activeBookingsCount > 0) {
    throw new AppError(
      409,
      'Cannot delete an event with active paid, approved, or completed bookings. Mark the event as CANCELLED instead.'
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.booking.deleteMany({
      where: {
        eventId,
        status: { in: [BookingStatus.PENDING, BookingStatus.CANCELLED] },
      },
    });
    await tx.event.delete({ where: { id: eventId } });
  });

  return { id: eventId };
};

export const EventService = {
  createEvent,
  getPublicEvents,
  getMyEvents,
  getAllEventsForAdmin,
  getEventById,
  updateEvent,
  deleteEvent,
};
