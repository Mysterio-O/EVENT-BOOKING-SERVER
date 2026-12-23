import { Request, Response } from 'express';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import { StatsService } from './stats.service';

const getAttendeeStats = catchAsync(async (req: Request, res: Response) => {
  const stats = await StatsService.getAttendeeStats(req.user!.userId);

  sendResponse(res, {
    statusCode: 200,
    message: 'Attendee dashboard stats retrieved successfully',
    data: stats,
  });
});

const getOrganizerStats = catchAsync(async (req: Request, res: Response) => {
  const stats = await StatsService.getOrganizerStats(req.user!.userId);

  sendResponse(res, {
    statusCode: 200,
    message: 'Organizer dashboard stats retrieved successfully',
    data: stats,
  });
});

const getAdminStats = catchAsync(async (_req: Request, res: Response) => {
  const stats = await StatsService.getAdminStats();

  sendResponse(res, {
    statusCode: 200,
    message: 'Admin platform stats retrieved successfully',
    data: stats,
  });
});

export const StatsController = {
  getAttendeeStats,
  getOrganizerStats,
  getAdminStats,
};
