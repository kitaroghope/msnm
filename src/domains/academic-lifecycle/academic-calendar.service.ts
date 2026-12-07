import { Injectable, Inject, BadRequestException, NotFoundException } from '@nestjs/common';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { DRIZZLE } from '../../platform/database/database.module';
import * as schema from '../../platform/database/schema';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { CreateAcademicYearDto, CreateSemesterDto } from './dto/academic-lifecycle.dto';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
export class AcademicYearsService {
    constructor(@Inject(DRIZZLE) private readonly db: Db) {}

    list() {
        return this.db.select().from(schema.academicYears).where(isNull(schema.academicYears.deletedAt));
    }

    async create(dto: CreateAcademicYearDto) {
        if (dto.startDate >= dto.endDate) throw new BadRequestException('startDate must be before endDate');

        return this.db.transaction(
            async (tx) => {
                // Serialize year creation even when the calendar is empty.
                await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended('msnm:academic-years', 0))`);
                const overlapping = await tx
                    .select({ id: schema.academicYears.id })
                    .from(schema.academicYears)
                    .where(
                        and(
                            isNull(schema.academicYears.deletedAt),
                            sql`${schema.academicYears.startDate} <= ${dto.endDate} AND ${schema.academicYears.endDate} >= ${dto.startDate}`,
                        ),
                    )
                    .limit(1);
                if (overlapping.length > 0)
                    throw new BadRequestException('Academic year date range overlaps an existing academic year');

                const [row] = await tx.insert(schema.academicYears).values(dto).returning();
                return row;
            },
            { isolationLevel: 'read committed' },
        );
    }
}

@Injectable()
export class SemestersService {
    constructor(@Inject(DRIZZLE) private readonly db: Db) {}

    list() {
        return this.db.select().from(schema.semesters).where(isNull(schema.semesters.deletedAt));
    }

    async create(dto: CreateSemesterDto) {
        if (dto.startDate >= dto.endDate) throw new BadRequestException('startDate must be before endDate');
        if (
            dto.registrationStartDate &&
            dto.registrationEndDate &&
            dto.registrationStartDate >= dto.registrationEndDate
        ) {
            throw new BadRequestException('registrationStartDate must be before registrationEndDate');
        }

        return this.db.transaction(
            async (tx) => {
                // Lock the parent before checking overlaps so other years can proceed independently.
                const [year] = await tx
                    .select()
                    .from(schema.academicYears)
                    .where(and(eq(schema.academicYears.id, dto.academicYearId), isNull(schema.academicYears.deletedAt)))
                    .limit(1)
                    .for('update');
                if (!year) throw new NotFoundException('Academic year not found');
                if (dto.startDate < year.startDate || dto.endDate > year.endDate) {
                    throw new BadRequestException('Semester dates must fall within the parent academic year range');
                }

                // Strict non-overlap within the same academic year (Phase 2).
                const overlapping = await tx
                    .select({ id: schema.semesters.id })
                    .from(schema.semesters)
                    .where(
                        and(
                            eq(schema.semesters.academicYearId, dto.academicYearId),
                            isNull(schema.semesters.deletedAt),
                            sql`${schema.semesters.startDate} <= ${dto.endDate} AND ${schema.semesters.endDate} >= ${dto.startDate}`,
                        ),
                    )
                    .limit(1);
                if (overlapping.length > 0)
                    throw new BadRequestException(
                        'Semester date range overlaps another semester in the same academic year',
                    );

                const [row] = await tx.insert(schema.semesters).values(dto).returning();
                return row;
            },
            { isolationLevel: 'read committed' },
        );
    }
}
