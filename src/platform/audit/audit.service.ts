import { Injectable, Inject, Logger } from '@nestjs/common';
import { and, desc, eq, gte } from 'drizzle-orm';
import { DRIZZLE } from '../database/database.module';
import * as schema from '../database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { currentRequestContext } from './request-context';

type Db = NodePgDatabase<typeof schema>;

export type AuditActorType = 'user' | 'system' | 'job';

/** State snapshots are stored as JSON so the trail explains *what changed*, not just that something did. */
export type AuditSnapshot = Record<string, unknown> | null;

export interface AuditEvent {
  /** Dotted verb, e.g. "payment.posted". */
  action: string;
  /** Domain aggregate/table the action applied to, e.g. "payment". */
  targetType: string;
  targetId?: string | null;
  actorId?: string | null;
  actorLabel?: string | null;
  actorType?: AuditActorType;
  previousState?: AuditSnapshot;
  newState?: AuditSnapshot;
  reason?: string | null;
}

export interface AuditQuery {
  targetType?: string;
  targetId?: string;
  actorId?: string;
  action?: string;
  /** ISO timestamp or Date — only rows at or after this moment. */
  since?: Date;
  limit?: number;
}

/**
 * Writes the audit trail for high-trust actions. Callers pass the active
 * transaction whenever they have one, so the trail and the business write
 * commit or roll back together — an audit row can never describe a change
 * that did not happen.
 *
 * Never expose update/delete helpers here: the table's database trigger
 * rejects them anyway, but keeping the API append-only makes the rule clear.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  async record(event: AuditEvent, tx?: Db) {
    const context = currentRequestContext();
    const [row] = await (tx ?? this.db)
      .insert(schema.auditLogs)
      .values({
        actorType: event.actorType ?? 'user',
        actorId: event.actorId ?? null,
        actorLabel: event.actorLabel ?? null,
        action: event.action,
        targetType: event.targetType,
        targetId: event.targetId ?? null,
        previousState: event.previousState ?? null,
        newState: event.newState ?? null,
        reason: event.reason ?? null,
        requestId: context?.requestId ?? null,
        ipAddress: context?.ipAddress ?? null,
        userAgent: context?.userAgent ?? null,
      })
      .returning();
    return row;
  }

  /**
   * Attribution for background work that has no HTTP request behind it
   * (phase-9 §"Automation Attribution"): job identity is the actor, and the
   * trigger source is recorded as the reason.
   */
  async recordJob(event: Omit<AuditEvent, 'actorType' | 'actorId'> & { jobName: string }) {
    return this.record({
      ...event,
      actorType: 'job',
      actorId: null,
      actorLabel: event.jobName,
      reason: event.reason ?? `job:${event.jobName}`,
    });
  }

  async recordSystem(event: Omit<AuditEvent, 'actorType' | 'actorId'>) {
    return this.record({ ...event, actorType: 'system', actorId: null });
  }

  /** Read side for investigations and support ("what happened to this record?"). */
  async query(filters: AuditQuery) {
    const conditions = [
      filters.targetType ? eq(schema.auditLogs.targetType, filters.targetType) : undefined,
      filters.targetId ? eq(schema.auditLogs.targetId, filters.targetId) : undefined,
      filters.actorId ? eq(schema.auditLogs.actorId, filters.actorId) : undefined,
      filters.action ? eq(schema.auditLogs.action, filters.action) : undefined,
      filters.since ? gte(schema.auditLogs.occurredAt, filters.since) : undefined,
    ].filter((c): c is NonNullable<typeof c> => c !== undefined);

    return this.db
      .select()
      .from(schema.auditLogs)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(schema.auditLogs.occurredAt))
      .limit(Math.min(filters.limit ?? 100, 500));
  }

  /**
   * For non-transactional callers where the business write has already
   * committed. A logging failure must not turn a successful operation into an
   * error response, so it is reported loudly instead of thrown.
   */
  async recordAfterCommit(event: AuditEvent): Promise<void> {
    try {
      await this.record(event);
    } catch (error) {
      this.logger.error(
        `Audit write failed after commit for ${event.action} on ${event.targetType}:${event.targetId ?? 'unknown'}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }
}
