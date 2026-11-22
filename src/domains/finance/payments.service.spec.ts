import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PaymentsService } from './payments.service';

/**
 * Covers Phase 6's core financial integrity rules: allocation must never
 * exceed the posted payment amount, and never exceed the invoice item's own
 * remaining balance. Mocked I/O — no live database.
 */
describe('PaymentsService.allocate', () => {
  function buildDbMock(opts: {
    payment: any;
    item: any;
    paymentAllocations: any[];
    itemAllocations: any[];
  }) {
    const outerSelectLimitMock = jest.fn().mockResolvedValueOnce([opts.payment]).mockResolvedValueOnce([opts.item]);

    const txSelectWhereMock = jest
      .fn()
      .mockResolvedValueOnce(opts.paymentAllocations) // total allocated against this payment so far
      .mockResolvedValueOnce(opts.itemAllocations); // total allocated against this invoice item so far

    const tx: any = {
      select: jest.fn(() => ({ from: () => ({ where: txSelectWhereMock }) })),
      insert: jest.fn(() => ({ values: () => ({ returning: jest.fn().mockResolvedValue([{ id: 'alloc-1' }]) }) })),
      update: jest.fn(() => ({ set: () => ({ where: jest.fn().mockResolvedValue(undefined) }) })),
    };

    const db: any = {
      select: jest.fn(() => ({ from: () => ({ where: () => ({ limit: outerSelectLimitMock }) }) })),
      transaction: jest.fn((cb: any) => cb(tx)),
    };

    return { db, tx };
  }

  const payment = { id: 'pay-1', amount: 500_000, paymentStatus: 'posted' };
  const item = { id: 'item-1', invoiceId: 'inv-1', lineAmount: 1_500_000 };

  it('rejects an allocation that would exceed the posted payment amount', async () => {
    const { db } = buildDbMock({
      payment,
      item,
      paymentAllocations: [{ allocatedAmount: 400_000 }], // already 400k allocated out of a 500k payment
      itemAllocations: [],
    });

    const service = new PaymentsService(db, {} as any, { record: jest.fn() } as any, { getStudentSummary: jest.fn(async () => ({ id: 'student-1' })) } as any);

    await expect(
      service.allocate({ paymentId: 'pay-1', invoiceItemId: 'item-1', amount: 200_000 }, 'staff-1'),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects an allocation that would exceed the invoice item remaining balance', async () => {
    const { db } = buildDbMock({
      payment,
      item,
      paymentAllocations: [],
      itemAllocations: [{ allocatedAmount: 1_400_000 }], // item nearly fully covered already
    });

    const service = new PaymentsService(db, {} as any, { record: jest.fn() } as any, { getStudentSummary: jest.fn(async () => ({ id: 'student-1' })) } as any);

    await expect(
      service.allocate({ paymentId: 'pay-1', invoiceItemId: 'item-1', amount: 200_000 }, 'staff-1'),
    ).rejects.toThrow(BadRequestException);
  });

  it('throws NotFoundException for a payment that does not exist', async () => {
    const outerSelectLimitMock = jest.fn().mockResolvedValueOnce([]);
    const db: any = {
      select: jest.fn(() => ({ from: () => ({ where: () => ({ limit: outerSelectLimitMock }) }) })),
      transaction: jest.fn(),
    };

    const service = new PaymentsService(db, {} as any, { record: jest.fn() } as any, { getStudentSummary: jest.fn(async () => ({ id: 'student-1' })) } as any);

    await expect(
      service.allocate({ paymentId: 'missing', invoiceItemId: 'item-1', amount: 100 }, 'staff-1'),
    ).rejects.toThrow(NotFoundException);
  });
});
