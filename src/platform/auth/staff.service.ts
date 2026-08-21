import { Injectable, Inject, ConflictException } from '@nestjs/common';
import { eq, isNull } from 'drizzle-orm';
import * as bcrypt from 'bcryptjs';
import { DRIZZLE } from '../database/database.module';
import * as schema from '../database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { CreateStaffDto } from './dto/staff.dto';
import { StaffContract, StaffSummary } from './contracts/staff.contract';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
export class StaffService implements StaffContract {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  list() {
    return this.db.select().from(schema.staffProfiles).where(isNull(schema.staffProfiles.deletedAt));
  }

  async getStaffProfileSummary(staffProfileId: string): Promise<StaffSummary | null> {
    const [row] = await this.db.select().from(schema.staffProfiles).where(eq(schema.staffProfiles.id, staffProfileId)).limit(1);
    if (!row) return null;
    return { id: row.id, fullName: `${row.firstName} ${row.lastName}`, status: row.status };
  }

  /**
   * A staff member always gets exactly one login identity (User) plus one
   * StaffProfile — created atomically so a login can never exist without an
   * institutional profile, or vice versa.
   */
  async create(dto: CreateStaffDto) {
    const [existingUser] = await this.db.select().from(schema.users).where(eq(schema.users.email, dto.email)).limit(1);
    if (existingUser) throw new ConflictException('A user with this email already exists');

    const passwordHash = await bcrypt.hash(dto.password, 12);

    return this.db.transaction(async (tx) => {
      const [user] = await tx
        .insert(schema.users)
        .values({ username: dto.email.split('@')[0], email: dto.email, passwordHash, status: 'active' })
        .returning();

      const [profile] = await tx
        .insert(schema.staffProfiles)
        .values({
          userId: user.id,
          staffNumber: dto.staffNumber,
          firstName: dto.firstName,
          lastName: dto.lastName,
          email: dto.email,
          phone: dto.phone,
          departmentId: dto.departmentId,
          status: 'active',
        })
        .returning();

      return { user: { id: user.id, email: user.email, status: user.status }, profile };
    });
  }

  async softDelete(id: string) {
    const [profile] = await this.db.select().from(schema.staffProfiles).where(eq(schema.staffProfiles.id, id)).limit(1);
    if (!profile) return null;

    return this.db.transaction(async (tx) => {
      await tx.update(schema.staffProfiles).set({ deletedAt: new Date(), status: 'archived' }).where(eq(schema.staffProfiles.id, id));
      // Login is disabled, not deleted — audit trails referencing this user must remain resolvable.
      await tx.update(schema.users).set({ status: 'archived' }).where(eq(schema.users.id, profile.userId));
      return true;
    });
  }
}
