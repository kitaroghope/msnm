import { PaymentsService } from './payments.service';
import { createAuditSpy, createFakeDb } from '../../testing/db-mock';

/**
 * Money is the sharpest case for cross-domain validation: a payment posted
 * against a student id that resolves to nobody is unrecoverable, because the
 * money is real and the counterparty does not exist.
 */
describe('Finance cross-domain reference validation', () => {
  const identity = {
    getStudentSummary: jest.fn(async (studentId: string) =>
      studentId === 'student-1'
        ? { id: 'student-1', studentNumber: 'MSNM/2026/00001', fullName: 'Jane Doe', status: 'active' }
        : null,
    ),
  } as any;

  beforeEach(() => jest.clearAllMocks());

  it('refuses to post a payment for a student that does not exist', async () => {
    const { db } = createFakeDb();
    const spy = createAuditSpy();
    const service = new PaymentsService(db, {} as any, spy.audit, identity);

    await expect(service.postPayment({ studentId: 'student-unknown', amount: 500_000 }, 'staff-1')).rejects.toThrow(
      'Student not found',
    );

    expect(db.insert).not.toHaveBeenCalled();
    expect(spy.record).not.toHaveBeenCalled();
  });
});
