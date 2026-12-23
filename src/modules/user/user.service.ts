import { Prisma, Role } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../errors/AppError';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination';
import { GetUsersQuery, UpdateProfileInput } from './user.validation';

const USER_SAFE_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  authProvider: true,
  avatarUrl: true,
  isBlocked: true,
  createdAt: true,
  updatedAt: true,
} as const;

const ALLOWED_SORT_FIELDS = ['createdAt', 'name', 'email', 'role'] as const;

const updateMyProfile = async (userId: string, payload: UpdateProfileInput) => {
  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(payload.name !== undefined ? { name: payload.name } : {}),
      ...(payload.avatarUrl !== undefined
        ? { avatarUrl: payload.avatarUrl === '' ? null : payload.avatarUrl }
        : {}),
    },
    select: USER_SAFE_SELECT,
  });

  return updatedUser;
};

const getAllUsers = async (query: GetUsersQuery) => {
  const { page, limit, skip, sortBy, sortOrder } = parsePagination(
    query,
    ALLOWED_SORT_FIELDS,
    'createdAt',
    'desc'
  );

  const where: Prisma.UserWhereInput = {};

  if (query.search) {
    where.OR = [
      { name: { contains: query.search, mode: 'insensitive' } },
      { email: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  if (query.role) {
    where.role = query.role;
  }

  if (query.isBlocked !== undefined) {
    where.isBlocked = query.isBlocked === 'true';
  }

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      select: {
        ...USER_SAFE_SELECT,
        _count: {
          select: {
            organizedEvents: true,
            bookings: true,
          },
        },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return {
    meta: buildPaginationMeta(page, limit, total),
    data: users,
  };
};

const updateUserRole = async (
  targetUserId: string,
  role: Role,
  adminUserId: string
) => {
  if (targetUserId === adminUserId) {
    throw new AppError(400, 'You cannot change your own role');
  }

  const existingUser = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true },
  });

  if (!existingUser) {
    throw new AppError(404, 'User not found');
  }

  return prisma.user.update({
    where: { id: targetUserId },
    data: { role },
    select: USER_SAFE_SELECT,
  });
};

const updateUserBlockStatus = async (
  targetUserId: string,
  isBlocked: boolean,
  adminUserId: string
) => {
  if (targetUserId === adminUserId) {
    throw new AppError(400, 'You cannot block or unblock your own account');
  }

  const existingUser = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true },
  });

  if (!existingUser) {
    throw new AppError(404, 'User not found');
  }

  return prisma.user.update({
    where: { id: targetUserId },
    data: { isBlocked },
    select: USER_SAFE_SELECT,
  });
};

export const UserService = {
  updateMyProfile,
  getAllUsers,
  updateUserRole,
  updateUserBlockStatus,
};
