import { Router } from 'express';
import { validateRequest } from '../../middlewares/validateRequest';
import { verifyJWT } from '../../middlewares/verifyJWT';
import { verifyRole } from '../../middlewares/verifyRole';
import { UserController } from './user.controller';
import {
  getUsersQuerySchema,
  updateProfileSchema,
  updateUserBlockSchema,
  updateUserRoleSchema,
} from './user.validation';

const router = Router();

// Logged-in user updates their own profile
router.patch(
  '/me',
  verifyJWT,
  validateRequest(updateProfileSchema),
  UserController.updateMyProfile
);

// Admin-only user management routes
router.get(
  '/',
  verifyJWT,
  verifyRole('ADMIN'),
  validateRequest(getUsersQuerySchema),
  UserController.getAllUsers
);

router.patch(
  '/:id/role',
  verifyJWT,
  verifyRole('ADMIN'),
  validateRequest(updateUserRoleSchema),
  UserController.updateUserRole
);

router.patch(
  '/:id/block',
  verifyJWT,
  verifyRole('ADMIN'),
  validateRequest(updateUserBlockSchema),
  UserController.updateUserBlockStatus
);

export const userRoutes = router;
