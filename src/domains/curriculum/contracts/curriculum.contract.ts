/**
 * Public contract for the Curriculum domain. Teaching, Assessment, and
 * Policy domains depend on this, never on the curricula/curriculumVersions
 * tables directly.
 */
export const CURRICULUM_CONTRACT = Symbol('CURRICULUM_CONTRACT');

export interface CurriculumRequirementSummary {
  requirementId: string;
  categoryCode: string;
  courseUnitId: string;
  isMandatory: boolean;
}

export interface CourseUnitSummary {
  id: string;
  code: string;
  title: string;
  creditUnits: number;
  status: string;
}

export interface CurriculumContract {
  getCurrentCurriculumVersionId(studentId: string): Promise<string | null>;
  getRequiredCourseUnits(curriculumVersionId: string): Promise<CurriculumRequirementSummary[]>;
  getCourseUnitSummary(courseUnitId: string): Promise<CourseUnitSummary | null>;
}
