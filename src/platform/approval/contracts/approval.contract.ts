export const APPROVAL_CONTRACT = Symbol('APPROVAL_CONTRACT');

export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'withdrawn';
export type ApprovalDecision = 'approved' | 'rejected';

export interface ApprovalRequestInput {
  targetType: string;
  targetId: string;
  action?: string;
  requestedBy?: string | null;
  reason?: string | null;
}

export interface ApprovalRecord {
  id: string;
  targetType: string;
  targetId: string;
  action: string;
  status: ApprovalStatus;
  requestedBy: string | null;
  requestedAt: Date;
  decidedBy: string | null;
  decidedAt: Date | null;
  reason: string | null;
  decisionReason: string | null;
}

export interface ApprovalDecisionInput {
  targetType: string;
  targetId: string;
  action?: string;
  decision: ApprovalDecision;
  decidedBy: string;
  decisionReason?: string | null;
  requirePending?: boolean;
}

export interface ApprovalContract {
  /**
   * Records a pending approval request for a governed object. Idempotent per
   * (targetType, targetId, action): asking twice returns the same pending
   * request rather than creating a second one.
   */
  request(input: ApprovalRequestInput, tx?: unknown): Promise<ApprovalRecord>;
  /**
   * Decides the pending request for a governed object. Creates the request
   * implicitly if none is pending, so a single-step approval flow still
   * produces a complete record.
   */
  decide(input: ApprovalDecisionInput, tx?: unknown): Promise<ApprovalRecord>;
  listPending(targetType?: string): Promise<ApprovalRecord[]>;
}
