import { BadRequestException } from '@nestjs/common';
import { ApplicationsService } from './applications.service';
import { createAuditSpy, createFakeDb } from '../../testing/db-mock';

describe('application program validation', () => {
  const dto = {
    firstName: 'Jane', lastName: 'Doe', email: 'jane@example.test',
    applicantCategory: 'national', admissionCycleId: 'cycle-1', programId: 'program-1',
  };

  it('rejects an unavailable program before allocating numbers or writing records', async () => {
    const { db } = createFakeDb({ selects: [[{ id: 'cycle-1' }]] });
    const numbering = { next: jest.fn() } as any;
    const audit = createAuditSpy();
    const academic = { isProgramAvailableForAdmission: jest.fn().mockResolvedValue(false) } as any;
    const service = new ApplicationsService(db, numbering, audit.audit, academic);

    await expect(service.submit(dto)).rejects.toThrow(BadRequestException);
    expect(academic.isProgramAvailableForAdmission).toHaveBeenCalledWith('program-1', db);
    expect(numbering.next).not.toHaveBeenCalled();
    expect(db.insert).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('submits an application when its program is available', async () => {
    const { db } = createFakeDb({
      selects: [[{ id: 'cycle-1' }]],
      inserts: [[{ id: 'applicant-1' }], [{ id: 'application-1' }]],
    });
    const numbering = { next: jest.fn().mockResolvedValueOnce('APP/1').mockResolvedValueOnce('REF/1') } as any;
    const audit = createAuditSpy();
    const academic = { isProgramAvailableForAdmission: jest.fn().mockResolvedValue(true) } as any;
    const service = new ApplicationsService(db, numbering, audit.audit, academic);

    await expect(service.submit(dto)).resolves.toEqual({
      applicationId: 'application-1', applicantReference: 'APP/1', applicationReference: 'REF/1',
    });
    expect(db.insert).toHaveBeenCalledTimes(3);
    expect(audit.record).toHaveBeenCalledTimes(1);
  });
});
