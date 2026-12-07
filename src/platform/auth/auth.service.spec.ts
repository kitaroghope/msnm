import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';

/**
 * Covers Phase 9's "High-Risk Workflow Coverage" item: refresh-token
 * rotation and reuse detection. No live database — the Drizzle query
 * builder is mocked at the chain level so this runs as a pure unit test.
 */
describe('AuthService.refresh', () => {
  function buildDbMock() {
    const selectLimitMock = jest.fn();
    const updateWhereMock = jest.fn().mockResolvedValue(undefined);
    const insertValuesMock = jest.fn().mockResolvedValue(undefined);

    const db: any = {
      select: jest.fn(() => ({ from: () => ({ where: () => ({ limit: selectLimitMock }) }) })),
      insert: jest.fn(() => ({ values: insertValuesMock })),
      update: jest.fn(() => ({ set: () => ({ where: updateWhereMock }) })),
      execute: jest.fn().mockResolvedValue(undefined),
    };
    db.transaction = jest.fn((fn) => fn(db));

    return { db, selectLimitMock, updateWhereMock, insertValuesMock };
  }

  const jwtMock: any = { sign: jest.fn(() => 'signed.access.token') };
  const configMock: any = {
    getOrThrow: jest.fn((key: string) => (key === 'JWT_ACCESS_SECRET' ? 'test-secret' : undefined)),
    get: jest.fn((key: string) => (key === 'JWT_ACCESS_TTL' ? '15m' : key === 'JWT_REFRESH_TTL_DAYS' ? '30' : undefined)),
  };

  it('rotates a valid, unrevoked refresh token and issues a new pair', async () => {
    const { db, selectLimitMock } = buildDbMock();
    const existingRecord = {
      id: 'token-1',
      userId: 'user-1',
      familyId: 'family-1',
      revoked: false,
      expiresAt: new Date(Date.now() + 1000 * 60 * 60), // future, still valid
    };
    selectLimitMock
      .mockResolvedValueOnce([existingRecord]) // lookup by presented token hash
      .mockResolvedValueOnce([existingRecord]) // re-read after family lock
      .mockResolvedValueOnce([{ id: 'token-2' }]); // lookup of the newly-issued token

    const auth = new AuthService(db, jwtMock, configMock);
    const result = await auth.refresh('raw-refresh-token');

    expect(result.accessToken).toBe('signed.access.token');
    expect(typeof result.refreshToken).toBe('string');
    expect(db.insert).toHaveBeenCalledTimes(1); // new token row created
    expect(db.update).toHaveBeenCalledTimes(1); // old token row marked revoked + replacedByTokenId set
  });

  it('detects reuse of an already-revoked token and revokes the whole family instead of rotating', async () => {
    const { db, selectLimitMock } = buildDbMock();
    const revokedRecord = {
      id: 'token-1',
      userId: 'user-1',
      familyId: 'family-1',
      revoked: true, // already rotated once — presenting it again is a theft signal
      expiresAt: new Date(Date.now() + 1000 * 60 * 60),
    };
    selectLimitMock.mockResolvedValueOnce([revokedRecord]).mockResolvedValueOnce([revokedRecord]);

    const auth = new AuthService(db, jwtMock, configMock);

    await expect(auth.refresh('stolen-raw-token')).rejects.toThrow(UnauthorizedException);
    expect(db.update).toHaveBeenCalledTimes(1); // revokeFamily was called
    expect(db.insert).not.toHaveBeenCalled(); // no new token issued
  });

  it('detects an expired token and revokes the family rather than rotating', async () => {
    const { db, selectLimitMock } = buildDbMock();
    const expiredRecord = {
      id: 'token-1',
      userId: 'user-1',
      familyId: 'family-1',
      revoked: false,
      expiresAt: new Date(Date.now() - 1000), // already expired
    };
    selectLimitMock.mockResolvedValueOnce([expiredRecord]).mockResolvedValueOnce([expiredRecord]);

    const auth = new AuthService(db, jwtMock, configMock);

    await expect(auth.refresh('expired-raw-token')).rejects.toThrow(UnauthorizedException);
    expect(db.update).toHaveBeenCalledTimes(1);
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('rejects a refresh token that does not exist at all', async () => {
    const { db, selectLimitMock } = buildDbMock();
    selectLimitMock.mockResolvedValueOnce([]);

    const auth = new AuthService(db, jwtMock, configMock);

    await expect(auth.refresh('unknown-token')).rejects.toThrow(UnauthorizedException);
  });

  it('refuses rotation if the token was revoked while waiting for the family lock', async () => {
    const { db, selectLimitMock } = buildDbMock();
    const record = { id: 'token-1', userId: 'user-1', familyId: 'family-1', revoked: false,
      expiresAt: new Date(Date.now() + 3600000) };
    selectLimitMock.mockResolvedValueOnce([record]).mockResolvedValueOnce([{ ...record, revoked: true }]);
    const auth = new AuthService(db, jwtMock, configMock);

    await expect(auth.refresh('raw-refresh-token')).rejects.toThrow(UnauthorizedException);
    expect(db.execute).toHaveBeenCalledTimes(1);
    expect(db.insert).not.toHaveBeenCalled();
    expect(db.update).toHaveBeenCalledTimes(1);
  });
});
