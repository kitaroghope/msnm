import { BadRequestException, NotFoundException } from '@nestjs/common';
import { GenerateSemesterInvoiceAction } from './generate-semester-invoice.action';
import { createAuditSpy, createFakeDb } from '../../../testing/db-mock';

/**
 * Phase 6's billing guards, which the audit called out as untested. An invoice
 * is a financial demand on a student, so the questions that matter are: can it
 * be raised against an unapproved registration, against another student's
 * registration, or against a fee with no active price?
 *
 * Pinned here: all three are refused before anything is written, the most
 * specific fee structure wins, and the total, lines and audit row are all
 * written inside the one transaction with the invoice number taken there.
 */
describe('GenerateSemesterInvoiceAction', () => {
  const semesterRegistrations: Record<string, any> = {
    'semreg-1': {
      id: 'semreg-1',
      studentId: 'student-1',
      semesterId: 'sem-1',
      programEnrollmentId: 'enroll-1',
      status: 'approved',
    },
  };

  const academicLifecycle: any = {
    getSemesterRegistrationSummary: jest.fn(async (id: string) => semesterRegistrations[id] ?? null),
    getSemesterFeeScope: jest.fn(async () => ({ programId: 'program-1', academicYearId: 'year-1', studyLevel: 'diploma' })),
  };
  const identity: any = {
    getStudentSummary: jest.fn(async (id: string) =>
      id === 'student-1'
        ? { id: 'student-1', studentNumber: 'MSNM/2026/00001', fullName: 'Jane Doe', status: 'active' }
        : null,
    ),
  };
  const numbering: any = { next: jest.fn(async () => 'INV/2026/000001') };
  const teaching: any = { listBillableCourseUnits: jest.fn() };

  const tuition = { id: 'fee-1', code: 'TUITION', name: 'Tuition' };
  const functional = { id: 'fee-2', code: 'FUNCTIONAL', name: 'Functional fees' };

  const dto = { semesterRegistrationId: 'semreg-1', studentId: 'student-1', feeTypeIds: ['fee-1'] };

  const build = (selects: any[][], inserts: any[][] = []) => {
    const { db } = createFakeDb({ selects, inserts });
    const spy = createAuditSpy();
    db.execute = jest.fn();
    const action = new GenerateSemesterInvoiceAction(db, academicLifecycle, numbering, spy.audit, identity, teaching);
    return { db, spy, action };
  };

  beforeEach(() => {
    jest.clearAllMocks();
    semesterRegistrations['semreg-1'] = {
      id: 'semreg-1',
      studentId: 'student-1',
      semesterId: 'sem-1',
      programEnrollmentId: 'enroll-1',
      status: 'approved',
    };
  });

  it('refuses to bill a registration that is not yet approved', async () => {
    semesterRegistrations['semreg-1'] = { ...semesterRegistrations['semreg-1'], status: 'pending_approval' };
    const { db, spy, action } = build([]);

    await expect(action.execute(dto as any, 'staff-1')).rejects.toThrow(
      'must be approved before billing',
    );
    expect(db.insert).not.toHaveBeenCalled();
    expect(numbering.next).not.toHaveBeenCalled();
    expect(spy.record).not.toHaveBeenCalled();
  });

  it('refuses to bill another student for this registration', async () => {
    const { db, action } = build([]);

    await expect(
      action.execute({ ...dto, studentId: 'student-2' } as any, 'staff-1'),
    ).rejects.toThrow(BadRequestException);
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('refuses to bill an unknown semester registration', async () => {
    const { action } = build([]);

    await expect(
      action.execute({ ...dto, semesterRegistrationId: 'semreg-missing' } as any, 'staff-1'),
    ).rejects.toThrow(NotFoundException);
  });

  it('refuses to bill a student that does not exist in Identity', async () => {
    const { db, action } = build([[tuition]]);

    identity.getStudentSummary.mockResolvedValueOnce(null);

    await expect(action.execute(dto as any, 'staff-1')).rejects.toThrow('Student not found');
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('refuses to bill a fee type that has no active structure for the semester', async () => {
    // fee type resolves; the structure query returns nothing, so there is no
    // price to charge and the invoice must not be issued at zero.
    const { db, spy, action } = build([[tuition], []]);

    await expect(action.execute(dto as any, 'staff-1')).rejects.toThrow(
      'No active fee structure found',
    );
    expect(db.insert).not.toHaveBeenCalled();
    expect(spy.record).not.toHaveBeenCalled();
  });

  it('prefers the semester-scoped structure over the institution-wide one', async () => {
    const { spy, action } = build([
      [tuition],
      [
        { id: 'fs-global', feeTypeId: 'fee-1', semesterId: null, status: 'active', amount: 800_000, currencyCode: 'UGX' },
        { id: 'fs-sem', feeTypeId: 'fee-1', semesterId: 'sem-1', status: 'active', amount: 1_000_000, currencyCode: 'UGX' },
      ],
    ], [
      [{ id: 'inv-1', invoiceNumber: 'INV/2026/000001', invoiceStatus: 'issued', studentId: 'student-1', semesterId: 'sem-1' }],
      [{ id: 'item-1' }],
    ]);

    const { invoice } = await action.execute(dto as any, 'staff-1');

    expect(invoice.id).toBe('inv-1');
    // 1,000,000 (semester-scoped), not 800,000 (institution-wide).
    expect(spy.record.mock.calls[0][0].newState.totalAmount).toBe(1_000_000);
  });

  it('totals the lines, writes one item per fee type, and audits inside the transaction', async () => {
    const { db, spy, action } = build(
      [
        [tuition],
        [{ id: 'fs-1', feeTypeId: 'fee-1', semesterId: 'sem-1', status: 'active', amount: 1_000_000, currencyCode: 'UGX' }],
        [functional],
        [{ id: 'fs-2', feeTypeId: 'fee-2', semesterId: null, status: 'active', amount: 150_000, currencyCode: 'UGX' }],
      ],
      [
        [{ id: 'inv-1', invoiceNumber: 'INV/2026/000001', invoiceStatus: 'issued', studentId: 'student-1', semesterId: 'sem-1' }],
        [{ id: 'item-1' }],
        [{ id: 'item-2' }],
      ],
    );

    const { invoice, items } = await action.execute(
      { ...dto, feeTypeIds: ['fee-1', 'fee-2'] } as any,
      'staff-1',
    );

    expect(invoice.id).toBe('inv-1');
    expect(items).toHaveLength(2);

    // The number is taken inside the transaction that stores it.
    expect(numbering.next).toHaveBeenCalledWith('invoice', {}, db);

    expect(spy.actions()).toContain('finance.invoice.generated');
    const [event, tx] = spy.record.mock.calls[0];
    expect(tx).toBe(db);
    expect(event).toMatchObject({
      targetType: 'invoice',
      targetId: 'inv-1',
      actorId: 'staff-1',
      reason: 'semester_registration',
      newState: {
        invoiceNumber: 'INV/2026/000001',
        totalAmount: 1_150_000,
        invoiceStatus: 'issued',
        lineCount: 2,
      },
    });
  });

  const invoiceRow = [{ id: 'inv-1', invoiceNumber: 'INV/2026/000001', invoiceStatus: 'issued' }];
  const structure = (id: string, pricingMethod: string, amount: number, extra = {}) =>
    ({ id, pricingMethod, amount, currencyCode: 'UGX', ...extra });

  it.each([true, false])('calculates credit tuition and charges computer fees once when applicable (%s)', async (eligible) => {
    teaching.listBillableCourseUnits.mockResolvedValueOnce([
      { courseUnitId: 'unit-1', creditUnits: 3 },
      { courseUnitId: 'unit-2', creditUnits: 2 },
    ]);
    const { spy, action } = build([
      [tuition], [structure('fs-tuition', 'per_credit', 50_000)],
      [functional], [structure('fs-functional', 'fixed_amount', 100_000)],
      [{ id: 'fee-3', name: 'Computer fee' }], [structure('fs-computer', 'computer_fee', 25_000, {
        eligibleCourseUnitIds: eligible ? ['unit-1', 'unit-2'] : ['unit-3'],
      })],
    ], [invoiceRow, [{ id: 'item-1' }], [{ id: 'item-2' }], [{ id: 'item-3' }]]);
    const { items } = await action.execute({ ...dto, feeTypeIds: ['fee-1', 'fee-2', 'fee-3'] }, 'staff-1');
    expect(items).toHaveLength(eligible ? 3 : 2);
    expect(spy.record.mock.calls[0][0].newState).toMatchObject({
      totalAmount: eligible ? 375_000 : 350_000, totalCreditUnits: 5,
    });
  });

  it('uses one configured flat offer without loading credits or adding standard fees', async () => {
    const { spy, action } = build([
      [structure('offer-1', 'flat_offer', 300_000, { feeTypeId: tuition.id, programId: 'program-1' })], [tuition],
    ], [invoiceRow, [{ id: 'item-1' }]]);
    const { items } = await action.execute({ ...dto, feeTypeIds: undefined, flatOfferFeeStructureId: 'offer-1' }, 'staff-1');
    expect(items).toHaveLength(1);
    expect(teaching.listBillableCourseUnits).not.toHaveBeenCalled();
    expect(spy.record.mock.calls[0][0].newState).toMatchObject({ totalAmount: 300_000, pricingMode: 'flat_offer' });
  });

  it('refuses a flat offer from another programme and a mix of offer and standard fees', async () => {
    const { db, action } = build([[structure('offer-1', 'flat_offer', 300_000, { programId: 'other' })]]);
    await expect(action.execute({ ...dto, flatOfferFeeStructureId: 'offer-1' }, 'staff-1')).rejects.toThrow('Choose distinct');
    await expect(action.execute({ ...dto, feeTypeIds: undefined, flatOfferFeeStructureId: 'offer-1' }, 'staff-1'))
      .rejects.toThrow('No applicable flat offer');
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('refuses a flat offer when standard fees already exist on an active invoice', async () => {
    const { db, action } = build([
      [structure('offer-1', 'flat_offer', 300_000, { feeTypeId: tuition.id })], [tuition], [{ pricingMethod: 'per_credit' }],
    ]);
    await expect(action.execute({ ...dto, feeTypeIds: undefined, flatOfferFeeStructureId: 'offer-1' }, 'staff-1'))
      .rejects.toThrow('An active invoice');
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('refuses standard charges when a flat offer invoice is already active', async () => {
    const { db, action } = build([
      [tuition], [structure('fixed-1', 'fixed_amount', 300_000)], [{ pricingMethod: 'flat_offer' }],
    ]);
    await expect(action.execute(dto, 'staff-1')).rejects.toThrow('An active invoice');
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('refuses a repeat charge for the same fee type and semester registration', async () => {
    const { db, action } = build([
      [tuition], [structure('fixed-1', 'fixed_amount', 300_000)],
      [{ feeTypeId: tuition.id, pricingMethod: 'fixed_amount' }],
    ]);
    await expect(action.execute(dto, 'staff-1')).rejects.toThrow('already billed');
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('refuses course-based charges when the student has no approved credit load', async () => {
    const { db, action } = build([[tuition], [structure('fs-tuition', 'per_credit', 50_000)]]);
    teaching.listBillableCourseUnits.mockResolvedValueOnce([]);
    await expect(action.execute(dto, 'staff-1')).rejects.toThrow('Approve course registrations');
    expect(db.insert).not.toHaveBeenCalled();
  });
});
