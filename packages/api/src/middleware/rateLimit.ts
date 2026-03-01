import rateLimit from 'express-rate-limit';
import { RATE_LIMITS } from '@standard/shared';
import { RateLimitError } from '../utils/errors';
import { config } from '../config';

// In development, allow many more requests so parallel page loads and refetches don't hit 429
const defaultMax =
  config.env === 'development'
    ? 2000
    : (process.env.RATE_LIMIT_MAX ? parseInt(process.env.RATE_LIMIT_MAX, 10) : RATE_LIMITS.DEFAULT_MAX_REQUESTS);

// Default rate limiter
export const defaultLimiter = rateLimit({
  windowMs: RATE_LIMITS.DEFAULT_WINDOW_MS,
  max: defaultMax,
  message: 'Too many requests, please try again later',
  handler: (_req, _res, next) => {
    next(new RateLimitError());
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Strict rate limiter for auth endpoints
export const authLimiter = rateLimit({
  windowMs: RATE_LIMITS.DEFAULT_WINDOW_MS,
  max: RATE_LIMITS.AUTH_MAX_REQUESTS,
  message: 'Too many authentication attempts, please try again later',
  handler: (_req, _res, next) => {
    next(new RateLimitError());
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Email sending rate limiter
export const emailLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: RATE_LIMITS.EMAIL_MAX_PER_MINUTE,
  message: 'Too many emails sent, please try again later',
  handler: (_req, _res, next) => {
    next(new RateLimitError());
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// SMS sending rate limiter
export const smsLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: RATE_LIMITS.SMS_MAX_PER_MINUTE,
  message: 'Too many SMS sent, please try again later',
  handler: (_req, _res, next) => {
    next(new RateLimitError());
  },
  standardHeaders: true,
  legacyHeaders: false,
});
