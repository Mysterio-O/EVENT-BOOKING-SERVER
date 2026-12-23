import { Prisma } from '@prisma/client';
import { env } from '../config/env';
import { FormattedError } from './handleZodError';

export const handlePrismaError = (
  err: Prisma.PrismaClientKnownRequestError | Prisma.PrismaClientValidationError
): FormattedError => {
  if (err instanceof Prisma.PrismaClientValidationError) {
    return {
      statusCode: 400,
      message: 'Invalid database query parameters',
      errorSources: [
        {
          path: 'database',
          message: 'One or more provided fields have an invalid type or value',
        },
      ],
    };
  }

  switch (err.code) {
    case 'P2002': {
      const target = Array.isArray(err.meta?.target)
        ? err.meta.target.join(', ')
        : String(err.meta?.target ?? 'field');

      return {
        statusCode: 409,
        message: `A record with this ${target} already exists`,
        errorSources: [
          {
            path: target,
            message: `${target} must be unique`,
          },
        ],
      };
    }

    case 'P2025':
      return {
        statusCode: 404,
        message: 'Requested record was not found',
        errorSources: [
          {
            path: 'id',
            message: String(err.meta?.cause ?? 'Record not found'),
          },
        ],
      };

    case 'P2003':
      return {
        statusCode: 409,
        message: 'Operation blocked by a related record constraint',
        errorSources: [
          {
            path: String(err.meta?.field_name ?? 'relation'),
            message: 'Related records prevent this operation',
          },
        ],
      };

    default:
      return {
        statusCode: 400,
        message: 'Database request error',
        errorSources: [
          {
            path: err.code,
            message:
              env.NODE_ENV === 'production'
                ? 'Database request could not be completed'
                : err.message,
          },
        ],
      };
  }
};
