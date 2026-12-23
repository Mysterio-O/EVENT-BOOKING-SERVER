import { Server } from 'http';
import { app } from './app';
import { env } from './config/env';
import { prisma } from './config/prisma';

let server: Server;

const bootstrap = async (): Promise<void> => {
  try {
    await prisma.$connect();
    console.log('✅ Connected to PostgreSQL (Neon) via Prisma');

    server = app.listen(env.PORT, () => {
      console.log(
        `🚀 Event Ticket API running on http://localhost:${env.PORT} (${env.NODE_ENV})`
      );
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    await prisma.$disconnect();
    process.exit(1);
  }
};

const shutdown = (signal: string): void => {
  console.log(`\n${signal} received. Shutting down server gracefully...`);
  if (server) {
    server.close(async () => {
      await prisma.$disconnect();
      console.log('HTTP server & database connection closed.');
      process.exit(0);
    });
  } else {
    prisma.$disconnect().finally(() => process.exit(0));
  }
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  console.error('❌ Unhandled Promise Rejection:', reason);
  if (server) {
    server.close(() => process.exit(1));
  } else {
    process.exit(1);
  }
});

process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught Exception:', error);
  process.exit(1);
});

bootstrap();
