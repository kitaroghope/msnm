/**
 * Public contract for the Finance domain. Policy (exam eligibility, finance
 * clearance) and Reporting depend on this, never on invoices/payments
 * tables directly. Finance exposes billing status; it never lets other
 * domains mutate its records.
 *
 * Phase 1's baseline asks for "billing status / settlement position".
 * `getStudentBalance` alone could not answer either: it collapsed invoices
 * into one number and said nothing about payments received.
 */
export const FINANCE_CONTRACT = Symbol('FINANCE_CONTRACT');

export interface StudentBalanceSummary {
  studentId: string;
  totalOutstanding: number;
  hasOverdueInvoice: boolean;
}

export interface InvoiceStatusSummary {
  id: string;
  invoiceNumber: string;
  semesterId: string | null;
  invoiceStatus: string;
  currencyCode: string;
  totalAmount: number;
  outstandingAmount: number;
  invoiceDate: Date;
  dueDate: string | null;
}

export interface PaymentSummary {
  id: string;
  paymentReference: string;
  amount: number;
  currencyCode: string;
  paymentMethod: string;
  paymentStatus: string;
  paymentDate: Date;
}

export interface StudentStatementSummary {
  studentId: string;
  currencyCode: string;
  totalBilled: number;
  totalPaid: number;
  totalOutstanding: number;
  overdueInvoiceCount: number;
  invoices: InvoiceStatusSummary[];
  payments: PaymentSummary[];
}

export interface FinanceContract {
  getStudentBalance(studentId: string): Promise<StudentBalanceSummary>;
  /** Billing status: every invoice for the student, with its own state. */
  listInvoiceStatuses(studentId: string): Promise<InvoiceStatusSummary[]>;
  /** Settlement position: billed vs paid vs outstanding, with the documents behind it. */
  getStudentStatement(studentId: string): Promise<StudentStatementSummary>;
}
