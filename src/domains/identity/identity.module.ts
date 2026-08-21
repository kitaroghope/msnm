import { Module } from '@nestjs/common';
import { StudentsService } from './students.service';
import { GenerateStudentNumberAction } from './actions/generate-student-number.action';
import { IDENTITY_CONTRACT } from './contracts/identity.contract';

@Module({
  providers: [
    StudentsService,
    GenerateStudentNumberAction,
    { provide: IDENTITY_CONTRACT, useExisting: StudentsService },
  ],
  // Only the contract token is exported — other domains inject IDENTITY_CONTRACT,
  // never StudentsService or the students table directly.
  exports: [IDENTITY_CONTRACT],
})
export class IdentityModule {}
