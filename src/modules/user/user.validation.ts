import { z } from 'zod';

export const updateProfileSchema = z.object({
  body: z
    .object({
      name: z
        .string()
        .trim()
        .min(2, 'Name must be at least 2 characters')
        .max(80, 'Name cannot exceed 80 characters')
        .optional(),
      avatarUrl: z
        .union([z.string().trim().url('Avatar must be a valid URL'), z.literal(''), z.null()])
        .optional(),
    })
    .refine((data) => data.name !== undefined || data.avatarUrl !== undefined, {
      message: 'Provide at least one field (name or avatarUrl) to update',
    }),
});

export const getUsersQuerySchema = z.object({
  query: z.object({
    search: z.string().trim().optional(),
    role: z.enum(['ATTENDEE', 'ORGANIZER', 'ADMIN']).optional(),
    isBlocked: z.enum(['true', 'false']).optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(50).optional(),
    sortBy: z.enum(['createdAt', 'name', 'email', 'role']).optional(),
    sortOrder: z.enum(['asc', 'desc']).optional(),
  }),
});

export const updateUserRoleSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid user ID format'),
  }),
  body: z.object({
    role: z.enum(['ATTENDEE', 'ORGANIZER', 'ADMIN'], {
      required_error: 'Role is required',
    }),
  }),
});

export const updateUserBlockSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid user ID format'),
  }),
  body: z.object({
    isBlocked: z.boolean({
      required_error: 'isBlocked boolean flag is required',
    }),
  }),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>['body'];
export type GetUsersQuery = z.infer<typeof getUsersQuerySchema>['query'];
