import { Inject, Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { and, asc, eq } from 'drizzle-orm';
import { DRIZZLE } from '../database/database.module';
import { AuditService } from '../audit/audit.service';
import * as schema from '../database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  ApprovalContract,
  ApprovalDecisionInput,
  ApprovalRecord,
  ApprovalRequestInput,
} from './contracts/approval.contract';

type Db = NodePgDatabase<typeof schema>;

const ACTION = 'approve';

/**
 * The shared approval pattern. Domains call `decide()` from their own approve
 * method and get the same record, the same lifecycle, and the same audit
 * event — instead of each module inventing its own approval columns.
 *
 * The owning domain still owns its business status. This service never
 * updates another domain's tables; it only records the governed decision.
 */
@Injectable()
export class ApprovalService implements ApprovalContract {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly audit: AuditService,
  ) {}

  async request(input: ApprovalRequestInput): Promise<ApprovalRecord> {
    const action = input.action ?? ACTION;

    const [existing] = await this.db
      .select()
      .from(schema.approvalRequests)
      .where(
        and(
          eq(schema.approvalRequests.targetType, input.targetType),
          eq(schema.approvalRequests.targetId, input.targetId),
          eq(schema.approvalRequests.action, action),
          eq(schema.approvalRequests.status, 'pending'),
        ),
      )
      .limit(1);
    if (existing) return existing as ApprovalRecord;

    let row: typeof schema.approvalRequests.$inferSelect;
    try {
      [row] = await this.db
        .insert(schema.approvalRequests)
        .values({
          targetType: input.targetType,
          targetId: input.targetId,
          action,
          status: 'pending',
          requestedBy: input.requestedBy ?? null,
          reason: input.reason ?? null,
        })
        .returning();
    } catch (error) {
      // The unique index on open requests rejects a concurrent second insert.
      // That is the index doing its job: whoever won the race owns the queue
      // entry, so return their row instead of failing the caller.
      const [winner] = await this.db
        .select()
        .from(schema.approvalRequests)
        .where(
          and(
            eq(schema.approvalRequests.targetType, input.targetType),
            eq(schema.approvalRequests.targetId, input.targetId),
            eq(schema.approvalRequests.action, action),
            eq(schema.approvalRequests.status, 'pending'),
          ),
        )
        .limit(1);
      if (winner) return winner as ApprovalRecord;
      throw error;
    }

    await this.audit.record({
      action: 'platform.approval.requested',
      targetType: 'approval_request',
      targetId: row.id,
      newState: {
        targetType: input.targetType,
        targetId: input.targetId,
        action,
        status: 'pending',
      },
      reason: input.reason ?? null,
    });

    return row as ApprovalRecord;
  }

  async decide(input: ApprovalDecisionInput): Promise<ApprovalRecord> {
    const action = input.action ?? ACTION;

    if (input.decision === 'rejected' && !input.decisionReason) {
      throw new BadRequestException('A rejection must state its reason');
    }

    const [pending] = await this.db
      .select()
      .from(schema.approvalRequests)
      .where(
        and(
          eq(schema.approvalRequests.targetType, input.targetType),
          eq(schema.approvalRequests.targetId, input.targetId),
          eq(schema.approvalRequests.action, action),
          eq(schema.approvalRequests.status, 'pending'),
        ),
      )
      .limit(1);

    // No pending request means the object was approved directly; record the
    // decision as a single-step approval rather than refusing it.
    const record = pending
      ? await this.applyDecision(pending.id, input)
      : await this.applyDecision((await this.request({ targetType: input.targetType, targetId: input.targetId, action, requestedBy: input.decidedBy })).id, input);

    await this.audit.record({
      action:
        input.decision === 'approved'
          ? 'platform.approval.approved'
          : 'platform.approval.rejected',
      targetType: 'approval_request',
      targetId: record.id,
      previousState: { status: 'pending' },
      newState: {
        status: record.status,
        targetType: input.targetType,
        targetId: input.targetId,
        action,
      },
      reason: input.decisionReason ?? null,
    });

    return record;
  }

  async listPending(targetType?: string): Promise<ApprovalRecord[]> {
    const rows = await this.db
      .select()
      .from(schema.approvalRequests)
      .where(
        targetType
          ? and(
              eq(schema.approvalRequests.status, 'pending'),
              eq(schema.approvalRequests.targetType, targetType),
            )
          : eq(schema.approvalRequests.status, 'pending'),
      )
      .orderBy(asc(schema.approvalRequests.requestedAt));
    return rows as ApprovalRecord[];
  }

  async getById(id: string): Promise<ApprovalRecord> {
    const [row] = await this.db
      .select()
      .from(schema.approvalRequests)
      .where(eq(schema.approvalRequests.id, id))
      .limit(1);
    if (!row) throw new NotFoundException('Approval request not found');
    return row as ApprovalRecord;
  }

  private async applyDecision(
    approvalId: string,
    input: ApprovalDecisionInput,
  ): Promise<ApprovalRecord> {
    const [row] = await this.db
      .update(schema.approvalRequests)
      .set({
        status: input.decision,
        decidedBy: input.decidedBy,
        decidedAt: new Date(),
        decisionReason: input.decisionReason ?? null,
        updatedAt: new Date(),
      })
      .where(eq(schema.approvalRequests.id, approvalId))
      .returning();
    if (!row) throw new NotFoundException('Approval request not found');
    return row as ApprovalRecord;
  }
}
