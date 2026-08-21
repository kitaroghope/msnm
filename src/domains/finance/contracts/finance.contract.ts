/**
 * Public contract for the Finance domain. Policy (exam eligibility, finance
 * clearance) and Reporting depend on this, never on invoices/payments
 * tables directly. Finance exposes billing status; it never lets other
 * domains mutate its records.
 */
export const FINANCE_CONTRACT = Symbol('FINANCE_CONTRACT');

export interface StudentBalanceSummary {
  studentId: string;
  totalOutstanding: number;
  hasOverdueInvoice: boolean;
}

export interface FinanceContract {
  getStudentBalance(studentId: string): Promise<StudentBalanceSummary>;
}
