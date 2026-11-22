import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * Request-scoped metadata that audit rows need but business services should
 * not have to thread through their signatures. Populated by
 * RequestContextMiddleware; read by AuditService.
 */
export interface RequestContext {
  requestId: string;
  ipAddress?: string;
  userAgent?: string;
}

export const requestContextStorage = new AsyncLocalStorage<RequestContext>();

export function currentRequestContext(): RequestContext | undefined {
  return requestContextStorage.getStore();
}
