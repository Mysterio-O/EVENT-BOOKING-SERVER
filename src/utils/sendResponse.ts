import { Response } from 'express';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface ApiResponsePayload<T> {
  statusCode: number;
  message: string;
  meta?: PaginationMeta;
  data?: T;
}

export const sendResponse = <T>(
  res: Response,
  payload: ApiResponsePayload<T>
): void => {
  const { statusCode, message, meta, data } = payload;

  res.status(statusCode).json({
    success: true,
    statusCode,
    message,
    ...(meta ? { meta } : {}),
    data: data ?? null,
  });
};
