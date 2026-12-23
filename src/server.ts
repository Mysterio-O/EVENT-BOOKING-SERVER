import { Server } from 'http';
import { app } from './app';
import { env } from './config/env';

let server: Server;

const bootstrap = async (): Promise<void> => {
  server = app.listen(env.PORT, () => {
    console.log(
      `🚀 Event Ticket API running on http://localhost:${env.PORT} (${env.NODE_ENV})`
    );
  });
};

const shutdown = (signal: string): void => {
  console.log(`\n${signal} received. Shutting down server gracefully...`);
  if (server) {
    server.close(() => {
      console.log('HTTP server closed.');
      process.exit(0);
    });
  } else {
    process.exit(0);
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
