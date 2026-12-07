import { Injectable, Inject, BadRequestException, NotFoundException, ConflictException } from '@nestjs/common';
import { and, eq, gte, isNull, lte, ne, notInArray, or, sql } from 'drizzle-orm';
import { DRIZZLE } from '../../../platform/database/database.module';
import { NumberingService } from '../../../platform/numbering/numbering.service';
import { AuditService } from '../../../platform/audit/audit.service';
import * as schema from '../../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { ACADEMIC_LIFECYCLE_CONTRACT, AcademicLifecycleContract } from '../../academic-lifecycle/contracts/academic-lifecycle.contract';
import { GenerateSemesterInvoiceDto } from '../dto/finance.dto';
import { IDENTITY_CONTRACT, IdentityContract } from '../../identity/contracts/identity.contract';
import { TEACHING_CONTRACT, TeachingContract } from '../../teaching/contracts/teaching.contract';

type Db = NodePgDatabase<typeof schema>;
type FeeStructure = typeof schema.feeStructures.$inferSelect;
type FeeType = typeof schema.feeTypes.$inferSelect;

function scopePriority(structure: FeeStructure): number {
  return (structure.semesterId ? 8 : 0) + (structure.programId ? 4 : 0)
    + (structure.academicYearId ? 2 : 0) + (structure.studyLevel ? 1 : 0);
}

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
    private readonly numbering: NumberingService,
    private readonly audit: AuditService,
    @Inject(IDENTITY_CONTRACT) private readonly identity: IdentityContract,
    @Inject(TEACHING_CONTRACT) private readonly teaching: TeachingContract,
  ) {}

  async execute(dto: GenerateSemesterInvoiceDto, generatedBy: string) {
    const feeTypeIds = dto.feeTypeIds ?? [];
    const offerId = dto.flatOfferFeeStructureId;
    if (Boolean(offerId) === (feeTypeIds.length > 0) || new Set(feeTypeIds).size !== feeTypeIds.length) {
      throw new BadRequestException('Choose distinct standard fee types or one flat offer');
    }
    const semReg = await this.academicLifecycle.getSemesterRegistrationSummary(dto.semesterRegistrationId);
    if (!semReg) throw new NotFoundException('Semester registration not found');
    if (semReg.studentId !== dto.studentId) throw new BadRequestException('Semester registration does not belong to this student');
    if (semReg.status !== 'approved') throw new BadRequestException('Semester registration must be approved before billing');

    // The invoice's student_id is a cross-domain id: confirm it resolves.
    const student = await this.identity.getStudentSummary(dto.studentId);
    if (!student) throw new NotFoundException('Student not found');

    const date = new Date().toISOString().slice(0, 10);
    const applicableStructure = and(
      eq(schema.feeStructures.status, 'active'),
      or(eq(schema.feeStructures.semesterId, semReg.semesterId), isNull(schema.feeStructures.semesterId)),
      lte(schema.feeStructures.effectiveStartDate, date),
      or(gte(schema.feeStructures.effectiveEndDate, date), isNull(schema.feeStructures.effectiveEndDate)),
    );
    let scope: Awaited<ReturnType<AcademicLifecycleContract['getSemesterFeeScope']>> | undefined;
    const inScope = async (structures: FeeStructure[]) => {
      if (scope === undefined && structures.some((row) => row.programId || row.academicYearId || row.studyLevel)) {
        scope = await this.academicLifecycle.getSemesterFeeScope(semReg.id);
        if (!scope) throw new BadRequestException('Cannot determine the programme and academic year for billing');
      }
      return structures.filter((row) =>
        (!row.programId || row.programId === scope?.programId)
        && (!row.academicYearId || row.academicYearId === scope?.academicYearId)
        && (!row.studyLevel || row.studyLevel === scope?.studyLevel));
    };
    const loadFeeType = async (id: string): Promise<FeeType> => {
      const [feeType] = await this.db.select().from(schema.feeTypes)
        .where(and(eq(schema.feeTypes.id, id), eq(schema.feeTypes.status, 'active'))).limit(1);
      if (!feeType) throw new NotFoundException(`Active fee type ${id} not found`);
      return feeType;
    };
    const selections: { feeType: FeeType; structure: FeeStructure }[] = [];
    if (offerId) {
      const [offer] = await this.db.select().from(schema.feeStructures).where(and(
        applicableStructure, eq(schema.feeStructures.id, offerId), eq(schema.feeStructures.pricingMethod, 'flat_offer'),
      )).limit(1);
      if (!offer || !(await inScope([offer])).length) {
        throw new NotFoundException('No applicable flat offer found for this registration');
      }
      selections.push({ feeType: await loadFeeType(offer.feeTypeId), structure: offer });
    }
    for (const feeTypeId of feeTypeIds) {
      const feeType = await loadFeeType(feeTypeId);
      const structures = await this.db
        .select()
        .from(schema.feeStructures)
        .where(
          and(
            eq(schema.feeStructures.feeTypeId, feeTypeId),
            applicableStructure,
            ne(schema.feeStructures.pricingMethod, 'flat_offer'),
          ),
        );
      const [structure, other] = (await inScope(structures)).sort((a, b) =>
        scopePriority(b) - scopePriority(a) || (b.effectiveStartDate ?? '').localeCompare(a.effectiveStartDate ?? ''));
      if (!structure) throw new NotFoundException(`No active fee structure found for fee type ${feeType.code} in this semester`);
      if (other && scopePriority(other) === scopePriority(structure) && other.effectiveStartDate === structure.effectiveStartDate) {
        throw new ConflictException(`Multiple matching fee structures found for fee type ${feeType.code}`);
      }
      selections.push({ feeType, structure });
    }

    const usesCourseLoad = selections.some(({ structure }) =>
      structure.pricingMethod === 'per_credit' || structure.pricingMethod === 'computer_fee');
    const courseUnits = usesCourseLoad ? await this.teaching.listBillableCourseUnits(semReg.id, dto.studentId) : [];
    const credits = courseUnits.reduce((sum, unit) => sum + unit.creditUnits, 0);
    if (usesCourseLoad && (!Number.isSafeInteger(credits) || credits <= 0)) {
      throw new BadRequestException('Approve course registrations before generating a course-based invoice');
    }
    const lineInputs = selections.flatMap(({ feeType, structure }) => {
      if (structure.pricingMethod === 'computer_fee'
        && !courseUnits.some((unit) => structure.eligibleCourseUnitIds?.includes(unit.courseUnitId))) return [];
      const quantity = structure.pricingMethod === 'per_credit' ? credits : 1;
      const unitMinor = Math.round(structure.amount * 100);
      const lineMinor = quantity * unitMinor;
      if (!Number.isSafeInteger(lineMinor) || lineMinor < 0) throw new BadRequestException('Invalid fee amount');
      return [{ feeType, structure, quantity, unitAmount: unitMinor / 100, lineMinor }];
    });
    if (!lineInputs.length) throw new BadRequestException('No selected fees apply to this registration');
    const currencyCode = lineInputs[0].structure.currencyCode;
    if (lineInputs.some(({ structure }) => structure.currencyCode !== currencyCode)) {
      throw new BadRequestException('Invoice items must use one currency');
    }
    const totalMinor = lineInputs.reduce((sum, line) => sum + line.lineMinor, 0);
    if (!Number.isSafeInteger(totalMinor)) throw new BadRequestException('Invoice total is out of range');
    const totalAmount = totalMinor / 100;

    return this.db.transaction(async (tx) => {
      // Serialize offer selection against any other invoice for this registration.
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${'finance:semester:' + semReg.id}, 0))`);
      const { invoiceItems, invoices, feeStructures } = schema;
      const existing = await tx.select({
        feeTypeId: invoiceItems.feeTypeId,
        pricingMethod: feeStructures.pricingMethod,
      })
        .from(invoiceItems)
        .innerJoin(invoices, eq(invoiceItems.invoiceId, invoices.id))
        .leftJoin(feeStructures, eq(invoiceItems.feeStructureId, feeStructures.id))
        .where(and(
          eq(invoiceItems.referenceType, 'semester_registration'),
          eq(invoiceItems.referenceId, semReg.id),
          notInArray(invoices.invoiceStatus, ['cancelled', 'reversed']),
        ));
      if ((offerId && existing.length) || existing.some((item) => item.pricingMethod === 'flat_offer')) {
        throw new ConflictException('An active invoice already prevents applying or adding charges to this flat offer');
      }
      const billedFeeTypes = new Set(existing.map((item) => item.feeTypeId));
      if (lineInputs.some(({ feeType }) => billedFeeTypes.has(feeType.id))) {
        throw new ConflictException('A selected fee is already billed for this semester registration');
      }

      const invoiceNumber = await this.numbering.next('invoice', {}, tx);
      const [invoice] = await tx
        .insert(schema.invoices)
        .values({
          studentId: dto.studentId,
          programEnrollmentId: semReg.programEnrollmentId,
          semesterId: semReg.semesterId,
          invoiceNumber,
          currencyCode,
          invoiceStatus: 'issued',
          totalAmount,
          outstandingAmount: totalAmount,
          billingReason: 'semester_registration',
          createdBy: generatedBy,
          updatedBy: generatedBy,
        })
        .returning();

      const items = [];
      for (const { feeType, structure, quantity, unitAmount, lineMinor } of lineInputs) {
        const [item] = await tx
          .insert(schema.invoiceItems)
          .values({
            invoiceId: invoice.id,
            feeTypeId: feeType.id,
            feeStructureId: structure.id,
            description: feeType.name,
            quantity,
            unitAmount,
            lineAmount: lineMinor / 100,
            referenceType: 'semester_registration',
            referenceId: dto.semesterRegistrationId,
          })
          .returning();
        items.push(item);
      }

      await this.audit.record(
        {
          action: 'finance.invoice.generated',
          targetType: 'invoice',
          targetId: invoice.id,
          actorId: generatedBy,
          previousState: { invoiceExisted: false },
          newState: {
            invoiceNumber,
            studentId: invoice.studentId,
            semesterId: invoice.semesterId,
            totalAmount,
            invoiceStatus: invoice.invoiceStatus,
            lineCount: items.length,
            pricingMode: offerId ? 'flat_offer' : 'standard',
            ...(usesCourseLoad ? { billedCourseUnits: courseUnits, totalCreditUnits: credits } : {}),
          },
          reason: 'semester_registration',
        },
        tx,
      );

      return { invoice, items };
    }, { isolationLevel: 'read committed' });
  }
}
