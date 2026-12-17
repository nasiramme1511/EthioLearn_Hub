# Administration workflows

## Roles

| Role | Scope | Main responsibilities |
| --- | --- | --- |
| SUPER_ADMIN | Global | Platform configuration, roles, plans, global users |
| ADMIN | Global | Day-to-day platform operations |
| UNIVERSITY_ADMIN | One or more universities | Students, departments, programs, courses, reports |
| DEPARTMENT_ADMIN | Assigned departments | Department academic structure, scoped users and reports |
| CONTENT_MANAGER | Assigned universities/global | Questions, materials, sources, imports |
| QUESTION_REVIEWER | Assigned universities/departments | Question approval queue |
| EXAM_MANAGER | Assigned universities/departments | Exam assembly and publication |
| SUPPORT_AGENT | Global | Support tickets |
| STUDENT | Own account | Learning services |

## Administration workspaces

The authenticated `/admin` landing page presents a role-specific workspace for central
administrators, university administrators, department administrators, content managers, and
exam moderators. Workspace statistics and actions are loaded only when the current server-side
permission set allows them. Navigation visibility is for usability only; each page, API handler,
and module service enforces permissions and tenant scope independently.

University-scoped administrators can only act within their assigned universities. Department
administrators are additionally limited to assigned departments for academic records, users,
questions, exams, materials, and reports. Department-scoped audit-log access and university-wide
announcements are intentionally denied because those records and audiences cannot currently be
filtered to a single department.

User status changes and role assignment/revocation are audited. Role assignment forms support
department scope; global roles and platform settings remain restricted to central administrators.
Approval queues return only entity types that the reviewer may decide.

## Question lifecycle

`DRAFT → PENDING_REVIEW → APPROVED → PUBLISHED → ARCHIVED`, with `REJECTED` as a terminal
review outcome that can return to `DRAFT` for correction. Only `PUBLISHED` questions may be
selected into published exams. Every transition writes an `AuditLog` entry and, for review
decisions, a `QuestionReview` record.

## Source integrity

`QuestionSource.kind` distinguishes `OFFICIAL_PAST_EXAM`, `VERIFIED_PRACTICE`,
`ORIGINAL_PRACTICE`, `AI_GENERATED_UNREVIEWED` and `OTHER`. The UI displays this label. The
seed data contains only original practice questions explicitly marked as sample data.

## Bulk import

CSV import validates headers, types, duplicate fingerprints and source labels before writing.
Rows are staged; invalid rows are returned with line numbers and never partially published.
AI-generated questions always enter as `DRAFT` with `AI_GENERATED_UNREVIEWED` source.

## Tenant isolation

University administrators see only their own university by default. Any cross-university action
requires a global permission and is audited.

## Materials and exams

Materials require approval before students can download them. Exams require approved/published
questions, a configured duration and an access policy (`PUBLIC`, `ENROLLED`, `SUBSCRIPTION`,
`INVITE_ONLY`). Retake policies are configured per exam.
