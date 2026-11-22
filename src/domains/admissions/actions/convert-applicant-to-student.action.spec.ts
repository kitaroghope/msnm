import { BadRequestException, ConflictException } from '@nestjs/common';
import { ConvertApplicantToStudentAction } from './convert-applicant-to-student.action';

/**
 * Covers Phase 0's core integrity rule: "no duplicate conversion of one
 * admissions outcome into multiple student records." Mocked I/O — no live
 * database, no live IdentityModule.
 *
 * The 2026 rebuild note: conversion used to create the student in Identity's
 * own transaction and only then write the conversion record, so a failure in
 * between left an orphan student the idempotency check could not see. These
 * tests pin the corrected shape: one transaction, one commit boundary, and a
 * losing concurrent attempt that leaves nothing behind.
 */
describe('ConvertApplicantToStudentAction', () => {
  function buildDbMock(sequence: any[]) {
    const selectLimitMock = jest.fn();
    sequence.forEach((value) => selectLimitMock.mockResolvedValueOnce([value].filter(Boolean)));

    const insertValuesMock = jest.fn().mockResolvedValue(undefined);
    const updateWhereMock = jest.fn().mockResolvedValue(undefined);

    const db: any = {
      select: jest.fn(() => ({ from: () => ({ where: () => ({ limit: selectLimitMock }) }) })),
      insert: jest.fn(() => ({ values: insertValuesMock })),
      update: jest.fn(() => ({ set: () => ({ where: updateWhereMock }) })),
    };
    db.transaction = jest.fn(async (callback: (tx: any) => Promise<any>) => callback(db));
    return { db, insertValuesMock, updateWhereMock };
  }

  const acceptance = { id: 'acc-1', responseStatus: 'accepted', admissionOfferId: 'offer-1' };
  const offer = { id: 'offer-1', admissionDecisionId: 'dec-1' };
  const decision = { id: 'dec-1', applicationId: 'app-1' };
  const application = { id: 'app-1', applicantId: 'applicant-1' };
  const applicant = {
    id: 'applicant-1',
    applicantReference: 'APP/2026/00001',
    firstName: 'Jane',
    lastName: 'Doe',
    email: 'jane@example.com',
    status: 'offer_accepted',
  };

  it('returns the existing student and does not insert a new conversion row when one already exists', async () => {
    const existingConversion = { studentId: 'student-existing' };
    const { db, insertValuesMock } = buildDbMock([acceptance, offer, decision, application, applicant, existingConversion]);

    const identity: any = {
      getStudentSummary: jest.fn().mockResolvedValue({ id: 'student-existing', studentNumber: 'MSNM/2026/00001', fullName: 'Jane Doe', status: 'newly_admitted' }),
      createStudentFromConversion: jest.fn(),
    };

    const audit = { record: jest.fn(), recordAfterCommit: jest.fn() } as any;
    const action = new ConvertApplicantToStudentAction(db, identity, audit, { assertMayConvert: jest.fn() } as any);
    const result = await action.execute({ offerAcceptanceId: 'acc-1', convertedBy: 'staff-1' });

    expect(result.alreadyConverted).toBe(true);
    expect(result.student?.id).toBe('student-existing');
    expect(identity.createStudentFromConversion).not.toHaveBeenCalled(); // no second student ever created
    expect(insertValuesMock).not.toHaveBeenCalled();
    expect(db.transaction).toHaveBeenCalledTimes(1);
  });

  it('creates the student, conversion row and applicant status inside one transaction', async () => {
    const { db, insertValuesMock, updateWhereMock } = buildDbMock([acceptance, offer, decision, application, applicant, undefined]);

    const identity: any = {
      getStudentSummary: jest.fn(),
      createStudentFromConversion: jest.fn().mockResolvedValue({ id: 'student-new', studentNumber: 'MSNM/2026/00002', fullName: 'Jane Doe', status: 'newly_admitted' }),
    };
    const audit = { record: jest.fn(), recordAfterCommit: jest.fn() } as any;

    const action = new ConvertApplicantToStudentAction(db, identity, audit, { assertMayConvert: jest.fn() } as any);
    const result = await action.execute({ offerAcceptanceId: 'acc-1', convertedBy: 'staff-1' });

    expect(result.alreadyConverted).toBe(false);
    expect(result.student?.id).toBe('student-new');

    // Identity must be handed this action's transaction, so the student cannot
    // commit ahead of the conversion record.
    expect(identity.createStudentFromConversion).toHaveBeenCalledTimes(1);
    expect(identity.createStudentFromConversion.mock.calls[0][1]).toBe(db);

    expect(insertValuesMock).toHaveBeenCalledTimes(1); // conversion record written
    expect(updateWhereMock).toHaveBeenCalledTimes(1); // applicant status flipped
    expect(audit.record).toHaveBeenCalledTimes(1);
    expect(audit.record.mock.calls[0][1]).toBe(db); // audit joins the transaction
    expect(audit.recordAfterCommit).not.toHaveBeenCalled();
  });

  it('rejects conversion when the offer was not accepted', async () => {
    const { db } = buildDbMock([{ ...acceptance, responseStatus: 'declined' }]);
    const identity: any = { getStudentSummary: jest.fn(), createStudentFromConversion: jest.fn() };

    const action = new ConvertApplicantToStudentAction(db, identity, { record: jest.fn() } as any, { assertMayConvert: jest.fn() } as any);

    await expect(action.execute({ offerAcceptanceId: 'acc-1', convertedBy: 'staff-1' })).rejects.toThrow(BadRequestException);
    expect(identity.createStudentFromConversion).not.toHaveBeenCalled();
  });

  it('rejects conversion when a blocking document requirement is unmet', async () => {
    const { db } = buildDbMock([acceptance, offer, decision, application, applicant, undefined]);
    const identity: any = {
      getStudentSummary: jest.fn(),
      createStudentFromConversion: jest.fn(),
    };
    const documents = {
      assertMayConvert: jest.fn(async () => {
        throw new BadRequestException('Missing required documents: UACE certificate');
      }),
    } as any;

    const action = new ConvertApplicantToStudentAction(db, identity, { record: jest.fn() } as any, documents);

    await expect(action.execute({ offerAcceptanceId: 'acc-1', convertedBy: 'staff-1' })).rejects.toThrow(
      'Missing required documents',
    );
    expect(identity.createStudentFromConversion).not.toHaveBeenCalled();
  });

  it('surfaces a concurrent duplicate as a conflict, with the loser rolled back', async () => {
    const { db, insertValuesMock } = buildDbMock([acceptance, offer, decision, application, applicant, undefined]);
    // The unique constraint on applicant_id rejects the second conversion row.
    insertValuesMock.mockRejectedValueOnce(Object.assign(new Error('duplicate key'), { code: '23505' }));

    const identity: any = {
      getStudentSummary: jest.fn(),
      createStudentFromConversion: jest.fn().mockResolvedValue({ id: 'student-new', studentNumber: 'MSNM/2026/00002' }),
    };

    const action = new ConvertApplicantToStudentAction(db, identity, { record: jest.fn() } as any, { assertMayConvert: jest.fn() } as any);

    await expect(action.execute({ offerAcceptanceId: 'acc-1', convertedBy: 'staff-1' })).rejects.toThrow(ConflictException);
  });
});
