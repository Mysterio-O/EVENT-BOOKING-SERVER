import { Prisma } from '@prisma/client';
import { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env';
import { AppError } from '../errors/AppError';
import { handlePrismaError } from '../errors/handlePrismaError';
import { ErrorSource, handleZodError } from '../errors/handleZodError';

export const globalErrorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  let statusCode = 500;
  let message = 'Internal server error';
  let errorSources: ErrorSource[] = [
    {
      path: '',
      message: 'Something went wrong',
    },
  ];

  if (err instanceof ZodError) {
    const formatted = handleZodError(err);
    statusCode = formatted.statusCode;
    message = formatted.message;
    errorSources = formatted.errorSources;
  } else if (
    err instanceof Prisma.PrismaClientKnownRequestError ||
    err instanceof Prisma.PrismaClientValidationError
  ) {
    const formatted = handlePrismaError(err);
    statusCode = formatted.statusCode;
    message = formatted.message;
    errorSources = formatted.errorSources;
  } else if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
    errorSources = [{ path: '', message: err.message }];
  } else if (
    err instanceof SyntaxError &&
    'status' in err &&
    (err as { status?: number }).status === 400 &&
    'body' in err
  ) {
    statusCode = 400;
    message = 'Invalid JSON payload';
    errorSources = [{ path: 'body', message: 'Malformed JSON syntax in request body' }];
  } else if (err?.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid authentication token';
    errorSources = [{ path: 'authorization', message }];
  } else if (err?.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Authentication token has expired';
    errorSources = [{ path: 'authorization', message }];
  } else if (err instanceof Error) {
    // Mask unexpected internal error details in production
    message =
      env.NODE_ENV === 'production'
        ? 'Internal server error'
        : err.message || message;
    errorSources = [{ path: '', message }];
  }

  res.status(statusCode).json({
    success: false,
    statusCode,
    message,
    errorSources,
    ...(env.NODE_ENV === 'development' ? { stack: err?.stack } : {}),
  });
};
