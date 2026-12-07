# Phase 6: Finance and Billing

## Purpose
This phase defines the financial ledger for the institution's student-facing charging and payment processes. It determines what students are charged, why they are charged, when they are billed, how they pay, and how those payments are allocated against institutional obligations.

This phase must be designed with stronger transactional discipline than many academic modules because money movement, debt position, reversals, and reconciliation all require high integrity.

The objective is not only to issue invoices. The objective is to create a defensible financial model that can support semester billing, retake fees, penalties, partial payments, outstanding balances, and downstream academic control decisions such as registration clearance or exam eligibility.

## Relationship To Earlier Phases
This phase depends directly on:

- Phase 0 for user, staff, numbering, and document foundations
- Phase 1 for domain ownership and source-of-truth rules
- Phase 2 for student, semester, and program enrollment context
- Phase 2b for audit, workflow, concurrency, notifications, integrations, and background processing
- Phase 3 for curriculum-related fee implications where relevant
- Phase 4 for operational events such as registration, retake, and offering participation
- Phase 5 for result-driven or attempt-driven charges where policy requires them

This phase must interact with academic workflows, but it must not be collapsed into academic records.

## Phase Scope
This phase covers the following finance objects:

- `FeeType`
- `FeeStructure`
- `ChargeRule`
- `Invoice`
- `InvoiceItem`
- `Payment`
- `PaymentAllocation`

## Phase Objectives
At the end of this phase, the system should be able to answer:

- what kinds of fees the institution charges
- which fee structure applied to a student or cohort at a specific time
- what triggered a charge
- what has been invoiced
- what has been paid
- how payments were allocated
- what remains outstanding
- how reversals, penalties, and carry-forwards are handled

## Why This Phase Is High Risk
Finance errors create immediate operational distrust.

Poor modeling here causes:

- double billing
- missing or incorrect charges
- payment misallocation
- inability to reconcile gateway receipts with student balances
- weak auditability of reversals
- incorrect academic restrictions driven by bad finance data

This phase must therefore be transaction-safe, auditable, and disciplined in how state changes occur.

## Architectural Constraints
This phase must preserve the project-wide rules already established.

### 1. UUID-only primary keys
All persistent tables in this phase must use UUID primary keys.

### 2. Database target: PostgreSQL
The platform targets PostgreSQL exclusively (decision recorded in `phase-1 domain boundaries.md` §3).

This means:

- invoice generation and payment allocation rules stay in application services, never in stored procedures
- reference numbers (invoice, payment) come from the shared numbering service, which uses an atomic PostgreSQL counter update
- statuses and vocabularies remain constrained strings, not native enums
- monetary columns use exact `numeric` types; no floats anywhere in the finance model

### 3. Financial truth must remain separate from academic truth
Finance outcomes may influence academic eligibility, but finance records must remain independently governed.

Architectural rule:

- academics may consume finance status
- finance should not rewrite academic records
- academic blocks should be implemented through policy decisions, not by mutating invoice or payment data

### 4. Posted financial records require strict control
Payments and posted charges must not be casually edited after posting.

Architectural rule:
Correction should happen through reversal, adjustment, or superseding transactions rather than hidden overwrites.

### 5. This phase models student billing and receivables, not a full accounting general ledger
This phase should be understood as the institutional student-finance and receivables layer.

It does not automatically imply full accounting capabilities such as:

- chart of accounts
- journal entries
- trial balance
- general ledger posting
- formal revenue recognition engine

If the institution later needs those capabilities, they should either be integrated explicitly or handled in a dedicated accounting subsystem.

## Core Finance Modeling Principles

### 1. Separate fee definition from charge generation
`FeeType` and `FeeStructure` define the billing framework.

`ChargeRule` defines when and why a charge should be created.

`Invoice` and `InvoiceItem` represent actual financial obligations raised against a student.

### 2. Separate payment capture from payment allocation
`Payment` records that money was received.

`PaymentAllocation` records how that money was applied to invoices or invoice items.

Why this matters:

- one payment may settle multiple invoices
- one invoice may be settled by multiple payments
- partial payment is common
- unapplied balances may exist temporarily

### 3. Version fee structures over time
Fee schedules change.

Architectural rule:
Do not overwrite fee structures in place when historical students or invoices depend on them.

### 4. Invoice generation should be rule-driven and reproducible
Charges should not be created as unexplained manual records whenever avoidable.

Even where manual billing exists, the institution should know:

- what type of fee was charged
- why it was charged
- which rule or process generated it

### 5. Payments should become immutable after posting
Once payment is posted and reconciled, it should not be altered casually.

If mistakes occur, use:

- reversal
- adjustment
- correction workflow

### 6. Settlement policy must be explicit
The institution must decide whether financial settlement is governed primarily at:

- invoice level
- invoice item level
- both, under controlled rules

This decision has consequences for:

- allocation precision
- sponsor coverage behavior
- overpayment handling
- line-level aging
- statement generation

## Core Entity Definitions

## 1. FeeType

### Purpose
Represents a category of institutional charge.

### Examples
- tuition
- registration fee
- retake fee
- penalty
- transcript fee
- laboratory fee
- trip fee

### Primary Responsibility
- fee classification
- billing vocabulary for finance operations

### Suggested Core Fields
- `id` UUID primary key
- `code`
- `name`
- `description`
- `fee_category`
- `status`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Required Business Rules
- fee type codes should be unique
- fee types should be governed centrally and not redefined informally

### Notes
`FeeType` classifies what the institution charges. It does not by itself say how much or when.

## 2. FeeStructure

### Purpose
Represents a defined fee schedule or charging structure that applies under a particular context.

### Primary Responsibility
- amount definition
- time-bound or versioned fee setup
- financial policy for a cohort, program, semester, or context

### Suggested Core Fields
- `id` UUID primary key
- `fee_type_id`
- `program_id` where relevant
- `academic_year_id` where relevant
- `semester_id` where relevant
- `study_level` where relevant
- `currency_code`
- `amount`
- `effective_start_date`
- `effective_end_date`
- `status`
- `description`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Required Business Rules
- fee structure must reference a valid fee type
- effective periods must be coherent
- overlapping structures must be governed by clear institutional rules
- historical structures must remain referenceable after later changes

### Notes
The institution must decide whether fees are primarily structured by program, semester, cohort, study level, or other billing context.

## 3. ChargeRule

### Purpose
Represents the rule that determines when a charge should be generated.

### Primary Responsibility
- charge trigger definition
- billing logic metadata
- linking institutional events to financial obligations

### Suggested Core Fields
- `id` UUID primary key
- `fee_type_id`
- `fee_structure_id`
- `rule_code`
- `rule_name`
- `trigger_type`
- `calculation_type`
- `status`
- `effective_start_date`
- `effective_end_date`
- `description`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Recommended `trigger_type` Examples
- semester_registration
- course_registration
- retake_registration
- manual_charge
- penalty_event
- transcript_request

### Recommended `calculation_type` Examples
- fixed_amount
- per_credit
- per_course
- percentage

### Required Business Rules
- charge rule should reference a valid fee type and optionally a specific fee structure
- trigger meaning must be explicit and governed
- charge rules should be version-aware when billing policy changes

### Notes
This object helps keep billing explainable and reproducible instead of relying entirely on ad hoc manual invoicing.

## 4. Invoice

### Purpose
Represents a financial document recording amounts owed by a student.

### Primary Responsibility
- student debt statement
- billing lifecycle record
- anchor for financial settlement

### Suggested Core Fields
- `id` UUID primary key
- `student_id`
- `program_enrollment_id`
- `semester_id`
- `invoice_number`
- `invoice_date`
- `due_date`
- `currency_code`
- `invoice_status`
- `total_amount`
- `outstanding_amount`
- `billing_reason`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Recommended `invoice_status` Examples
- draft
- issued
- partially_paid
- paid
- overdue
- cancelled
- reversed

### Required Business Rules
- invoice must reference a valid student context
- invoice number must be unique according to institutional policy
- totals should be reconcilable from invoice items
- issued invoices should not be silently rewritten after financial activity exists

### Notes
An invoice is the parent billing document. Detailed obligations belong in `InvoiceItem`.

## 5. InvoiceItem

### Purpose
Represents a line item within an invoice.

### Primary Responsibility
- itemized financial obligation
- detail of what the student is being charged for

### Suggested Core Fields
- `id` UUID primary key
- `invoice_id`
- `fee_type_id`
- `fee_structure_id`
- `charge_rule_id`
- `description`
- `quantity`
- `unit_amount`
- `line_amount`
- `reference_type`
- `reference_id`
- `line_status`
- `created_at`
- `updated_at`

### Required Business Rules
- invoice item must reference a valid invoice
- line amount should be mathematically explainable from quantity and unit amount where applicable
- item references should allow traceability to the trigger context when relevant

### Notes
`reference_type` and `reference_id` may later point to things like semester registration, retake event, transcript request, or penalty event.

## 6. Payment

### Purpose
Represents receipt of money or equivalent settlement from a student or payer.

### Primary Responsibility
- payment capture
- receipt-level financial truth
- settlement source record

### Suggested Core Fields
- `id` UUID primary key
- `student_id`
- `payment_reference`
- `external_reference`
- `payment_date`
- `amount`
- `currency_code`
- `payment_method`
- `payment_status`
- `received_by`
- `posted_by`
- `posted_at`
- `source_channel`
- `notes`
- `created_at`
- `updated_at`

### Recommended `payment_method` Examples
- cash
- bank
- mobile_money
- card
- transfer
- gateway

### Recommended `payment_status` Examples
- pending
- posted
- failed
- reversed
- refunded

### Required Business Rules
- payment reference should be unique where institutionally required
- posted payment should remain immutable except through controlled reversal or refund process
- payment should not be assumed fully allocated immediately

### Notes
One payment is a financial event. Allocation to invoices is a separate process.

## 7. PaymentAllocation (Resolved)

### Purpose
Represents application of a payment to one or more invoice items.

### Primary Responsibility
- settlement linkage at invoice-item level
- partial and multi-target allocation
- balance reduction tracking

### Allocation Granularity Policy (Resolved)
**Invoice-item level allocation** — payments allocate to individual invoice line items, not whole invoices. This supports:
- Granular sponsor/scholarship coverage (e.g., sponsor covers only tuition, not library fees)
- Partial payments against specific charges
- Precise exemption and waiver handling
- Detailed student account statements

### Suggested Core Fields
- `id` UUID primary key
- `payment_id`
- `invoice_id`
- `invoice_item_id` where line-level allocation is used
- `allocated_amount`
- `allocation_date`
- `allocation_status`
- `notes`
- `created_at`
- `updated_at`
- `created_by`
- `updated_by`

### Required Business Rules
- allocation must reference a valid payment and invoice item context
- total allocations must not exceed posted payment amount
- allocation behavior must support partial settlement
- reversal of financial activity must preserve allocation history
- each allocation must reference a valid invoice item (not just invoice)

## Billing and Charge Generation Guidance

## 1. Charge Triggers
The institution should define what events can create charges.

Common examples:

- semester registration
- course registration
- retake registration
- late registration
- transcript request
- graduation processing
- disciplinary or administrative penalties

Charge generation should not depend on undocumented staff practice.

## 2. Automatic Versus Manual Billing
Some charges should be auto-generated from rules.

Others may remain manual with controlled authorization.

Recommended approach:

- use `ChargeRule` for repeatable predictable billing
- allow manual charges only through controlled workflows

## 3. Retake and Repeat Fees
If the institution charges for retakes or repeats, decide whether billing is based on:

- per course
- per credit unit
- per attempt type
- semester bundle

This must be explicit because finance, registration, and assessment all depend on consistent semantics.

## 4. Standard Semester Fees and Flat Offers

The standard semester calculation is **functional fees + (registered credit
units × fee per credit unit) + the computer fee when applicable**. Finance
staff configure functional fees as fixed amounts, tuition as a per-credit
rate, and a computer fee with the applicable course-unit IDs. Count approved,
active course registrations for the student's approved semester registration.
Use the course catalogue's credit units as billable credit hours. Charge a
selected computer fee once when at least one registered unit qualifies.

Finance may configure a **flat offer** as an alternative price for the whole
semester. Staff select the configured offer when invoicing. Use its amount
as the sole invoice line. Scope offers and standard prices by their effective
dates and, where specified, programme, academic year, semester or study level.
An active invoice must be cancelled or reversed before switching to a flat
offer. An active flat offer prevents adding standard charges for the same
semester registration. Keep invoices and their original amounts in history.

Record the applied fee structure, quantity, unit amount and line total on the
invoice. Audit the pricing mode and the course load used for standard charges.

## Invoice Guidance

## 1. Invoice Lifecycle
Typical invoice lifecycle may include:

1. draft
2. issued
3. partially paid
4. paid
5. overdue
6. cancelled or reversed where appropriate

## 2. Invoice Scope
The institution should decide whether invoices are typically:

- semester-wide
- event-based
- request-based
- mixed

All of these are acceptable as long as policy is explicit.

## 3. Outstanding Balance
Outstanding balance should be derivable from:

- invoice total
- allocation history
- approved reversals or adjustments

Do not maintain financial truth only through manually typed status changes.

## Payment and Allocation Guidance

## 1. Partial Payments
The system must support partial payment behavior because it is common in real institutions.

## 2. Multi-Invoice Allocation
One payment may settle:

- one invoice fully
- one invoice partially
- several invoices in one transaction

## 3. Automatic Versus Manual Allocation
The institution should decide whether allocation is:

- fully automatic
- operator-assisted
- manual with rule support

## 4. Unallocated Funds
The system should define what happens when payment exists before final allocation.

Possible behaviors:

- hold as unapplied balance
- auto-allocate by oldest debt
- require operator action

## 5. Overpayment Policy
The institution should explicitly define what happens when paid funds exceed current debt.

Possible policies:

- retain as unapplied credit
- carry forward automatically to future obligations
- hold pending finance-office review
- refund only upon approved request

This should not be left to ad hoc operator behavior.

## 6. Reversal and Refund
If payment was entered wrongly or later reversed, the system should preserve history and not silently erase the original record.

Use structured processes such as:

- payment reversal
- refund transaction
- allocation rollback

## Charge Traceability and Re-Billing Guidance

## 1. Charge Source Traceability
Where a charge is generated from an academic or administrative event, the system should preserve the source context clearly.

Examples:

- semester registration charge
- retake fee triggered by attempt type
- transcript request fee
- late registration penalty

Recommended approach:

- use `reference_type` and `reference_id` consistently
- preserve the generating rule where applicable
- do not lose source traceability when charges are corrected or reissued

## 2. Re-Billing and Recalculation Policy
The institution should define how billing reacts when the source academic or administrative context changes.

Examples:

- student drops courses after invoicing
- retake billing needs correction
- sponsorship is applied after invoice issuance
- billing policy changes for a not-yet-settled charge

Recommended approaches:

- credit/debit adjustment
- invoice cancellation and reissue under controlled conditions
- superseding invoice policy

Unsafe approach to avoid:

- editing historical invoice values directly with no trace

## 3. Batch Billing and Import Operations
Many institutions generate or process finance records in bulk.

Examples:

- cohort semester billing
- retake-fee generation after result release
- payment import from bank or gateway
- reconciliation import batches

This may later require explicit operational structures such as:

- `InvoiceGenerationBatch`
- `PaymentImportBatch`
- `ReconciliationBatch`

Even if those objects are deferred, the finance architecture should assume batch-safe and idempotent operations.

## Finance Interaction With Academic Workflows

## 1. Clearance and Restrictions
Academic workflows may need to know:

- whether a student has outstanding debt
- whether minimum payment threshold was met
- whether exam access or registration should be blocked

Important rule:
Academic modules should consume finance outcomes through policy logic, not by directly editing finance records.

## 2. Timing of Financial Control
The institution must decide when finance control applies.

Examples:

- before semester registration
- before course registration approval
- before exam access
- before transcript release

## 3. Financial Events As Sources
Finance should also support later policy and reporting needs such as:

- debt aging
- payment compliance
- sponsor reconciliation
- revenue analysis

## 4. Coverage and Allocation Priority
If sponsorship, scholarship, bursary, or concession logic is introduced later, the institution will need explicit precedence rules.

Examples:

- sponsor covers tuition before student funds are applied
- bursary excludes penalties
- concession reduces tuition before allocation begins
- student self-payment should not consume sponsor-only items first

This should be documented before advanced finance extensions are implemented.

## Advanced Extensions and Known Gaps
The current Phase 6 model is strong enough for a serious first implementation, but some institutions may later require additional finance controls.

## 0. Student Ledger and Account Statement View
Even if not implemented as a dedicated physical table at first, many institutions eventually require a unified financial account view.

Examples:

- debits
- credits
- adjustments
- reversals
- running balance

Possible future approaches:

- `StudentLedgerEntry`
- derived `StudentAccountStatement`
- financial ledger view built from source transactions

Reason this matters:
Statement clarity, dispute resolution, and carry-forward logic are often easier with a ledger perspective than with invoices and payments alone.

## 1. Scholarship, Sponsorship, and Bursary Coverage
Some institutions need formal modeling of third-party or subsidized coverage.

Possible future objects:

- `Sponsor`
- `StudentSponsorship`
- `ScholarshipAward`
- `InvoiceCoverage`

## 2. Credit Notes, Adjustments, and Write-Offs
Where formal finance operations are more mature, you may later need:

- `CreditNote`
- `Adjustment`
- `WriteOff`

This becomes important for controlled reduction of debt that is not simply a payment.

Important note:
The institution should define these terms carefully because they are not interchangeable.

## 3. Refund Workflow
If refunds are common, later objects may be required:

- `RefundRequest`
- `Refund`

## 4. Payment Gateway Reconciliation
If the institution uses external payment providers, stronger reconciliation structures may later be needed.

Possible future objects:

- `GatewayTransaction`
- `PaymentReconciliationRecord`

## 5. Installment Plans
If students are allowed to pay in staged plans, the system may later need:

- `PaymentPlan`
- `PaymentPlanInstallment`

## 6. Aging and Dunning
If debt collection becomes operationally mature, later support may be needed for:

- aging buckets
- reminder workflows
- collection states

## 7. Departmental or Revenue Center Attribution
If revenue reporting needs attribution beyond fee type, finance may later require stronger reporting tags or allocation structures.

## 8. Unapplied Balances and Carry-Forward Credit
The current model allows payments to exist before final allocation, but some institutions need a more explicit treatment of unapplied funds.

Examples:

- advance payment received before invoice creation
- payment exceeds current debt
- balance carried to the next semester
- sponsor remittance posted before charge generation

Possible future approaches:

- explicit unapplied balance handling
- student credit balance model
- ledger-style carry-forward policy

Reason this matters:
If unapplied funds are common, leaving them implicit can make student statements and reconciliation difficult.

## 9. Fee Waivers and Concessions
Not every reduction in student debt comes from sponsorship or payment.

Examples:

- management-approved fee waiver
- hardship concession
- staff-child discount
- special institutional discount

Possible future objects:

- `FeeWaiver`
- `ConcessionApproval`

Reason this matters:
Reducing debt by editing invoice values directly destroys auditability.

## 10. Receipt and Official Payment Acknowledgement
`Payment` records financial receipt of funds, but some institutions also require a formal receipt model.

Examples:

- receipt number issuance
- receipt cancellation
- receipt reissue
- printable official acknowledgement

Possible future object:

- `Receipt`

Reason this matters:
In some institutions, receipt issuance is a governed finance event distinct from raw payment capture.

## 11. Multi-Payer Support
Some student obligations are not paid by the student directly.

Examples:

- parent or guardian payment
- employer sponsorship
- government loan board payment
- donor-funded coverage

Possible future approaches:

- `Payer`
- `PaymentPayer`
- richer sponsor-linked payment context

Reason this matters:
Student-centered finance is often not enough once multiple parties are involved in settlement.

## 12. Re-Billing and Charge Recalculation Policy
Real institutions often need to recalculate charges after a change in academic or administrative context.

Examples:

- course drop changes debt
- retake count changes
- sponsor coverage added later
- fee structure correction after issuance

Possible future approaches:

- invoice supersession policy
- credit/debit adjustment process
- explicit recalculation workflow

Reason this matters:
Without a defined re-billing strategy, finance teams often fix balances through unsafe manual edits.

## 13. Payment and Billing Idempotency Controls
This is primarily a platform behavior concern, but it is important enough to document in the finance phase.

Examples of failure cases:

- repeated billing job creates duplicate invoices
- retried webhook posts duplicate payment
- manual re-run generates repeated retake charges

Possible future approaches:

- idempotency keys
- duplicate detection rules
- replay-safe billing and payment posting services

Reason this matters:
Finance workflows are especially vulnerable to duplication errors.

## 14. Dispute and Charge Review Handling
Students or finance officers may contest a charge or balance.

Examples:

- duplicate penalty charge
- missing sponsor coverage
- wrong retake billing
- payment not reflected correctly

Possible future objects:

- `InvoiceDispute`
- `ChargeReviewRequest`

Reason this matters:
Without a structured dispute process, contested balances may be handled off-system and lose traceability.

## 15. Financial Period and Posting Control
Institutions with stronger finance governance may need posting-period discipline.

Examples:

- posting allowed only in open financial periods
- backdated posting restrictions
- month-end or semester-end closure

Possible future object:

- `FinancialPeriod`

Reason this matters:
As finance maturity increases, posting control becomes important for audit and reporting integrity.

## 16. Cash Office or Manual Collection Control
If the institution receives significant manual payments, operational cashier control may later be needed.

Examples:

- cashier shift totals
- till balancing
- receipt sequence control
- end-of-day closure

Possible future objects:

- `CashierSession`
- `CashCollectionBatch`

Reason this matters:
Cash-heavy environments need stronger operational balancing than purely digital payment environments.

## 17. Invoice Cancellation Versus Reversal Semantics
The institution should eventually define the difference between cancellation, reversal, voiding, and write-off states.

Reason this matters:
These states have different audit, reporting, and settlement implications and should not be used interchangeably.

## Minimum Integrity Rules
These should be treated as non-negotiable.

- no invoice without valid student context
- no invoice item without valid invoice context
- no payment allocation without valid payment and invoice context
- posted payments must not be silently overwritten
- financial balances must be explainable from source transactions
- charge generation rules must remain historically traceable where used

## PostgreSQL Implementation Guidance
PostgreSQL implementation guidance:

- keep billing, allocation, and reversal logic in application services
- keep billing and allocation logic in application services, not stored procedures
- keep status handling constrained and reference generation in the shared numbering service
- design idempotent payment-posting behavior carefully

## Suggested Implementation Order Within Phase 6
Implement in the following sequence:

1. `FeeType`
2. `FeeStructure`
3. `ChargeRule`
4. `Invoice`
5. `InvoiceItem`
6. `Payment`
7. `PaymentAllocation`

Reason:

- fee vocabulary and fee structures must exist before billing logic
- charge rules should exist before repeatable invoice generation
- invoices and items must exist before payment settlement
- allocation should come after payment and billing structures are stable

## Expected Deliverables
By the end of this phase, the project should produce:

- a finance ERD
- billing and invoice workflow definition
- charge generation policy
- payment posting and allocation policy
- reversal and correction policy for finance records

## Open Decisions To Resolve Before Physical Implementation

### Fee Policy
- Which contexts determine fee structures: program, semester, level, cohort, or other factors?
- How are retake, repeat, penalty, and request-based fees structured?

### Billing
- What events trigger invoice generation?
- Which charges are automatic and which are manual?
- Are invoices semester-wide, event-based, or mixed?

### Payment Operations
- Is allocation automatic, manual, or hybrid?
- Will allocation occur at invoice level or line-item level?
- How are overpayments or unapplied balances handled?

### Corrections
- How are reversals, cancellations, and refunds represented?
- Can invoices be adjusted after issuance?

### Academic Interaction
- At which stages do finance outcomes affect academic clearance?
- How are clearance thresholds defined institutionally?

## Exit Criteria
Do not proceed to Phase 7 until:

- fee definition and charge generation are clearly separated
- invoices and payments are clearly separated
- payment allocation logic is defined
- reversal and correction policy is documented
- finance interaction with academic workflows is explicit
- UUID rules and the PostgreSQL target are preserved
- the model is credible for later eligibility, reporting, and transcript-release control

## Recommended Next Action
After this phase is approved, proceed to Phase 7 and define control and policy evaluation through:

- `ExamAccessRule`
- `ExamEligibility`
- `AcademicStanding`
- `ProgressEvaluation`
- `GraduationDecision`

That phase will consume outcomes from academics, assessment, curriculum, and finance without becoming the source of truth for those domains.
