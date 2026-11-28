import type { Response } from 'express';

// RFC 7807-style error body used everywhere
export function problem(res: Response, status: number, title: string, detail?: string): void {
  res.status(status).json({
    type: 'about:blank', title, status, detail, requestId: res.locals.requestId,
  });
}
