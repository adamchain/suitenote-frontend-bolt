import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/errors';
import { sendError } from '../utils/response';
import { HTTP_STATUS, ERROR_CODES } from '@standard/shared';
import { config } from '../config';

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Log error with details for validation errors
  const errorLog: Record<string, unknown> = {
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
  };

  // Include validation details if present
  if (err instanceof AppError && err.details) {
    errorLog.details = err.details;
  }

  console.error('Error:', errorLog);

  // Handle operational errors (expected errors)
  if (err instanceof AppError) {
    sendError(res, err.message, err.statusCode, err.code, err.details);
    return;
  }

  // Handle Mongoose validation errors
  if (err.name === 'ValidationError') {
    sendError(
      res,
      'Validation failed',
      HTTP_STATUS.UNPROCESSABLE_ENTITY,
      ERROR_CODES.VALIDATION_ERROR,
      { errors: err.message }
    );
    return;
  }

  // Handle Mongoose duplicate key errors
  if (err.name === 'MongoServerError' && (err as any).code === 11000) {
    sendError(
      res,
      'Duplicate entry',
      HTTP_STATUS.CONFLICT,
      ERROR_CODES.ALREADY_EXISTS
    );
    return;
  }

  // Handle JWT errors
  if (err.name === 'JsonWebTokenError') {
    sendError(
      res,
      'Invalid token',
      HTTP_STATUS.UNAUTHORIZED,
      ERROR_CODES.TOKEN_INVALID
    );
    return;
  }

  if (err.name === 'TokenExpiredError') {
    sendError(
      res,
      'Token expired',
      HTTP_STATUS.UNAUTHORIZED,
      ERROR_CODES.TOKEN_EXPIRED
    );
    return;
  }

  // Handle unknown/programming errors
  const message = config.env === 'production'
    ? 'An unexpected error occurred'
    : err.message;

  sendError(
    res,
    message,
    HTTP_STATUS.INTERNAL_SERVER_ERROR,
    ERROR_CODES.INTERNAL_ERROR
  );
}

// Handle 404 for undefined routes
export function notFoundHandler(req: Request, res: Response): void {
  sendError(
    res,
    `Route ${req.method} ${req.path} not found`,
    HTTP_STATUS.NOT_FOUND,
    ERROR_CODES.NOT_FOUND
  );
}
