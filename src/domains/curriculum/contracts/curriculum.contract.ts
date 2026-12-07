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

export interface StudyPeriod {
  studyYear: number;
  studySemester: number;
}

export interface CourseUnitSummary {
  id: string;
  code: string;
  title: string;
  creditUnits: number;
  parentCourseUnitId?: string | null;
  status: string;
}

/**
 * Phase 1's `Prerequisite` object, as Teaching needs it at registration time:
 * which unit must already be completed, and how strictly.
 */
export interface PrerequisiteRule {
  courseUnitId: string;
  prerequisiteCourseUnitId: string;
  prerequisiteCode: string;
  prerequisiteTitle: string;
  /** prerequisite — must be completed first; co_requisite — must be taken alongside. */
  prerequisiteType: string;
  minimumGrade: string | null;
  isMandatory: boolean;
}

export interface CurriculumContract {
  getCurrentCurriculumVersionId(studentId: string): Promise<string | null>;
  getRequiredCourseUnits(curriculumVersionId: string, period?: StudyPeriod): Promise<CurriculumRequirementSummary[]>;
  getCourseUnitSummary(courseUnitId: string): Promise<CourseUnitSummary | null>;
  listSharedCourseUnitIds(parentCourseUnitId: string): Promise<string[]>;
  /**
   * The prerequisite rules that apply to a unit. Teaching enforces them when a
   * student registers, so a student cannot attempt a unit whose prerequisites
   * they have not passed.
   */
  getPrerequisitesFor(courseUnitId: string): Promise<PrerequisiteRule[]>;
}
