import { IsString, IsOptional, IsUUID, IsNumber, IsDateString, IsIn, Min } from 'class-validator';
import { FEE_CATEGORIES, STUDY_LEVELS } from '../../../platform/common/vocabularies';

export class CreateFeeTypeDto {
  @IsString()
  code!: string;

  @IsString()
  name!: string;

  @IsOptional()
  @IsIn(FEE_CATEGORIES)
  feeCategory?: string;
}

export class CreateFeeStructureDto {
  @IsUUID()
  feeTypeId!: string;

  @IsOptional()
  @IsUUID()
  programId?: string;

  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @IsOptional()
  @IsUUID()
  semesterId?: string;

  @IsOptional()
  @IsIn(STUDY_LEVELS)
  studyLevel?: string;

  @IsOptional()
  @IsString()
  currencyCode?: string;

  @IsNumber()
  @Min(0)
  amount!: number;

  @IsDateString()
  effectiveStartDate!: string;

  @IsOptional()
  @IsDateString()
  effectiveEndDate?: string;
}

export class GenerateSemesterInvoiceDto {
  @IsUUID()
  studentId!: string;

  @IsUUID()
  semesterRegistrationId!: string;

  @IsUUID(undefined, { each: true })
  feeTypeIds!: string[];
}

export class PostPaymentDto {
  @IsUUID()
  studentId!: string;

  @IsNumber()
  @Min(0.01)
  amount!: number;

  @IsOptional()
  @IsIn(['cash', 'bank', 'mobile_money', 'card', 'transfer', 'gateway'])
  paymentMethod?: string;

  @IsOptional()
  @IsString()
  externalReference?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class AllocatePaymentDto {
  @IsUUID()
  paymentId!: string;

  @IsUUID()
  invoiceItemId!: string;

  @IsNumber()
  @Min(0.01)
  amount!: number;
}
