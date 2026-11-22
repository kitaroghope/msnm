/**
 * Every institutional business identifier is declared once here, not
 * formatted ad hoc at the call site. Adding a new document type means adding
 * a format entry — never inventing a new `Date.now() + random` scheme.
 */
export interface NumberFormat {
  /** Counter namespace. Year-scoped formats append `:<year>` to this. */
  sequence: string;
  /** Human-readable prefix, e.g. MSNM, INV, TRN. */
  prefix: string;
  /** Zero-padded width of the numeric body. */
  pad: number;
  /** Whether the counter resets each calendar year. */
  yearScoped: boolean;
}

export const NUMBER_FORMATS = {
  student: { sequence: 'student', prefix: 'MSNM', pad: 5, yearScoped: true },
  applicant: { sequence: 'applicant', prefix: 'APP', pad: 5, yearScoped: true },
  application: { sequence: 'application', prefix: 'REF', pad: 5, yearScoped: true },
  admissionOffer: { sequence: 'admission-offer', prefix: 'OFR', pad: 5, yearScoped: true },
  invoice: { sequence: 'invoice', prefix: 'INV', pad: 6, yearScoped: true },
  payment: { sequence: 'payment', prefix: 'PAY', pad: 6, yearScoped: true },
  transcript: { sequence: 'transcript', prefix: 'TRN', pad: 5, yearScoped: true },
} as const satisfies Record<string, NumberFormat>;

export type NumberFormatKey = keyof typeof NUMBER_FORMATS;
