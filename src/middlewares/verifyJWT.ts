import { NextFunction, Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { AppError } from '../errors/AppError';
import { verifyToken } from '../utils/jwt';

/**
 * Authentication middleware: verifies the Bearer JWT and confirms
 * the user still exists and is not blocked in PostgreSQL.
 */
export const verifyJWT = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // Step 1: Extract "Bearer <token>" from the Authorization header
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'Unauthorized: Authentication token is required');
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      throw new AppError(401, 'Unauthorized: Authentication token is missing');
    }

    // Step 2: Verify JWT cryptographic signature and expiration
    const decoded = verifyToken(token);

    // Step 3: Check live user status in DB (handles deleted or blocked accounts)
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        role: true,
        isBlocked: true,
      },
    });

    if (!user) {
      throw new AppError(401, 'Unauthorized: User account no longer exists');
    }

    if (user.isBlocked) {
      throw new AppError(403, 'Forbidden: Your account has been blocked by an administrator');
    }

    // Step 4: Attach live user identity & role to req.user for downstream handlers
    req.user = {
      userId: user.id,
      email: user.email,
      role: user.role,
    };

    next();
  } catch (error) {
    next(error);
  }
};
