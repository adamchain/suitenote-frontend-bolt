import { Response } from 'express';
import { ApiResponse, ApiError, ResponseMeta, HTTP_STATUS } from '@standard/shared';

export function sendSuccess<T>(
  res: Response,
  data: T,
  statusCode: number = HTTP_STATUS.OK,
  meta?: ResponseMeta
): void {
  const response: ApiResponse<T> = {
    success: true,
    data,
    meta,
  };
  res.status(statusCode).json(response);
}

export function sendCreated<T>(res: Response, data: T): void {
  sendSuccess(res, data, HTTP_STATUS.CREATED);
}

export function sendNoContent(res: Response): void {
  res.status(HTTP_STATUS.NO_CONTENT).send();
}

export function sendError(
  res: Response,
  message: string,
  statusCode: number = HTTP_STATUS.INTERNAL_SERVER_ERROR,
  code: string = 'INTERNAL_ERROR',
  details?: Record<string, unknown>
): void {
  const error: ApiError = {
    code,
    message,
    details,
  };
  const response: ApiResponse<null> = {
    success: false,
    error,
  };
  res.status(statusCode).json(response);
}

export function sendPaginated<T>(
  res: Response,
  data: T[],
  total: number,
  page: number,
  limit: number
): void {
  const meta: ResponseMeta = {
    page,
    limit,
    total,
    hasMore: page * limit < total,
  };
  sendSuccess(res, data, HTTP_STATUS.OK, meta);
}
