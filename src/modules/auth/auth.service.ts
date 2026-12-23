import { AuthProvider, Role, User } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import { env } from '../../config/env';
import { prisma } from '../../config/prisma';
import { AppError } from '../../errors/AppError';
import { signToken } from '../../utils/jwt';
import { LoginInput, RegisterInput } from './auth.validation';

const SALT_ROUNDS = 10;

type SafeUser = Omit<User, 'passwordHash'>;

const sanitizeUser = (user: User): SafeUser => {
  const { passwordHash: _passwordHash, ...safeUser } = user;
  return safeUser;
};

const buildAuthResponse = (user: User) => {
  const accessToken = signToken({
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  return {
    accessToken,
    user: sanitizeUser(user),
  };
};

const register = async (payload: RegisterInput) => {
  const existingUser = await prisma.user.findUnique({
    where: { email: payload.email },
  });

  if (existingUser) {
    throw new AppError(409, 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(payload.password, SALT_ROUNDS);

  const createdUser = await prisma.user.create({
    data: {
      name: payload.name,
      email: payload.email,
      passwordHash,
      role: payload.role as Role,
      authProvider: AuthProvider.CREDENTIALS,
    },
  });

  return buildAuthResponse(createdUser);
};

const login = async (payload: LoginInput) => {
  const user = await prisma.user.findUnique({
    where: { email: payload.email },
  });

  if (!user) {
    throw new AppError(401, 'Invalid email or password');
  }

  if (!user.passwordHash) {
    throw new AppError(
      401,
      'This account was created with Google. Please sign in using Google.'
    );
  }

  const isPasswordValid = await bcrypt.compare(payload.password, user.passwordHash);
  if (!isPasswordValid) {
    throw new AppError(401, 'Invalid email or password');
  }

  if (user.isBlocked) {
    throw new AppError(403, 'Your account has been blocked by an administrator');
  }

  return buildAuthResponse(user);
};

const googleLogin = async (idToken: string) => {
  if (!env.GOOGLE_CLIENT_ID) {
    throw new AppError(500, 'Google OAuth is not configured on the server');
  }

  const googleClient = new OAuth2Client(env.GOOGLE_CLIENT_ID);

  let ticket;
  try {
    ticket = await googleClient.verifyIdToken({
      idToken,
      audience: env.GOOGLE_CLIENT_ID,
    });
  } catch {
    throw new AppError(401, 'Invalid or expired Google ID token');
  }

  const googlePayload = ticket.getPayload();
  if (!googlePayload || !googlePayload.email || !googlePayload.sub) {
    throw new AppError(401, 'Unable to read Google account profile');
  }

  if (googlePayload.email_verified === false) {
    throw new AppError(401, 'Google email address is not verified');
  }

  const normalizedEmail = googlePayload.email.toLowerCase();
  const googleId = googlePayload.sub;
  const name = googlePayload.name || normalizedEmail.split('@')[0];
  const avatarUrl = googlePayload.picture || null;

  let user = await prisma.user.findFirst({
    where: {
      OR: [{ googleId }, { email: normalizedEmail }],
    },
  });

  if (user) {
    if (user.isBlocked) {
      throw new AppError(403, 'Your account has been blocked by an administrator');
    }

    if (!user.googleId || (!user.avatarUrl && avatarUrl)) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          googleId: user.googleId ?? googleId,
          avatarUrl: user.avatarUrl ?? avatarUrl,
        },
      });
    }
  } else {
    user = await prisma.user.create({
      data: {
        name,
        email: normalizedEmail,
        googleId,
        avatarUrl,
        role: Role.ATTENDEE,
        authProvider: AuthProvider.GOOGLE,
      },
    });
  }

  return buildAuthResponse(user);
};

const getMe = async (userId: string) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new AppError(404, 'User not found');
  }

  return sanitizeUser(user);
};

export const AuthService = {
  register,
  login,
  googleLogin,
  getMe,
};
