import { Injectable, Inject, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { eq, and, sql } from 'drizzle-orm';
import { randomUUID, createHash } from 'crypto';
import * as bcrypt from 'bcryptjs';
import { DRIZZLE } from '../database/database.module';
import * as schema from '../database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

type Db = NodePgDatabase<typeof schema>;

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async validateCredentials(email: string, password: string) {
    const [user] = await this.db
      .select()
      .from(schema.users)
      .where(and(eq(schema.users.email, email), eq(schema.users.status, 'active')))
      .limit(1);

    if (!user) throw new UnauthorizedException('Invalid credentials');
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid credentials');
    return user;
  }

  private signAccessToken(userId: string) {
    return this.jwt.sign(
      { sub: userId, tokenId: randomUUID() },
      { secret: this.config.getOrThrow('JWT_ACCESS_SECRET'), expiresIn: this.config.get('JWT_ACCESS_TTL') ?? '15m' },
    );
  }

  /** Issues a fresh access + refresh token pair, starting a new rotation family for this device. */
  async issueTokenPair(userId: string, deviceLabel?: string) {
    const familyId = randomUUID();
    return this.issueFromFamily(userId, familyId, deviceLabel);
  }

  private async issueFromFamily(userId: string, familyId: string, deviceLabel?: string, db: Db = this.db) {
    const refreshTtlDays = Number(this.config.get('JWT_REFRESH_TTL_DAYS') ?? 30);
    const rawRefreshToken = randomUUID() + randomUUID();
    const expiresAt = new Date(Date.now() + refreshTtlDays * 24 * 60 * 60 * 1000);

    await db.insert(schema.refreshTokens).values({
      userId,
      familyId,
      tokenHash: hashToken(rawRefreshToken),
      deviceLabel,
      expiresAt,
    });

    return {
      accessToken: this.signAccessToken(userId),
      refreshToken: rawRefreshToken,
    };
  }

  /**
   * Rotates a refresh token: the presented token is marked revoked and a new
   * one issued in the same family. If a token that was already rotated
   * (has replacedByTokenId set, or is revoked) is presented again, that is a
   * reuse/theft signal — the entire family is revoked immediately.
   */
  async refresh(rawRefreshToken: string) {
    const tokenHash = hashToken(rawRefreshToken);
    const result = await this.db.transaction(async (tx) => {
      const [initial] = await tx.select().from(schema.refreshTokens)
        .where(eq(schema.refreshTokens.tokenHash, tokenHash)).limit(1);

      if (!initial) return { error: 'Invalid refresh token' } as const;

      // Serialize all rotations and reuse checks in this family, including
      // requests presenting different generations of the same token chain.
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${initial.familyId}, 0))`);
      const [record] = await tx.select().from(schema.refreshTokens)
        .where(eq(schema.refreshTokens.tokenHash, tokenHash)).limit(1);

      if (record.revoked || record.expiresAt < new Date()) {
        await tx.update(schema.refreshTokens).set({ revoked: true })
          .where(eq(schema.refreshTokens.familyId, record.familyId));
        // Return, rather than throw, so family revocation commits.
        return { error: 'Refresh token reuse detected — session revoked' } as const;
      }

      const pair = await this.issueFromFamily(record.userId, record.familyId, undefined, tx);
      const [newest] = await tx.select().from(schema.refreshTokens)
        .where(eq(schema.refreshTokens.tokenHash, hashToken(pair.refreshToken))).limit(1);
      await tx.update(schema.refreshTokens).set({ revoked: true, replacedByTokenId: newest?.id })
        .where(eq(schema.refreshTokens.id, record.id));

      return { pair } as const;
    });
    if ('error' in result) throw new UnauthorizedException(result.error);
    return result.pair;
  }

  async revokeFamily(familyId: string) {
    await this.db
      .update(schema.refreshTokens)
      .set({ revoked: true })
      .where(eq(schema.refreshTokens.familyId, familyId));
  }

  async revokeAllForUser(userId: string) {
    await this.db
      .update(schema.refreshTokens)
      .set({ revoked: true })
      .where(eq(schema.refreshTokens.userId, userId));
  }
}
