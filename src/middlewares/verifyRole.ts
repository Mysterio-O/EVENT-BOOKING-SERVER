import { Role } from '@prisma/client';
import { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError';

/**
 * Role-Based Access Control (RBAC) middleware factory.
 * Always place this AFTER verifyJWT on protected routes.
 *
 * Example: router.get('/users', verifyJWT, verifyRole('ADMIN'), controller.getAll)
 */
export const verifyRole = (...allowedRoles: Role[]) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    // Guard against forgetting verifyJWT before verifyRole
    if (!req.user) {
      return next(new AppError(401, 'Unauthorized: Please log in first'));
    }

    // 401 = "Who are you?" | 403 = "I know who you are, but you lack permission"
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          403,
          `Forbidden: Requires ${allowedRoles.join(' or ')} role to access this resource`
        )
      );
    }

    next();
  };
};
