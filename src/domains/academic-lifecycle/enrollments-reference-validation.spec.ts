import { EnrollmentsService } from './enrollments.service';
import { createAuditSpy, createFakeDb } from '../../testing/db-mock';

/**
 * Phase 2's integrity rule: "a program enrollment must point to a valid
 * student and valid program". The student id arrives from a client and no
 * foreign key can protect it across the domain boundary, so the write path
 * must confirm it resolves before storing it.
 */
describe('Academic Lifecycle cross-domain reference validation', () => {
  const identity = {
    getStudentSummary: jest.fn(async (studentId: string) =>
      studentId === 'student-1'
        ? { id: 'student-1', studentNumber: 'MSNM/2026/00001', fullName: 'Jane Doe', status: 'active' }
        : null,
    ),
  } as any;

  beforeEach(() => jest.clearAllMocks());

  it('refuses a program enrollment for a student that does not exist', async () => {
    const { db } = createFakeDb({ selects: [[{ id: 'program-1' }]] });
    const spy = createAuditSpy();
    const service = new EnrollmentsService(db, spy.audit, identity, { decide: jest.fn(async () => ({ id: 'approval-1', status: 'approved' })), request: jest.fn(), listPending: jest.fn() } as any);

    await expect(
      service.createProgramEnrollment(
        { studentId: 'student-unknown', programId: 'program-1', startDate: '2026-01-15' },
        'staff-1',
      ),
    ).rejects.toThrow('Student not found');

    expect(db.insert).not.toHaveBeenCalled();
  });

  it('accepts a program enrollment for a known student', async () => {
    const { db } = createFakeDb({
      selects: [[{ id: 'program-1' }]],
      inserts: [[{ id: 'enroll-1', studentId: 'student-1', status: 'active' }]],
    });
    const spy = createAuditSpy();
    const service = new EnrollmentsService(db, spy.audit, identity, { decide: jest.fn(async () => ({ id: 'approval-1', status: 'approved' })), request: jest.fn(), listPending: jest.fn() } as any);

    const row = await service.createProgramEnrollment(
      { studentId: 'student-1', programId: 'program-1', startDate: '2026-01-15' },
      'staff-1',
    );

    expect(row.id).toBe('enroll-1');
  });
});
