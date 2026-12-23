import {
  BookingStatus,
  EventCategory,
  EventStatus,
  PaymentStatus,
  Role,
} from '@prisma/client';
import { prisma } from '../../config/prisma';

const getAttendeeStats = async (userId: string) => {
  const now = new Date();

  const [
    totalBookings,
    upcomingTicketAgg,
    completedEvents,
    spentAgg,
    statusGroups,
    recentBookings,
  ] = await Promise.all([
    prisma.booking.count({ where: { userId } }),
    prisma.booking.aggregate({
      where: {
        userId,
        status: { in: [BookingStatus.PAID, BookingStatus.APPROVED] },
        event: {
          eventDate: { gte: now },
          status: EventStatus.PUBLISHED,
        },
      },
      _sum: { quantity: true },
    }),
    prisma.booking.count({
      where: { userId, status: BookingStatus.COMPLETED },
    }),
    prisma.booking.aggregate({
      where: { userId, paymentStatus: PaymentStatus.PAID },
      _sum: { totalAmount: true },
    }),
    prisma.booking.groupBy({
      by: ['status'],
      where: { userId },
      _count: { _all: true },
    }),
    prisma.booking.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: {
        event: {
          select: {
            id: true,
            title: true,
            venue: true,
            city: true,
            eventDate: true,
            imageUrl: true,
            category: true,
          },
        },
      },
    }),
  ]);

  const statusCounts = statusGroups.reduce<Record<string, number>>((acc, row) => {
    acc[row.status] = row._count._all;
    return acc;
  }, {});

  return {
    summary: {
      totalBookings,
      upcomingTickets: upcomingTicketAgg._sum.quantity ?? 0,
      completedEvents,
      totalSpent: Number(spentAgg._sum.totalAmount ?? 0),
    },
    statusCounts,
    recentBookings,
  };
};

const getOrganizerStats = async (organizerId: string) => {
  const [
    totalEvents,
    publishedEvents,
    paidAgg,
    pendingApprovals,
    organizerEvents,
  ] = await Promise.all([
    prisma.event.count({ where: { organizerId } }),
    prisma.event.count({
      where: { organizerId, status: EventStatus.PUBLISHED },
    }),
    prisma.booking.aggregate({
      where: {
        event: { organizerId },
        paymentStatus: PaymentStatus.PAID,
      },
      _sum: {
        quantity: true,
        totalAmount: true,
      },
    }),
    prisma.booking.count({
      where: {
        event: { organizerId },
        status: BookingStatus.PAID,
      },
    }),
    prisma.event.findMany({
      where: { organizerId },
      orderBy: { createdAt: 'desc' },
      take: 8,
      select: {
        id: true,
        title: true,
        totalSeats: true,
        availableSeats: true,
        bookings: {
          where: { paymentStatus: PaymentStatus.PAID },
          select: {
            quantity: true,
            totalAmount: true,
          },
        },
      },
    }),
  ]);

  const revenueByEvent = organizerEvents.map((ev) => {
    const ticketsSold = ev.bookings.reduce((sum, b) => sum + b.quantity, 0);
    const revenue = ev.bookings.reduce(
      (sum, b) => sum + Number(b.totalAmount),
      0
    );

    return {
      eventId: ev.id,
      title: ev.title,
      ticketsSold,
      revenue: Number(revenue.toFixed(2)),
      totalSeats: ev.totalSeats,
      availableSeats: ev.availableSeats,
    };
  });

  return {
    summary: {
      totalEvents,
      publishedEvents,
      ticketsSold: paidAgg._sum.quantity ?? 0,
      grossRevenue: Number(paidAgg._sum.totalAmount ?? 0),
      pendingApprovals,
    },
    revenueByEvent,
  };
};

const getAdminStats = async () => {
  const [
    userRoleGroups,
    blockedUsers,
    eventStatusGroups,
    bookingStatusGroups,
    revenueAgg,
    categoryRevenueRows,
    recentPayments,
  ] = await Promise.all([
    prisma.user.groupBy({
      by: ['role'],
      _count: { _all: true },
    }),
    prisma.user.count({ where: { isBlocked: true } }),
    prisma.event.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
    prisma.booking.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
    prisma.booking.aggregate({
      where: { paymentStatus: PaymentStatus.PAID },
      _sum: { totalAmount: true, quantity: true },
    }),
    prisma.$queryRaw<
      Array<{
        category: EventCategory;
        bookingsCount: number;
        ticketsSold: number;
        revenue: number;
      }>
    >`
      SELECT
        e.category AS category,
        COUNT(b.id)::int AS "bookingsCount",
        COALESCE(SUM(b.quantity), 0)::int AS "ticketsSold",
        COALESCE(SUM(b."totalAmount"), 0)::float AS revenue
      FROM bookings b
      INNER JOIN events e ON e.id = b."eventId"
      WHERE b."paymentStatus" = 'PAID'::"PaymentStatus"
      GROUP BY e.category
    `,
    prisma.booking.findMany({
      where: {
        paymentStatus: { in: [PaymentStatus.PAID, PaymentStatus.REFUNDED] },
      },
      orderBy: { updatedAt: 'desc' },
      take: 6,
      include: {
        user: { select: { id: true, name: true, email: true } },
        event: { select: { id: true, title: true, category: true } },
      },
    }),
  ]);

  const roleMap = userRoleGroups.reduce<Record<Role, number>>(
    (acc, row) => {
      acc[row.role] = row._count._all;
      return acc;
    },
    { ATTENDEE: 0, ORGANIZER: 0, ADMIN: 0 }
  );

  const eventMap = eventStatusGroups.reduce<Record<EventStatus, number>>(
    (acc, row) => {
      acc[row.status] = row._count._all;
      return acc;
    },
    { PUBLISHED: 0, CANCELLED: 0 }
  );

  const bookingMap = bookingStatusGroups.reduce<Record<BookingStatus, number>>(
    (acc, row) => {
      acc[row.status] = row._count._all;
      return acc;
    },
    { PENDING: 0, PAID: 0, APPROVED: 0, COMPLETED: 0, CANCELLED: 0 }
  );

  const categoryTotals: Record<
    EventCategory,
    { category: EventCategory; bookingsCount: number; ticketsSold: number; revenue: number }
  > = {
    CONFERENCE: { category: 'CONFERENCE', bookingsCount: 0, ticketsSold: 0, revenue: 0 },
    WORKSHOP: { category: 'WORKSHOP', bookingsCount: 0, ticketsSold: 0, revenue: 0 },
    CONCERT: { category: 'CONCERT', bookingsCount: 0, ticketsSold: 0, revenue: 0 },
    SPORTS: { category: 'SPORTS', bookingsCount: 0, ticketsSold: 0, revenue: 0 },
    MEETUP: { category: 'MEETUP', bookingsCount: 0, ticketsSold: 0, revenue: 0 },
    OTHER: { category: 'OTHER', bookingsCount: 0, ticketsSold: 0, revenue: 0 },
  };

  for (const row of categoryRevenueRows) {
    const entry = categoryTotals[row.category];
    if (entry) {
      entry.bookingsCount = Number(row.bookingsCount);
      entry.ticketsSold = Number(row.ticketsSold);
      entry.revenue = Number(Number(row.revenue).toFixed(2));
    }
  }

  return {
    users: {
      total: roleMap.ATTENDEE + roleMap.ORGANIZER + roleMap.ADMIN,
      attendees: roleMap.ATTENDEE,
      organizers: roleMap.ORGANIZER,
      admins: roleMap.ADMIN,
      blocked: blockedUsers,
    },
    events: {
      total: eventMap.PUBLISHED + eventMap.CANCELLED,
      published: eventMap.PUBLISHED,
      cancelled: eventMap.CANCELLED,
    },
    bookings: {
      total:
        bookingMap.PENDING +
        bookingMap.PAID +
        bookingMap.APPROVED +
        bookingMap.COMPLETED +
        bookingMap.CANCELLED,
      pending: bookingMap.PENDING,
      paid: bookingMap.PAID,
      approved: bookingMap.APPROVED,
      completed: bookingMap.COMPLETED,
      cancelled: bookingMap.CANCELLED,
    },
    revenue: {
      totalRevenue: Number(revenueAgg._sum.totalAmount ?? 0),
      totalTicketsSold: revenueAgg._sum.quantity ?? 0,
    },
    revenueByCategory: Object.values(categoryTotals),
    recentPayments,
  };
};

export const StatsService = {
  getAttendeeStats,
  getOrganizerStats,
  getAdminStats,
};
