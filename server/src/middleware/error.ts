/**
 * Error handler central + wrapper async.
 *
 *   app.get('/foo', asyncHandler(async (req, res) => { ... }));
 */

import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { logger } from '../lib/logger.ts';
import { uuidSchema } from '../lib/validators.ts';

export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message?: string,
    public details?: unknown,
  ) {
    super(message ?? code);
  }
}

export function assertUuid(id: string | undefined, label = 'ID'): string {
  const parsed = uuidSchema.safeParse(id);
  if (!parsed.success) {
    throw new HttpError(400, 'invalid_id', `${label} inválido`);
  }
  return parsed.data;
}

export function asyncHandler<T extends Request, U extends Response>(
  fn: (req: T, res: U, next: NextFunction) => Promise<unknown>,
) {
  return (req: T, res: U, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction,
) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'validation_error',
      issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }

  if (err instanceof HttpError) {
    return res.status(err.status).json({
      error: err.code,
      message: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  logger.error({ err, path: req.path }, 'erro não tratado');
  const safeMessage = process.env.NODE_ENV === 'production' ? 'Erro interno do servidor' : err.message;
  return res.status(500).json({ error: 'internal_error', message: safeMessage });
}
