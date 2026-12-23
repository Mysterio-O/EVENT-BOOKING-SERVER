import { Request, Response } from 'express';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import { UserService } from './user.service';
import { GetUsersQuery } from './user.validation';

const updateMyProfile = catchAsync(async (req: Request, res: Response) => {
  const updatedUser = await UserService.updateMyProfile(
    req.user!.userId,
    req.body
  );

  sendResponse(res, {
    statusCode: 200,
    message: 'Profile updated successfully',
    data: updatedUser,
  });
});

const getAllUsers = catchAsync(async (req: Request, res: Response) => {
  const result = await UserService.getAllUsers(req.query as unknown as GetUsersQuery);

  sendResponse(res, {
    statusCode: 200,
    message: 'Users retrieved successfully',
    meta: result.meta,
    data: result.data,
  });
});

const updateUserRole = catchAsync(async (req: Request, res: Response) => {
  const updatedUser = await UserService.updateUserRole(
    req.params.id,
    req.body.role,
    req.user!.userId
  );

  sendResponse(res, {
    statusCode: 200,
    message: 'User role updated successfully',
    data: updatedUser,
  });
});

const updateUserBlockStatus = catchAsync(async (req: Request, res: Response) => {
  const updatedUser = await UserService.updateUserBlockStatus(
    req.params.id,
    req.body.isBlocked,
    req.user!.userId
  );

  sendResponse(res, {
    statusCode: 200,
    message: updatedUser.isBlocked
      ? 'User blocked successfully'
      : 'User unblocked successfully',
    data: updatedUser,
  });
});

export const UserController = {
  updateMyProfile,
  getAllUsers,
  updateUserRole,
  updateUserBlockStatus,
};
