import { NumberingService } from './numbering.service';

/**
 * Business identifiers must be allocated atomically (phase-2b §5). These
 * tests pin the formatting contract and the year-scoping behaviour, since a
 * silent change there would renumber every future document.
 */
describe('NumberingService', () => {
  function buildDb(row: Record<string, unknown> | undefined) {
    const execute = jest.fn().mockResolvedValue({ rows: row ? [row] : [] });
    return { db: { execute } as any, execute };
  }

  it('formats year-scoped numbers with the declared prefix and padding', async () => {
    const { db } = buildDb({ last_value: 41 });
    const service = new NumberingService(db);

    await expect(service.next('invoice', { year: 2026 })).resolves.toBe('INV/2026/000041');
  });

  it('pads short values and does not truncate long ones', async () => {
    const { db } = buildDb({ last_value: 3 });
    const service = new NumberingService(db);
    await expect(service.next('student', { year: 2026 })).resolves.toBe('MSNM/2026/00003');

    const big = buildDb({ last_value: 1234567 });
    await expect(new NumberingService(big.db).next('student', { year: 2026 })).resolves.toBe('MSNM/2026/1234567');
  });

  it('uses the current UTC year when none is supplied', async () => {
    const { db, execute } = buildDb({ last_value: 1 });
    const service = new NumberingService(db);

    const result = await service.next('payment');

    expect(result).toBe(`PAY/${new Date().getUTCFullYear()}/000001`);
    // The sequence key itself carries the year, which is what makes the counter reset annually.
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it('allocates inside the caller transaction when one is passed', async () => {
    const { db } = buildDb({ last_value: 9 });
    const tx = { execute: jest.fn().mockResolvedValue({ rows: [{ last_value: 10 }] }) } as any;
    const service = new NumberingService(db);

    await expect(service.next('transcript', { year: 2026 }, tx)).resolves.toBe('TRN/2026/00010');
    expect(tx.execute).toHaveBeenCalledTimes(1);
  });

  it('fails loudly if the sequence statement returns no row', async () => {
    const { db } = buildDb(undefined);
    const service = new NumberingService(db);

    await expect(service.next('invoice', { year: 2026 })).rejects.toThrow(/did not return a value/);
  });
});
