import { BadRequestException, NotFoundException } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from '../../platform/database/schema';

export async function lockCurriculumVersion(db: NodePgDatabase<typeof schema>, id: string) {
  const [version] = await db.select().from(schema.curriculumVersions)
    .where(and(eq(schema.curriculumVersions.id, id), isNull(schema.curriculumVersions.deletedAt)))
    .limit(1).for('update');
  if (!version) throw new NotFoundException('Curriculum version not found');
  return version;
}

export async function lockDraftCurriculumVersion(db: NodePgDatabase<typeof schema>, id: string) {
  const version = await lockCurriculumVersion(db, id);
  if (version.status !== 'draft') {
    throw new BadRequestException('Only draft curriculum versions can be changed. Create a new version for changes.');
  }
}
