import { Injectable, Inject, BadRequestException, NotFoundException } from '@nestjs/common';
import { and, eq, isNull, or } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { DRIZZLE } from '../../../platform/database/database.module';
import * as schema from '../../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { ACADEMIC_LIFECYCLE_CONTRACT, AcademicLifecycleContract } from '../../academic-lifecycle/contracts/academic-lifecycle.contract';
import { GenerateSemesterInvoiceDto } from '../dto/finance.dto';

type Db = NodePgDatabase<typeof schema>;

/**
 * Deliberately invoked as its own action, separate from
 * SemesterRegistration approval (Academic Lifecycle) — Phase 2b's resolved
 * transaction-boundary policy: "registration commits first; billing
 * generation is queued as a background job." No queue infrastructure is
 * wired yet (Redis unconfigured), so this runs synchronously today, called
 * explicitly after registration approval — but it is already isolated in
 * its own transaction and its own callable unit, so wiring it behind a
 * BullMQ job later is a call-site change only, not an architecture change.
 * Failure here must never roll back or invalidate the registration.
 */
@Injectable()
export class GenerateSemesterInvoiceAction {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @Inject(ACADEMIC_LIFECYCLE_CONTRACT) private readonly academicLifecycle: AcademicLifecycleContract,
  ) {}

  async execute(dto: GenerateSemesterInvoiceDto, generatedBy: string) {
    const semReg = await this.academicLifecycle.getSemesterRegistrationSummary(dto.semesterRegistrationId);
    if (!semReg) throw new NotFoundException('Semester registration not found');
    if (semReg.studentId !== dto.studentId) throw new BadRequestException('Semester registration does not belong to this student');
    if (semReg.status !== 'approved') throw new BadRequestException('Semester registration must be approved before billing');

    const lineInputs: { feeType: typeof schema.feeTypes.$inferSelect; structure: typeof schema.feeStructures.$inferSelect }[] = [];
    for (const feeTypeId of dto.feeTypeIds) {
      const [feeType] = await this.db.select().from(schema.feeTypes).where(eq(schema.feeTypes.id, feeTypeId)).limit(1);
      if (!feeType) throw new NotFoundException(`Fee type ${feeTypeId} not found`);

      const structures = await this.db
        .select()
        .from(schema.feeStructures)
        .where(
          and(
            eq(schema.feeStructures.feeTypeId, feeTypeId),
            eq(schema.feeStructures.status, 'active'),
            or(eq(schema.feeStructures.semesterId, semReg.semesterId), isNull(schema.feeStructures.semesterId)),
          ),
        );
      // Prefer the most specific structure (one explicitly scoped to this semester) over a global one.
      const structure = structures.find((s) => s.semesterId === semReg.semesterId) ?? structures[0];
      if (!structure) throw new NotFoundException(`No active fee structure found for fee type ${feeType.code} in this semester`);

      lineInputs.push({ feeType, structure });
    }

    const totalAmount = lineInputs.reduce((sum, l) => sum + l.structure.amount, 0);
    const invoiceNumber = `INV-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`;

    return this.db.transaction(async (tx) => {
      const [invoice] = await tx
        .insert(schema.invoices)
        .values({
          studentId: dto.studentId,
          programEnrollmentId: semReg.programEnrollmentId,
          semesterId: semReg.semesterId,
          invoiceNumber,
          currencyCode: lineInputs[0]?.structure.currencyCode ?? 'UGX',
          invoiceStatus: 'issued',
          totalAmount,
          outstandingAmount: totalAmount,
          billingReason: 'semester_registration',
          createdBy: generatedBy,
          updatedBy: generatedBy,
        })
        .returning();

      const items = [];
      for (const { feeType, structure } of lineInputs) {
        const [item] = await tx
          .insert(schema.invoiceItems)
          .values({
            invoiceId: invoice.id,
            feeTypeId: feeType.id,
            feeStructureId: structure.id,
            description: feeType.name,
            quantity: 1,
            unitAmount: structure.amount,
            lineAmount: structure.amount,
            referenceType: 'semester_registration',
            referenceId: dto.semesterRegistrationId,
          })
          .returning();
        items.push(item);
      }

      return { invoice, items };
    });
  }
}
