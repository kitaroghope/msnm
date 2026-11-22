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
  };
  const identity: any = {
    getStudentSummary: jest.fn(async (id: string) =>
      id === 'student-1'
        ? { id: 'student-1', studentNumber: 'MSNM/2026/00001', fullName: 'Jane Doe', status: 'active' }
        : null,
    ),
  };
  const numbering: any = { next: jest.fn(async () => 'INV/2026/000001') };

  const tuition = { id: 'fee-1', code: 'TUITION', name: 'Tuition' };
  const functional = { id: 'fee-2', code: 'FUNCTIONAL', name: 'Functional fees' };

  const dto = { semesterRegistrationId: 'semreg-1', studentId: 'student-1', feeTypeIds: ['fee-1'] };

  const build = (selects: any[][], inserts: any[][] = []) => {
    const { db } = createFakeDb({ selects, inserts });
    const spy = createAuditSpy();
    const action = new GenerateSemesterInvoiceAction(db, academicLifecycle, numbering, spy.audit, identity);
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
});
