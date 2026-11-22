import { PaymentsService } from './payments.service';
import { createAuditSpy, createFakeDb } from '../../testing/db-mock';

/**
 * Phase 1's baseline asks the finance contract for "billing status / settlement
 * position". `getStudentBalance` answered neither: it collapsed every invoice
 * into one number and ignored payments entirely — so a student with one paid
 * invoice and one cancelled one looked identical to a student with a debt.
 */
describe('Finance settlement position', () => {
  const identity: any = { getStudentSummary: jest.fn(async () => ({ id: 'student-1' })) };

  const invoice = (overrides: Record<string, unknown>) => ({
    id: 'inv-1',
    invoiceNumber: 'INV/2026/000001',
    semesterId: 'sem-1',
    invoiceStatus: 'issued',
    currencyCode: 'UGX',
    totalAmount: 1_000_000,
    outstandingAmount: 1_000_000,
    invoiceDate: new Date('2026-02-01'),
    dueDate: '2026-02-28',
    ...overrides,
  });

  beforeEach(() => jest.clearAllMocks());

  it('separates billed, paid and outstanding money', async () => {
    const { db } = createFakeDb({
      selects: [
        [
          invoice({ id: 'inv-1', totalAmount: 1_000_000, outstandingAmount: 400_000, invoiceStatus: 'partially_paid' }),
          invoice({ id: 'inv-2', invoiceNumber: 'INV/2026/000002', totalAmount: 500_000, outstandingAmount: 0, invoiceStatus: 'paid' }),
        ],
        [
          {
            id: 'pay-1',
            paymentReference: 'PAY/2026/000001',
            amount: 1_100_000,
            currencyCode: 'UGX',
            paymentMethod: 'bank',
            paymentStatus: 'posted',
            paymentDate: new Date('2026-02-10'),
          },
        ],
      ],
    });
    const spy = createAuditSpy();
    const service = new PaymentsService(db, {} as any, spy.audit, identity);

    const statement = await service.getStudentStatement('student-1');

    expect(statement.totalBilled).toBe(1_500_000);
    expect(statement.totalPaid).toBe(1_100_000);
    expect(statement.totalOutstanding).toBe(400_000);
    expect(statement.invoices).toHaveLength(2);
    expect(statement.payments).toHaveLength(1);
  });

  it('does not count a reversed payment as money received', async () => {
    const { db } = createFakeDb({
      selects: [
        [invoice({ totalAmount: 500_000, outstandingAmount: 500_000 })],
        [
          {
            id: 'pay-1',
            paymentReference: 'PAY/2026/000001',
            amount: 500_000,
            currencyCode: 'UGX',
            paymentMethod: 'cash',
            paymentStatus: 'reversed',
            paymentDate: new Date('2026-02-10'),
          },
        ],
      ],
    });
    const spy = createAuditSpy();
    const service = new PaymentsService(db, {} as any, spy.audit, identity);

    const statement = await service.getStudentStatement('student-1');

    expect(statement.totalPaid).toBe(0);
    expect(statement.totalOutstanding).toBe(500_000);
  });

  it('counts overdue invoices so clearance rules can see them', async () => {
    const { db } = createFakeDb({
      selects: [
        [
          invoice({ id: 'inv-1', invoiceStatus: 'overdue', outstandingAmount: 200_000 }),
          invoice({ id: 'inv-2', invoiceStatus: 'issued', outstandingAmount: 100_000 }),
        ],
        [],
      ],
    });
    const spy = createAuditSpy();
    const service = new PaymentsService(db, {} as any, spy.audit, identity);

    const statement = await service.getStudentStatement('student-1');

    expect(statement.overdueInvoiceCount).toBe(1);
    expect(statement.currencyCode).toBe('UGX');
  });

  it('exposes per-invoice status, not just a total', async () => {
    const { db } = createFakeDb({
      selects: [[invoice({ id: 'inv-1', invoiceStatus: 'partially_paid', outstandingAmount: 250_000 })]],
    });
    const spy = createAuditSpy();
    const service = new PaymentsService(db, {} as any, spy.audit, identity);

    const statuses = await service.listInvoiceStatuses('student-1');

    expect(statuses).toHaveLength(1);
    expect(statuses[0]).toMatchObject({
      invoiceNumber: 'INV/2026/000001',
      invoiceStatus: 'partially_paid',
      outstandingAmount: 250_000,
      dueDate: '2026-02-28',
    });
  });

  it('reports an empty statement rather than inventing a currency', async () => {
    const { db } = createFakeDb({ selects: [[], []] });
    const spy = createAuditSpy();
    const service = new PaymentsService(db, {} as any, spy.audit, identity);

    const statement = await service.getStudentStatement('student-1');

    expect(statement).toMatchObject({
      totalBilled: 0,
      totalPaid: 0,
      totalOutstanding: 0,
      overdueInvoiceCount: 0,
    });
  });
});
