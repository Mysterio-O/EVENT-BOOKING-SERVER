import {
  AuthProvider,
  BookingStatus,
  EventCategory,
  EventStatus,
  PaymentStatus,
  PrismaClient,
  Role,
} from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const daysFromNow = (days: number): Date =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000);

async function main() {
  console.log('🌱 Seeding Event Ticket Booking Platform database...');

  const [adminHash, organizerHash, attendeeHash] = await Promise.all([
    bcrypt.hash('Admin@123', 10),
    bcrypt.hash('Organizer@123', 10),
    bcrypt.hash('Attendee@123', 10),
  ]);

  // 1. Seed Users (idempotent via upsert on email)
  const admin = await prisma.user.upsert({
    where: { email: 'admin@eventhive.dev' },
    update: {},
    create: {
      name: 'System Admin',
      email: 'admin@eventhive.dev',
      passwordHash: adminHash,
      role: Role.ADMIN,
      authProvider: AuthProvider.CREDENTIALS,
      avatarUrl: 'https://api.dicebear.com/9.x/initials/svg?seed=SA',
    },
  });

  const organizer1 = await prisma.user.upsert({
    where: { email: 'organizer@eventhive.dev' },
    update: {},
    create: {
      name: 'Aria Rahman',
      email: 'organizer@eventhive.dev',
      passwordHash: organizerHash,
      role: Role.ORGANIZER,
      authProvider: AuthProvider.CREDENTIALS,
      avatarUrl: 'https://api.dicebear.com/9.x/initials/svg?seed=AR',
    },
  });

  const organizer2 = await prisma.user.upsert({
    where: { email: 'studio@eventhive.dev' },
    update: {},
    create: {
      name: 'Tariq Hasan',
      email: 'studio@eventhive.dev',
      passwordHash: organizerHash,
      role: Role.ORGANIZER,
      authProvider: AuthProvider.CREDENTIALS,
      avatarUrl: 'https://api.dicebear.com/9.x/initials/svg?seed=TH',
    },
  });

  const attendee1 = await prisma.user.upsert({
    where: { email: 'attendee@eventhive.dev' },
    update: {},
    create: {
      name: 'Nadia Karim',
      email: 'attendee@eventhive.dev',
      passwordHash: attendeeHash,
      role: Role.ATTENDEE,
      authProvider: AuthProvider.CREDENTIALS,
      avatarUrl: 'https://api.dicebear.com/9.x/initials/svg?seed=NK',
    },
  });

  const attendee2 = await prisma.user.upsert({
    where: { email: 'rafi@eventhive.dev' },
    update: {},
    create: {
      name: 'Rafi Ahmed',
      email: 'rafi@eventhive.dev',
      passwordHash: attendeeHash,
      role: Role.ATTENDEE,
      authProvider: AuthProvider.CREDENTIALS,
      avatarUrl: 'https://api.dicebear.com/9.x/initials/svg?seed=RA',
    },
  });

  // 2. Seed 8 Realistic Events across categories & cities
  const seedEvents = [
    {
      title: 'Full-Stack Next.js & Cloud Summit 2027',
      description:
        'A full-day engineering conference featuring live architecture deep dives on Next.js App Router, PostgreSQL scaling, and production security patterns.',
      category: EventCategory.CONFERENCE,
      venue: 'Bangabandhu International Conference Center',
      city: 'Dhaka',
      eventDate: daysFromNow(14),
      imageUrl: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200&q=80',
      price: 75,
      totalSeats: 120,
      availableSeats: 115, // 5 seats booked below
      organizerId: organizer1.id,
    },
    {
      title: 'Midnight Indie & Acoustic Live Concert',
      description:
        'An intimate open-air concert bringing together five acclaimed indie bands and acoustic soloists under the city lights.',
      category: EventCategory.CONCERT,
      venue: 'Hatirjheel Amphitheatre',
      city: 'Dhaka',
      eventDate: daysFromNow(21),
      imageUrl: 'https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?w=1200&q=80',
      price: 45,
      totalSeats: 200,
      availableSeats: 196, // 4 seats booked below
      organizerId: organizer1.id,
    },
    {
      title: 'Hands-On TypeScript & Prisma Mastery Workshop',
      description:
        'Interactive 6-hour coding lab covering relational schema modeling, atomic database transactions, and clean Express modular architecture.',
      category: EventCategory.WORKSHOP,
      venue: 'Banani Innovation Hub',
      city: 'Dhaka',
      eventDate: daysFromNow(10),
      imageUrl: 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=1200&q=80',
      price: 35,
      totalSeats: 40,
      availableSeats: 38, // 2 seats booked below
      organizerId: organizer1.id,
    },
    {
      title: 'Chattogram Founders & Makers Meetup',
      description:
        'Connect with SaaS founders, product designers, and indie hackers over lightning talks, live product demos, and curated networking.',
      category: EventCategory.MEETUP,
      venue: 'Agrabad Tech Lounge',
      city: 'Chattogram',
      eventDate: daysFromNow(18),
      imageUrl: 'https://images.unsplash.com/photo-1515187029135-18ee286d815b?w=1200&q=80',
      price: 15,
      totalSeats: 80,
      availableSeats: 80,
      organizerId: organizer2.id,
    },
    {
      title: 'Premier City Futsal Championship Finals',
      description:
        'Watch the top four regional futsal squads compete for the championship trophy with live commentary and fan zone access.',
      category: EventCategory.SPORTS,
      venue: 'Sylhet Indoor Arena',
      city: 'Sylhet',
      eventDate: daysFromNow(25),
      imageUrl: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=1200&q=80',
      price: 20,
      totalSeats: 150,
      availableSeats: 147, // 3 seats booked below
      organizerId: organizer2.id,
    },
    {
      title: 'AI Product Design & Prototyping Bootcamp',
      description:
        'Learn how to take AI-powered web products from user research to shippable interactive prototypes in one intensive weekend.',
      category: EventCategory.WORKSHOP,
      venue: 'Gulshan Design Studio',
      city: 'Dhaka',
      eventDate: daysFromNow(30),
      imageUrl: 'https://images.unsplash.com/photo-1531482615713-2afd69097998?w=1200&q=80',
      price: 60,
      totalSeats: 50,
      availableSeats: 50,
      organizerId: organizer2.id,
    },
    {
      title: 'Global FinTech & Payments Architecture Forum',
      description:
        'Deep technical talks on Stripe checkout flows, idempotent payment systems, fraud mitigation, and multi-currency compliance.',
      category: EventCategory.CONFERENCE,
      venue: 'Marina Bay Convention Hall',
      city: 'Singapore',
      eventDate: daysFromNow(40),
      imageUrl: 'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?w=1200&q=80',
      price: 149,
      totalSeats: 250,
      availableSeats: 248, // 2 seats booked below
      organizerId: organizer1.id,
    },
    {
      title: 'Street Food, Vinyl & Photography Night Market',
      description:
        'An evening festival celebrating local culinary creators, analog photography exhibitions, and curated vinyl DJ sets.',
      category: EventCategory.OTHER,
      venue: 'Dhanmondi Lake Pavilion',
      city: 'Dhaka',
      eventDate: daysFromNow(12),
      imageUrl: 'https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?w=1200&q=80',
      price: 18,
      totalSeats: 100,
      availableSeats: 100,
      organizerId: organizer2.id,
    },
  ];

  const createdEvents: Record<string, { id: string; price: number }> = {};

  for (const ev of seedEvents) {
    const existing = await prisma.event.findFirst({
      where: { title: ev.title, organizerId: ev.organizerId },
    });

    if (existing) {
      createdEvents[ev.title] = { id: existing.id, price: Number(existing.price) };
    } else {
      const created = await prisma.event.create({
        data: {
          ...ev,
          status: EventStatus.PUBLISHED,
        },
      });
      createdEvents[ev.title] = { id: created.id, price: Number(created.price) };
    }
  }

  // 3. Seed Sample Bookings (idempotent via unique stripeSessionId)
  const seedBookings = [
    {
      stripeSessionId: 'cs_test_seed_summit_001',
      userId: attendee1.id,
      eventTitle: 'Full-Stack Next.js & Cloud Summit 2027',
      quantity: 2,
      status: BookingStatus.APPROVED,
      paymentStatus: PaymentStatus.PAID,
      attendeePhone: '+8801711000001',
      notes: 'Vegetarian lunch preference',
    },
    {
      stripeSessionId: 'cs_test_seed_summit_002',
      userId: attendee2.id,
      eventTitle: 'Full-Stack Next.js & Cloud Summit 2027',
      quantity: 3,
      status: BookingStatus.PAID,
      paymentStatus: PaymentStatus.PAID,
      attendeePhone: '+8801711000002',
      notes: 'Team passes for 3 engineers',
    },
    {
      stripeSessionId: 'cs_test_seed_concert_001',
      userId: attendee1.id,
      eventTitle: 'Midnight Indie & Acoustic Live Concert',
      quantity: 4,
      status: BookingStatus.PAID,
      paymentStatus: PaymentStatus.PAID,
      attendeePhone: '+8801711000001',
      notes: 'Front lawn group tickets',
    },
    {
      stripeSessionId: 'cs_test_seed_workshop_001',
      userId: attendee1.id,
      eventTitle: 'Hands-On TypeScript & Prisma Mastery Workshop',
      quantity: 2,
      status: BookingStatus.COMPLETED,
      paymentStatus: PaymentStatus.PAID,
      attendeePhone: '+8801711000001',
      notes: 'Completed check-in at desk A',
    },
    {
      stripeSessionId: 'cs_test_seed_sports_001',
      userId: attendee2.id,
      eventTitle: 'Premier City Futsal Championship Finals',
      quantity: 3,
      status: BookingStatus.APPROVED,
      paymentStatus: PaymentStatus.PAID,
      attendeePhone: '+8801711000002',
      notes: 'East stand seats',
    },
    {
      stripeSessionId: 'cs_test_seed_fintech_001',
      userId: attendee2.id,
      eventTitle: 'Global FinTech & Payments Architecture Forum',
      quantity: 2,
      status: BookingStatus.PAID,
      paymentStatus: PaymentStatus.PAID,
      attendeePhone: '+8801711000002',
      notes: 'VIP track access',
    },
    {
      stripeSessionId: 'cs_test_seed_pending_001',
      userId: attendee1.id,
      eventTitle: 'Chattogram Founders & Makers Meetup',
      quantity: 1,
      status: BookingStatus.PENDING,
      paymentStatus: PaymentStatus.UNPAID,
      attendeePhone: '+8801711000001',
      notes: 'Awaiting Stripe checkout completion',
    },
  ];

  for (const b of seedBookings) {
    const ev = createdEvents[b.eventTitle];
    if (!ev) continue;

    await prisma.booking.upsert({
      where: { stripeSessionId: b.stripeSessionId },
      update: {},
      create: {
        userId: b.userId,
        eventId: ev.id,
        quantity: b.quantity,
        unitPrice: ev.price,
        totalAmount: Number((ev.price * b.quantity).toFixed(2)),
        attendeePhone: b.attendeePhone,
        notes: b.notes,
        status: b.status,
        paymentStatus: b.paymentStatus,
        stripeSessionId: b.stripeSessionId,
        paidAt: b.paymentStatus === PaymentStatus.PAID ? new Date() : null,
      },
    });
  }

  console.log('✅ Seed completed successfully!');
  console.log('   Admin:     admin@eventhive.dev / Admin@123', `(id: ${admin.id})`);
  console.log('   Organizer: organizer@eventhive.dev / Organizer@123');
  console.log('   Attendee:  attendee@eventhive.dev / Attendee@123');
}

main()
  .catch((error) => {
    console.error('❌ Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
