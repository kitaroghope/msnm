import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../auth/guards/permission.guard';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { DocumentCatalogueService } from './document-catalogue.service';
import {
  CreateDocumentRequirementDto,
  CreateDocumentTypeDto,
  CreateEquivalenceGroupDto,
  UpdateDocumentRequirementDto,
  UpdateDocumentTypeDto,
  UpdateEquivalenceGroupDto,
} from './dto/documents.dto';

/**
 * Catalogue administration. Everything here is data: admissions staff add
 * "WAEC WASSCE" or "French Baccalauréat" by POSTing a document type, not by
 * shipping code. Equivalence groups are what make those interchangeable.
 */
@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller()
export class DocumentCatalogueController {
  constructor(private readonly catalogue: DocumentCatalogueService) {}

  // ── Equivalence groups ─────────────────────────────────────────────────

  @RequirePermission('platform.document_type.manage')
  @Get('document-equivalence-groups')
  listGroups(@Query('includeRetired') includeRetired?: string) {
    return this.catalogue.listGroups(includeRetired === 'true');
  }

  @RequirePermission('platform.document_type.manage')
  @Post('document-equivalence-groups')
  createGroup(@Body() dto: CreateEquivalenceGroupDto, @Req() req: any) {
    return this.catalogue.createGroup(dto, req.user.userId);
  }

  @RequirePermission('platform.document_type.manage')
  @Patch('document-equivalence-groups/:id')
  updateGroup(@Param('id') id: string, @Body() dto: UpdateEquivalenceGroupDto, @Req() req: any) {
    return this.catalogue.updateGroup(id, dto, req.user.userId);
  }

  // ── Document types ─────────────────────────────────────────────────────

  @RequirePermission('platform.document_type.manage')
  @Get('document-types')
  listTypes(
    @Query('category') category?: string,
    @Query('includeRetired') includeRetired?: string,
  ) {
    return this.catalogue.listTypes({ category, includeRetired: includeRetired === 'true' });
  }

  @RequirePermission('platform.document_type.manage')
  @Get('document-types/:id')
  getType(@Param('id') id: string) {
    return this.catalogue.getType(id);
  }

  @RequirePermission('platform.document_type.manage')
  @Post('document-types')
  createType(@Body() dto: CreateDocumentTypeDto, @Req() req: any) {
    return this.catalogue.createType(dto, req.user.userId);
  }

  @RequirePermission('platform.document_type.manage')
  @Patch('document-types/:id')
  updateType(@Param('id') id: string, @Body() dto: UpdateDocumentTypeDto, @Req() req: any) {
    return this.catalogue.updateType(id, dto, req.user.userId);
  }

  // ── Requirement rules ──────────────────────────────────────────────────

  @RequirePermission('platform.document_requirement.manage')
  @Get('document-requirements')
  listRequirements(
    @Query('programId') programId?: string,
    @Query('admissionCycleId') admissionCycleId?: string,
  ) {
    return this.catalogue.listRequirements({ programId, admissionCycleId });
  }

  @RequirePermission('platform.document_requirement.manage')
  @Post('document-requirements')
  createRequirement(@Body() dto: CreateDocumentRequirementDto, @Req() req: any) {
    return this.catalogue.createRequirement(dto, req.user.userId);
  }

  @RequirePermission('platform.document_requirement.manage')
  @Patch('document-requirements/:id')
  updateRequirement(
    @Param('id') id: string,
    @Body() dto: UpdateDocumentRequirementDto,
    @Req() req: any,
  ) {
    return this.catalogue.updateRequirement(id, dto, req.user.userId);
  }
}
