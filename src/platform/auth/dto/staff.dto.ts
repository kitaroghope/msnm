import { IsString, IsEmail, IsOptional, IsUUID, MinLength, IsIn } from 'class-validator';
import { SCOPE_TYPES, STAFF_ASSIGNMENT_TYPES } from '../../common/vocabularies';

export class CreateStaffDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsString()
  staffNumber!: string;

  @IsString()
  firstName!: string;

  @IsString()
  lastName!: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsUUID()
  departmentId?: string;
}

export class AssignRoleDto {
  @IsUUID()
  userId!: string;

  @IsUUID()
  roleId!: string;

  @IsOptional()
  @IsIn(SCOPE_TYPES)
  scopeType?: string;

  @IsOptional()
  @IsUUID()
  scopeId?: string;
}

export class AssignStaffPositionDto {
  @IsUUID()
  staffProfileId!: string;

  @IsIn(STAFF_ASSIGNMENT_TYPES)
  assignmentType!: string;

  @IsOptional()
  @IsIn(SCOPE_TYPES)
  scopeType?: string;

  @IsOptional()
  @IsUUID()
  scopeId?: string;
}
