import { Injectable, Inject, NotFoundException, BadRequestException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import { NumberingService } from '../../platform/numbering/numbering.service';
import { AuditService } from '../../platform/audit/audit.service';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  FinanceContract,
  InvoiceStatusSummary,
  PaymentSummary,
  StudentBalanceSummary,
  StudentStatementSummary,
} from './contracts/finance.contract';
import { PostPaymentDto, AllocatePaymentDto } from './dto/finance.dto';
import { IDENTITY_CONTRACT, IdentityContract } from '../identity/contracts/identity.contract';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
export class PaymentsService implements FinanceContract {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly numbering: NumberingService,
    private readonly audit: AuditService,
    @Inject(IDENTITY_CONTRACT) private readonly identity: IdentityContract,
  ) {}

  async getStudentBalance(studentId: string): Promise<StudentBalanceSummary> {
    const rows = await this.db.select().from(schema.invoices).where(eq(schema.invoices.studentId, studentId));
    const totalOutstanding = rows.reduce((sum, i) => sum + i.outstandingAmount, 0);
    const hasOverdueInvoice = rows.some((i) => i.invoiceStatus === 'overdue');
    return { studentId, totalOutstanding, hasOverdueInvoice };
  }

  async listInvoiceStatuses(studentId: string): Promise<InvoiceStatusSummary[]> {
    const rows = await this.db
      .select({
        id: schema.invoices.id,
        invoiceNumber: schema.invoices.invoiceNumber,
        semesterId: schema.invoices.semesterId,
        invoiceStatus: schema.invoices.invoiceStatus,
        currencyCode: schema.invoices.currencyCode,
        totalAmount: schema.invoices.totalAmount,
        outstandingAmount: schema.invoices.outstandingAmount,
        invoiceDate: schema.invoices.invoiceDate,
        dueDate: schema.invoices.dueDate,
      })
      .from(schema.invoices)
      .where(eq(schema.invoices.studentId, studentId));
    return rows;
  }

  /**
   * Settlement position: what was billed, what has actually been received,
   * and what is still owed — plus the documents behind each number, so the
   * answer is auditable rather than a single derived total.
   */
  async getStudentStatement(studentId: string): Promise<StudentStatementSummary> {
    const invoices = await this.listInvoiceStatuses(studentId);

    const payments = await this.db
      .select({
        id: schema.payments.id,
        paymentReference: schema.payments.paymentReference,
        amount: schema.payments.amount,
        currencyCode: schema.payments.currencyCode,
        paymentMethod: schema.payments.paymentMethod,
        paymentStatus: schema.payments.paymentStatus,
        paymentDate: schema.payments.paymentDate,
      })
      .from(schema.payments)
      .where(eq(schema.payments.studentId, studentId));

    // Reversed and refunded money is not money received; pending is not either.
    const settled: PaymentSummary[] = payments.filter((p) => p.paymentStatus === 'posted');

    return {
      studentId,
      currencyCode: invoices[0]?.currencyCode ?? settled[0]?.currencyCode ?? 'UGX',
      totalBilled: invoices.reduce((sum, i) => sum + i.totalAmount, 0),
      totalPaid: settled.reduce((sum, p) => sum + p.amount, 0),
      totalOutstanding: invoices.reduce((sum, i) => sum + i.outstandingAmount, 0),
      overdueInvoiceCount: invoices.filter((i) => i.invoiceStatus === 'overdue').length,
      invoices,
      payments: settled,
    };
  }

  listInvoicesForStudent(studentId: string) {
    return this.db.select().from(schema.invoices).where(eq(schema.invoices.studentId, studentId));
  }

  /** Posted payments are immutable except through a controlled reversal — no update/delete path exposed here. */
  async postPayment(dto: PostPaymentDto, postedBy: string) {
    // Money must never be posted against a student id that resolves to nobody.
    const student = await this.identity.getStudentSummary(dto.studentId);
    if (!student) throw new NotFoundException('Student not found');

    return this.db.transaction(async (tx) => {
      const paymentReference = await this.numbering.next('payment', {}, tx);
      const [row] = await tx
        .insert(schema.payments)
        .values({
          studentId: dto.studentId,
          paymentReference,
          externalReference: dto.externalReference,
          amount: dto.amount,
          paymentMethod: dto.paymentMethod ?? 'cash',
          paymentStatus: 'posted',
          receivedBy: postedBy,
          postedBy,
          postedAt: new Date(),
          notes: dto.notes,
        })
        .returning();

      await this.audit.record(
        {
          action: 'finance.payment.posted',
          targetType: 'payment',
          targetId: row.id,
          actorId: postedBy,
          previousState: { paymentExisted: false },
          newState: {
            paymentReference,
            studentId: row.studentId,
            amount: row.amount,
            paymentMethod: row.paymentMethod,
            paymentStatus: row.paymentStatus,
          },
          reason: dto.notes,
        },
        tx,
      );

      return row;
    });
  }

  /**
   * Invoice-item level allocation (Phase 6 resolved decision). Enforces:
   * total allocations must never exceed the posted payment amount, and must
   * never exceed the invoice item's own remaining balance. Recomputes the
   * parent invoice's outstanding amount and status atomically.
   */
  async allocate(dto: AllocatePaymentDto, allocatedBy: string) {
    const [payment] = await this.db.select().from(schema.payments).where(eq(schema.payments.id, dto.paymentId)).limit(1);
    if (!payment) throw new NotFoundException('Payment not found');
    if (payment.paymentStatus !== 'posted') throw new BadRequestException('Payment must be posted before allocation');

    const [item] = await this.db.select().from(schema.invoiceItems).where(eq(schema.invoiceItems.id, dto.invoiceItemId)).limit(1);
    if (!item) throw new NotFoundException('Invoice item not found');

    return this.db.transaction(async (tx) => {
      const paymentAllocations = await tx
        .select()
        .from(schema.paymentAllocations)
        .where(and(eq(schema.paymentAllocations.paymentId, dto.paymentId), eq(schema.paymentAllocations.allocationStatus, 'active')));
      const alreadyAllocated = paymentAllocations.reduce((sum, a) => sum + a.allocatedAmount, 0);
      if (alreadyAllocated + dto.amount > payment.amount) {
        throw new BadRequestException(`Allocation would exceed posted payment amount (remaining: ${payment.amount - alreadyAllocated})`);
      }

      const itemAllocations = await tx
        .select()
        .from(schema.paymentAllocations)
        .where(and(eq(schema.paymentAllocations.invoiceItemId, dto.invoiceItemId), eq(schema.paymentAllocations.allocationStatus, 'active')));
      const itemAlreadyCovered = itemAllocations.reduce((sum, a) => sum + a.allocatedAmount, 0);
      if (itemAlreadyCovered + dto.amount > item.lineAmount) {
        throw new BadRequestException(`Allocation would exceed the invoice item's remaining balance (remaining: ${item.lineAmount - itemAlreadyCovered})`);
      }

      const [allocation] = await tx
        .insert(schema.paymentAllocations)
        .values({
          paymentId: dto.paymentId,
          invoiceId: item.invoiceId,
          invoiceItemId: dto.invoiceItemId,
          allocatedAmount: dto.amount,
          createdBy: allocatedBy,
        })
        .returning();

      // Recompute invoice outstanding amount from source allocations across all its items.
      const [invoice] = await tx.select().from(schema.invoices).where(eq(schema.invoices.id, item.invoiceId)).limit(1);
      const invoiceItems = await tx.select().from(schema.invoiceItems).where(eq(schema.invoiceItems.invoiceId, item.invoiceId));
      let totalCovered = 0;
      for (const line of invoiceItems) {
        const lineAllocations = await tx
          .select()
          .from(schema.paymentAllocations)
          .where(and(eq(schema.paymentAllocations.invoiceItemId, line.id), eq(schema.paymentAllocations.allocationStatus, 'active')));
        totalCovered += lineAllocations.reduce((sum, a) => sum + a.allocatedAmount, 0);
      }
      const outstandingAmount = Math.max(0, invoice.totalAmount - totalCovered);
      const invoiceStatus = outstandingAmount === 0 ? 'paid' : outstandingAmount < invoice.totalAmount ? 'partially_paid' : invoice.invoiceStatus;

      await tx
        .update(schema.invoices)
        .set({ outstandingAmount, invoiceStatus, updatedBy: allocatedBy })
        .where(eq(schema.invoices.id, item.invoiceId));

      await this.audit.record(
        {
          action: 'finance.payment.allocated',
          targetType: 'payment_allocation',
          targetId: allocation.id,
          actorId: allocatedBy,
          previousState: { outstandingAmount: invoice.outstandingAmount, invoiceStatus: invoice.invoiceStatus },
          newState: {
            paymentId: allocation.paymentId,
            invoiceId: item.invoiceId,
            invoiceItemId: dto.invoiceItemId,
            allocatedAmount: allocation.allocatedAmount,
            outstandingAmount,
            invoiceStatus,
          },
        },
        tx,
      );

      return allocation;
    });
  }
}
