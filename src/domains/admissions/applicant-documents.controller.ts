import {
  BadRequestException, Body, Controller, Get, Header, Post, Req, UnsupportedMediaTypeException,
  UploadedFile, UseGuards, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { IsUUID } from 'class-validator';
import { DocumentCatalogueService } from '../../platform/documents/document-catalogue.service';
import { DocumentsService } from '../../platform/documents/documents.service';
import type { UploadedFileLike } from '../../platform/documents/storage/document-storage';
import { ApplicationDocumentsService } from './application-documents.service';
import { ApplicantDocumentAccess, ApplicantDocumentRequest } from './applicant-document-access';

const MAX_MB = 25;
const signatures: Record<string, string> = {
  'application/pdf': '255044462d',
  'image/jpeg': 'ffd8ff',
  'image/png': '89504e470d0a1a0a',
};

class ApplicantUploadDto {
  @IsUUID()
  documentTypeId!: string;

  @IsUUID()
  requirementId!: string;
}

@Controller('apply/documents')
@UseGuards(ApplicantDocumentAccess)
export class ApplicantDocumentsController {
  constructor(
    private readonly applications: ApplicationDocumentsService,
    private readonly catalogue: DocumentCatalogueService,
    private readonly documents: DocumentsService,
  ) {}

  private async options(applicationId: string) {
    const context = await this.applications.buildContext(applicationId);
    const [requirements, types, checklist] = await Promise.all([
      this.catalogue.resolveRequirements(context),
      this.catalogue.listTypes(),
      this.applications.checklist(applicationId),
    ]);

    return requirements.map((requirement) => ({
      id: requirement.id,
      name: requirement.name,
      instructions: requirement.instructions,
      required: requirement.isMandatory,
      minimumCount: requirement.minimumCount,
      status: checklist.items.find((item) => item.requirementId === requirement.id)?.status,
      types: types
        .filter((type) => requirement.requirementType === 'equivalence_group'
          ? type.equivalenceGroupId === requirement.equivalenceGroupId
          : type.id === requirement.documentTypeId)
        .map((type) => ({
          id: type.id,
          name: type.name,
          mimeTypes: Object.keys(signatures).filter((mime) => {
            const allowed = type.allowedMimeTypes.split(',').map((value) => value.trim()).filter(Boolean);
            return !allowed.length || allowed.includes(mime);
          }),
          maxSizeMb: Math.min(MAX_MB, type.maxSizeMb),
        }))
        .filter((type) => type.mimeTypes.length > 0),
    }));
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  checklist(@Req() request: ApplicantDocumentRequest) {
    return this.options(request.documentApplicationId);
  }

  @Post()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_MB * 1024 * 1024, files: 1, fields: 2 } }))
  async upload(
    @Req() request: ApplicantDocumentRequest,
    @Body() dto: ApplicantUploadDto,
    @UploadedFile() file?: UploadedFileLike,
  ) {
    const requirements = await this.options(request.documentApplicationId);
    const type = requirements.find((item) => item.id === dto.requirementId)?.types
      .find((item) => item.id === dto.documentTypeId);
    if (!type) throw new BadRequestException('Choose a document type listed for this requirement');
    if (!file) throw new BadRequestException('Choose a file to upload');
    if (!type.mimeTypes.includes(file.mimetype)
      || !file.buffer.subarray(0, 8).toString('hex').startsWith(signatures[file.mimetype])) {
      throw new UnsupportedMediaTypeException('Choose a file in one of the formats listed for this document');
    }
    await this.documents.uploadForApplication(request.documentApplicationId, file, dto, null);
    return { status: 'pending' };
  }
}
