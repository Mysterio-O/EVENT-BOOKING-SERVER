import cors from 'cors';
import express, { Application } from 'express';
import { env } from './config/env';
import { AppError } from './errors/AppError';
import { globalErrorHandler } from './middlewares/globalErrorHandler';
import { notFound } from './middlewares/notFound';
import { apiV1Router } from './routes';
import { sendResponse } from './utils/sendResponse';

export const app: Application = express();

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow server-to-server / Postman / curl requests with no Origin header
      if (!origin || env.ALLOWED_ORIGINS.includes(origin)) {
        return callback(null, true);
      }
      return callback(new AppError(403, `CORS blocked for origin: ${origin}`));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/', (_req, res) => {
  sendResponse(res, {
    statusCode: 200,
    message: 'Welcome to the Event Ticket Booking Platform API',
    data: {
      version: 'v1',
      health: '/api/v1/health',
    },
  });
});

app.use('/api/v1', apiV1Router);

app.use(notFound);
app.use(globalErrorHandler);

export default app;
