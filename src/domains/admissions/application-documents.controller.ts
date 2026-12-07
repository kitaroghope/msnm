import {
    Body,
    Controller,
    Get,
    Param,
    Post,
    Req,
    Res,
    StreamableFile,
    UploadedFile,
    UseGuards,
    UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../../platform/auth/guards/permission.guard';
import { RequirePermission } from '../../platform/auth/decorators/require-permission.decorator';
import { DocumentsService } from '../../platform/documents/documents.service';
import type { UploadedFileLike } from '../../platform/documents/storage/document-storage';
import {
    RejectDocumentDto,
    UploadDocumentDto,
    VerifyDocumentDto,
    WaiveRequirementDto,
} from '../../platform/documents/dto/documents.dto';
import { ApplicationDocumentsService } from './application-documents.service';

/** Hard multer ceiling; the per-document-type limit is enforced in the service. */
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller()
export class ApplicationDocumentsController {
    constructor(
        private readonly applicationDocuments: ApplicationDocumentsService,
        private readonly documents: DocumentsService,
    ) {}

    @RequirePermission('admissions.applicant.review')
    @Get('applications/:id/document-checklist')
    checklist(@Param('id') id: string) {
        return this.applicationDocuments.checklist(id);
    }

    @RequirePermission('admissions.applicant.review')
    @Get('applications/:id/documents')
    list(@Param('id') id: string) {
        return this.documents.listForApplication(id);
    }

    @RequirePermission('admissions.document.manage')
    @Post('applications/:id/documents')
    @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_BYTES } }))
    upload(
        @Param('id') id: string,
        @Body() dto: UploadDocumentDto,
        @UploadedFile() file: UploadedFileLike | undefined,
        @Req() req: any,
    ) {
        return this.documents.uploadForApplication(id, file, dto, req.user.userId);
    }

    @RequirePermission('admissions.applicant.review')
    @Get('documents/:id/download')
    async download(@Param('id') id: string, @Res({ passthrough: true }) res: Response) {
        const file = await this.documents.download(id);
        res.setHeader('X-Document-Status', file.status);
        res.setHeader('Cache-Control', 'no-store');
        return new StreamableFile(file.data, {
            type: file.mimeType,
            disposition: `attachment; filename*=UTF-8''${encodeURIComponent(file.filename).replace(
                /['()*]/g,
                (character) => '%' + character.charCodeAt(0).toString(16),
            )}`,
        });
    }

    @RequirePermission('admissions.document.verify')
    @Post('documents/:id/verify')
    verify(@Param('id') id: string, @Body() dto: VerifyDocumentDto, @Req() req: any) {
        return this.documents.verify(id, dto, req.user.userId);
    }

    @RequirePermission('admissions.document.verify')
    @Post('documents/:id/reject')
    reject(@Param('id') id: string, @Body() dto: RejectDocumentDto, @Req() req: any) {
        return this.documents.reject(id, dto, req.user.userId);
    }

    @RequirePermission('admissions.document.verify')
    @Post('applications/:id/document-waivers')
    waive(@Param('id') id: string, @Body() dto: WaiveRequirementDto, @Req() req: any) {
        return this.documents.waive(id, dto, req.user.userId);
    }
}
