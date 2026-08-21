import { IsUUID } from 'class-validator';

export class GenerateTranscriptDto {
  @IsUUID()
  studentId!: string;

  @IsUUID()
  programEnrollmentId!: string;
}
