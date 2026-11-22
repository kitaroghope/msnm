import { Injectable, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { requestContextStorage } from './request-context';

/**
 * Establishes the correlation id and client metadata for the lifetime of the
 * request. Trusts an inbound x-request-id (set by a proxy/gateway) so logs can
 * be correlated end to end, and echoes it back for client-side support tickets.
 */
@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const inbound = req.headers['x-request-id'];
    const requestId = (Array.isArray(inbound) ? inbound[0] : inbound) || randomUUID();
    const userAgent = req.headers['user-agent'];

    res.setHeader('x-request-id', requestId);

    requestContextStorage.run(
      {
        requestId,
        ipAddress: req.ip,
        userAgent: userAgent ? String(userAgent).slice(0, 255) : undefined,
      },
      () => next(),
    );
  }
}
