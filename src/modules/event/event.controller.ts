import { Request, Response } from 'express';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import { EventService } from './event.service';
import {
  AdminEventsQuery,
  MyEventsQuery,
  PublicEventsQuery,
} from './event.validation';

const createEvent = catchAsync(async (req: Request, res: Response) => {
  const event = await EventService.createEvent(req.user!.userId, req.body);

  sendResponse(res, {
    statusCode: 201,
    message: 'Event created successfully',
    data: event,
  });
});

const getPublicEvents = catchAsync(async (req: Request, res: Response) => {
  const result = await EventService.getPublicEvents(
    req.query as unknown as PublicEventsQuery
  );

  sendResponse(res, {
    statusCode: 200,
    message: 'Events retrieved successfully',
    meta: result.meta,
    data: result.data,
  });
});

const getMyEvents = catchAsync(async (req: Request, res: Response) => {
  const result = await EventService.getMyEvents(
    req.user!.userId,
    req.query as unknown as MyEventsQuery
  );

  sendResponse(res, {
    statusCode: 200,
    message: 'Organizer events retrieved successfully',
    meta: result.meta,
    data: result.data,
  });
});

const getAllEventsForAdmin = catchAsync(async (req: Request, res: Response) => {
  const result = await EventService.getAllEventsForAdmin(
    req.query as unknown as AdminEventsQuery
  );

  sendResponse(res, {
    statusCode: 200,
    message: 'All platform events retrieved successfully',
    meta: result.meta,
    data: result.data,
  });
});

const getEventById = catchAsync(async (req: Request, res: Response) => {
  const event = await EventService.getEventById(req.params.id);

  sendResponse(res, {
    statusCode: 200,
    message: 'Event details retrieved successfully',
    data: event,
  });
});

const updateEvent = catchAsync(async (req: Request, res: Response) => {
  const event = await EventService.updateEvent(
    req.params.id,
    req.user!,
    req.body
  );

  sendResponse(res, {
    statusCode: 200,
    message: 'Event updated successfully',
    data: event,
  });
});

const deleteEvent = catchAsync(async (req: Request, res: Response) => {
  const result = await EventService.deleteEvent(req.params.id, req.user!);

  sendResponse(res, {
    statusCode: 200,
    message: 'Event deleted successfully',
    data: result,
  });
});

export const EventController = {
  createEvent,
  getPublicEvents,
  getMyEvents,
  getAllEventsForAdmin,
  getEventById,
  updateEvent,
  deleteEvent,
};
