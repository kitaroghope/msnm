import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AssignStaffPositionDto } from '../auth/dto/staff.dto';
import { CreateProgramDto } from '../../domains/academic-lifecycle/dto/academic-lifecycle.dto';
import { CreateFeeTypeDto } from '../../domains/finance/dto/finance.dto';
import {
  AWARD_TYPES,
  ENTRY_MODES,
  FEE_CATEGORIES,
  SCOPE_TYPES,
  STAFF_ASSIGNMENT_TYPES,
  STUDY_LEVELS,
} from './vocabularies';

/**
 * Phase 1's vocabulary discipline: "a controlled set of allowable values".
 *
 * Status- and type-like fields were validated ad hoc — some with `@IsIn`, some
 * with nothing — so `"HOD"`, `"hod "`, and `"Head of Department"` all persisted
 * as if they were the same position. These tests pin the closed vocabularies at
 * the DTO boundary, where a bad value must die rather than reach the database.
 */
describe('Controlled vocabularies', () => {
  const errorsFor = async (dtoClass: any, payload: Record<string, unknown>) => {
    const instance = plainToInstance(dtoClass, payload);
    const errors = await validate(instance as object, { whitelist: true });
    return errors.map((e) => e.property);
  };

  const baseProgram = {
    departmentId: '11111111-1111-4111-8111-111111111111',
    code: 'DIP-NUR',
    name: 'Diploma in Nursing',
  };

  it('rejects a staff position that is not in the vocabulary', async () => {
    const errors = await errorsFor(AssignStaffPositionDto, {
      staffProfileId: '11111111-1111-4111-8111-111111111111',
      assignmentType: 'HOD',
    });
    expect(errors).toContain('assignmentType');
  });

  it('rejects a staff position with stray whitespace or prose', async () => {
    expect(
      await errorsFor(AssignStaffPositionDto, {
        staffProfileId: '11111111-1111-4111-8111-111111111111',
        assignmentType: 'hod ',
      }),
    ).toContain('assignmentType');

    expect(
      await errorsFor(AssignStaffPositionDto, {
        staffProfileId: '11111111-1111-4111-8111-111111111111',
        assignmentType: 'Head of Department',
      }),
    ).toContain('assignmentType');
  });

  it('accepts a documented staff position', async () => {
    const errors = await errorsFor(AssignStaffPositionDto, {
      staffProfileId: '11111111-1111-4111-8111-111111111111',
      assignmentType: 'hod',
      scopeType: 'department',
    });
    expect(errors).toEqual([]);
  });

  it('rejects an unknown scope type', async () => {
    const errors = await errorsFor(AssignStaffPositionDto, {
      staffProfileId: '11111111-1111-4111-8111-111111111111',
      assignmentType: 'lecturer',
      scopeType: 'region',
    });
    expect(errors).toContain('scopeType');
  });

  it('rejects an award type that is not in the vocabulary', async () => {
    const errors = await errorsFor(CreateProgramDto, { ...baseProgram, awardType: 'Degree' });
    expect(errors).toContain('awardType');
  });

  it('accepts a documented award type and study level', async () => {
    const errors = await errorsFor(CreateProgramDto, {
      ...baseProgram,
      awardType: 'diploma',
      studyLevel: 'diploma',
      entryMode: 'direct_entry',
    });
    expect(errors).toEqual([]);
  });

  it('rejects a fee category that is not in the vocabulary', async () => {
    const errors = await errorsFor(CreateFeeTypeDto, {
      code: 'TUITION',
      name: 'Tuition',
      feeCategory: 'Tuition Fees',
    });
    expect(errors).toContain('feeCategory');
  });

  it('keeps every vocabulary free of duplicates and blank entries', () => {
    for (const vocabulary of [
      STAFF_ASSIGNMENT_TYPES,
      SCOPE_TYPES,
      AWARD_TYPES,
      STUDY_LEVELS,
      ENTRY_MODES,
      FEE_CATEGORIES,
    ]) {
      expect(new Set(vocabulary).size).toBe(vocabulary.length);
      for (const value of vocabulary) {
        expect(value).toBe(value.trim().toLowerCase());
      }
    }
  });
});
