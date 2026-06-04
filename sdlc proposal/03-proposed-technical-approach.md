# Proposed Technical Approach

The proposed solution will use a modular, API-driven architecture.

## API Layer

The backend API will be developed using AdonisJS. AdonisJS is suitable for structured server-side application development because it provides a clear application structure, routing, controllers, validation, authentication support, database integration, and maintainable service organization.

The API will handle:

1. authentication and user sessions
2. role-based permissions
3. student records
4. curriculum and registration workflows
5. marks, results, and approvals
6. finance and clearance data
7. transcript and reporting services
8. audit logging and administrative controls

## Database Layer

PostgreSQL will be used as the **production database** because it is appropriate for institutional systems that require relational integrity, controlled transactions, reporting, and long-term data reliability. PostgreSQL will be the deployment target for Mulago School of Nursing and Midwifery.

The application, however, will be developed against a **database abstraction layer** so that development, testing, and smaller deployments can run on MySQL or SQLite without changing business logic. This is consistent with the project's implementation roadmap, which calls for UUID-only identifiers and a data-access strategy that does not lock the institution to a single database engine. The school's existing XAMPP/MySQL environment, regional hosting options, and any future migration to PostgreSQL are all supported.

The database design will prioritize:

1. student identity integrity
2. academic period and curriculum consistency
3. traceable registration and course attempt records
4. auditable marks and results data
5. reliable finance and clearance records
6. transcript and reporting source data
7. audit trail preservation
8. schema migrations that are reviewable, repeatable, and reversible
9. database-engine-agnostic query construction where possible

## User Interface Layer

The user interface approach will vary according to operational need. Student-facing screens should prioritize simplicity, mobile accessibility, and clear self-service access. Staff-facing screens should prioritize workflow efficiency, review queues, tables, filters, approvals, and administrative control.

Possible UI surfaces include:

1. student portal
2. registrar dashboard
3. academic staff interface
4. examinations and results workspace
5. finance workspace
6. management reporting dashboard
7. system administration panel

The final UI technology will be selected during design based on maintainability, deployment needs, and user workflow requirements.
