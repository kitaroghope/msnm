import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { FeeTypesService, FeeStructuresService } from './fee-catalog.service';
import { GenerateSemesterInvoiceAction } from './actions/generate-semester-invoice.action';
import { PaymentsService } from './payments.service';
import { CreateFeeTypeDto, CreateFeeStructureDto, GenerateSemesterInvoiceDto, PostPaymentDto, AllocatePaymentDto } from './dto/finance.dto';
import { JwtAuthGuard } from '../../platform/auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../../platform/auth/guards/permission.guard';
import { RequirePermission } from '../../platform/auth/decorators/require-permission.decorator';

@UseGuards(JwtAuthGuard, PermissionGuard)
@Controller()
export class FinanceController {
  constructor(
    private readonly feeTypes: FeeTypesService,
    private readonly feeStructures: FeeStructuresService,
    private readonly generateInvoice: GenerateSemesterInvoiceAction,
    private readonly payments: PaymentsService,
  ) {}

  // ── Fee catalog ───────────────────────────────────────────────────────
  @RequirePermission('finance.manage')
  @Get('fee-types')
  listFeeTypes() {
    return this.feeTypes.list();
  }

  @RequirePermission('finance.manage')
  @Post('fee-types')
  createFeeType(@Body() dto: CreateFeeTypeDto, @Req() req: any) {
    return this.feeTypes.create(dto, req.user.userId);
  }

  @RequirePermission('finance.manage')
  @Get('fee-structures')
  listFeeStructures() {
    return this.feeStructures.list();
  }

  @RequirePermission('finance.manage')
  @Post('fee-structures')
  createFeeStructure(@Body() dto: CreateFeeStructureDto, @Req() req: any) {
    return this.feeStructures.create(dto, req.user.userId);
  }

  // ── Invoicing ─────────────────────────────────────────────────────────
  @RequirePermission('finance.invoice.generate')
  @Get('students/:studentId/invoices')
  listInvoicesForStudent(@Param('studentId') studentId: string) {
    return this.payments.listInvoicesForStudent(studentId);
  }

  @RequirePermission('finance.invoice.generate')
  @Post('invoices/generate-semester-invoice')
  generateSemesterInvoice(@Body() dto: GenerateSemesterInvoiceDto, @Req() req: any) {
    return this.generateInvoice.execute(dto, req.user.userId);
  }

  // ── Payments and allocation ──────────────────────────────────────────
  @RequirePermission('finance.payment.post')
  @Get('students/:studentId/balance')
  getBalance(@Param('studentId') studentId: string) {
    return this.payments.getStudentBalance(studentId);
  }

  @RequirePermission('finance.payment.post')
  @Post('payments')
  postPayment(@Body() dto: PostPaymentDto, @Req() req: any) {
    return this.payments.postPayment(dto, req.user.userId);
  }

  @RequirePermission('finance.payment.allocate')
  @Post('payment-allocations')
  allocate(@Body() dto: AllocatePaymentDto, @Req() req: any) {
    return this.payments.allocate(dto, req.user.userId);
  }
}
