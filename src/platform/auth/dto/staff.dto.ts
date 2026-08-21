import { IsString, IsEmail, IsOptional, IsUUID, MinLength } from 'class-validator';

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
  @IsString()
  scopeType?: string;

  @IsOptional()
  @IsUUID()
  scopeId?: string;
}

export class AssignStaffPositionDto {
  @IsUUID()
  staffProfileId!: string;

  @IsString()
  assignmentType!: string; // hod|dean|coordinator|lecturer|registrar...

  @IsOptional()
  @IsString()
  scopeType?: string;

  @IsOptional()
  @IsUUID()
  scopeId?: string;
}
