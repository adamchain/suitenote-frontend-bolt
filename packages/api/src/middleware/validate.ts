import { Request, Response, NextFunction } from 'express';
import { z, ZodError, ZodSchema } from 'zod';
import { ValidationChain, validationResult } from 'express-validator';
import { ValidationError } from '../utils/errors';

interface ValidationSchemas {
  body?: ZodSchema;
  query?: ZodSchema;
  params?: ZodSchema;
}

// Overload for Zod schemas
export function validate(schemas: ValidationSchemas): (req: Request, res: Response, next: NextFunction) => Promise<void>;
// Overload for express-validator chains
export function validate(chains: ValidationChain[]): (req: Request, res: Response, next: NextFunction) => Promise<void>;
// Implementation
export function validate(schemasOrChains: ValidationSchemas | ValidationChain[]) {
  // Check if it's an array of ValidationChains (express-validator)
  if (Array.isArray(schemasOrChains)) {
    return async (req: Request, res: Response, next: NextFunction) => {
      // Run all validation chains
      await Promise.all(schemasOrChains.map(chain => chain.run(req)));

      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        const details = errors.array().reduce((acc, err) => {
          if ('path' in err) {
            acc[err.path] = err.msg;
          }
          return acc;
        }, {} as Record<string, string>);

        return next(new ValidationError('Validation failed', details));
      }
      next();
    };
  }

  // Zod schemas
  const schemas = schemasOrChains;
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (schemas.body) {
        req.body = await schemas.body.parseAsync(req.body);
      }
      if (schemas.query) {
        req.query = await schemas.query.parseAsync(req.query);
      }
      if (schemas.params) {
        req.params = await schemas.params.parseAsync(req.params);
      }
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const details = error.errors.reduce((acc, err) => {
          const path = err.path.join('.');
          acc[path] = err.message;
          return acc;
        }, {} as Record<string, string>);

        next(new ValidationError('Validation failed', details));
      } else {
        next(error);
      }
    }
  };
}

// Common validation schemas
export const paginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
});

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid ID format');

export const objectIdParamSchema = z.object({
  id: objectIdSchema,
});
