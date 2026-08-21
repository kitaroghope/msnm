import { BadRequestException } from '@nestjs/common';
import { ConvertApplicantToStudentAction } from './convert-applicant-to-student.action';

/**
 * Covers Phase 0's core integrity rule: "no duplicate conversion of one
 * admissions outcome into multiple student records." Mocked I/O — no live
 * database, no live IdentityModule.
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
    return { db, insertValuesMock, updateWhereMock };
  }

  const acceptance = { id: 'acc-1', responseStatus: 'accepted', admissionOfferId: 'offer-1' };
  const offer = { id: 'offer-1', admissionDecisionId: 'dec-1' };
  const decision = { id: 'dec-1', applicationId: 'app-1' };
  const application = { id: 'app-1', applicantId: 'applicant-1' };
  const applicant = { id: 'applicant-1', firstName: 'Jane', lastName: 'Doe', email: 'jane@example.com' };

  it('returns the existing student and does not insert a new conversion row when one already exists', async () => {
    const existingConversion = { studentId: 'student-existing' };
    const { db, insertValuesMock } = buildDbMock([acceptance, offer, decision, application, applicant, existingConversion]);

    const identity: any = {
      getStudentSummary: jest.fn().mockResolvedValue({ id: 'student-existing', studentNumber: 'MSNM/2026/00001', fullName: 'Jane Doe', status: 'newly_admitted' }),
      createStudentFromConversion: jest.fn(),
    };

    const action = new ConvertApplicantToStudentAction(db, identity);
    const result = await action.execute({ offerAcceptanceId: 'acc-1', convertedBy: 'staff-1' });

    expect(result.alreadyConverted).toBe(true);
    expect(result.student?.id).toBe('student-existing');
    expect(identity.createStudentFromConversion).not.toHaveBeenCalled(); // no second student ever created
    expect(insertValuesMock).not.toHaveBeenCalled();
  });

  it('creates a new student and conversion record when none exists yet', async () => {
    const { db, insertValuesMock, updateWhereMock } = buildDbMock([acceptance, offer, decision, application, applicant, undefined]);

    const identity: any = {
      getStudentSummary: jest.fn(),
      createStudentFromConversion: jest.fn().mockResolvedValue({ id: 'student-new', studentNumber: 'MSNM/2026/00002', fullName: 'Jane Doe', status: 'newly_admitted' }),
    };

    const action = new ConvertApplicantToStudentAction(db, identity);
    const result = await action.execute({ offerAcceptanceId: 'acc-1', convertedBy: 'staff-1' });

    expect(result.alreadyConverted).toBe(false);
    expect(result.student?.id).toBe('student-new');
    expect(identity.createStudentFromConversion).toHaveBeenCalledTimes(1);
    expect(insertValuesMock).toHaveBeenCalledTimes(1); // conversion record written
    expect(updateWhereMock).toHaveBeenCalledTimes(1); // applicant status flipped to converted_to_student
  });

  it('rejects conversion when the offer was not accepted', async () => {
    const { db } = buildDbMock([{ ...acceptance, responseStatus: 'declined' }]);
    const identity: any = { getStudentSummary: jest.fn(), createStudentFromConversion: jest.fn() };

    const action = new ConvertApplicantToStudentAction(db, identity);

    await expect(action.execute({ offerAcceptanceId: 'acc-1', convertedBy: 'staff-1' })).rejects.toThrow(BadRequestException);
    expect(identity.createStudentFromConversion).not.toHaveBeenCalled();
  });
});
