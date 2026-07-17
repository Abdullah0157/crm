# EliteTechlogix CRM — Project Context

## Stack
- **Backend**: NestJS, global `/api` prefix, JWT auth
- **Frontend**: Next.js 14 App Router on port 3000
- **Database**: PostgreSQL via Prisma 7 (datasource URL in `backend/.env` and `backend/prisma.config.ts` — NOT in schema.prisma)
- **ORM**: Prisma 7 — after schema changes always run `npx prisma migrate dev` then `npx prisma generate`

## ⚠️ Port Note
Port 3001 is occupied by a Docker container (`msp-api` from medplatform project).
Backend runs on **port 3003**. `backend/.env` has `PORT=3003` and `frontend/.env.local` has `NEXT_PUBLIC_API_URL=http://localhost:3003/api`.

## How to run
```bash
# Backend (from /backend) — starts on port 3003
npm run start:dev

# Frontend (from /frontend) — starts on port 3000
npm run dev
```

---

## Login Credentials (all verified live)

| Role | Email | Password |
|---|---|---|
| SuperAdmin | admin@elitetechlogix.com | Admin@123 |
| Manager | arslanmustafa@gmail.com | Manager@123 |
| Agent | sarah@gmail.com | Agent@123 |
| Agent | Umar@gmail.com | Agent@123 |

URL: http://localhost:3000

---

## Existing Database State (verified via psql)

| Entity | What exists |
|---|---|
| Department | "Development" (id: 4) |
| Team | "Upwork team" (id: 5, inside Development) |
| Team members | sarah (id:7) and Umar (id:8) both in Upwork team |
| Manager assignment | Arslan mustafa (id:6) assigned to Development dept |
| Pipeline stages | 6 stages: New Lead, Interested, Follow Up, Proposal Sent, Contracted, Lost |
| Sources | 37 sources seeded (flat names, no inbound/outbound grouping) |
| Services | 4 categories: Call Centre, Lead Generation, Outreach, Software Development |
| Payment structures | 14 seeded |
| Payment methods | 28 seeded |

---

## Role-Based Access (VERIFIED VIA AUTOMATED TESTS — 2026-07-16)

### Finance modules — Agent is FULLY BLOCKED (403 on GET + POST + PATCH + DELETE)
| Module | SuperAdmin | Manager | Agent |
|---|---|---|---|
| Quotations | ✅ Full | ✅ Full | ❌ 403 on ALL (GET/POST/PATCH/DELETE) |
| Invoices | ✅ Full | ✅ Full | ❌ 403 on ALL |
| Payments | ✅ Full | ✅ Full | ❌ 403 on ALL |
| Proposals (Contracts) | ✅ Full | ✅ Full | ❌ 403 on ALL |

### Other modules
| Module | SuperAdmin | Manager | Agent |
|---|---|---|---|
| Dashboard, Search, Pipeline, Clients | ✅ | ✅ | ✅ |
| Follow-ups | ✅ | ✅ | ✅ (scoped to team) |
| Meetings, Tasks, Calendar, Reminders | ✅ | ✅ | ✅ |
| Reports, Sales Targets (read), Commissions (read) | ✅ | ✅ | ✅ read-only |
| Sales Targets POST/PATCH | ✅ | ✅ | ❌ 403 |
| Audit Logs | ✅ | ✅ | ❌ 403 |
| Departments | ✅ | ✅ | ❌ (hidden from sidebar) |
| Users, App Settings, Services | ✅ | ❌ | ❌ |
| Bid Profiles | ✅ | ✅ | ✅ |
| Connects Budget, My Profile | ✅ | ✅ | ✅ |
| Expenses | ❌ REMOVED | ❌ REMOVED | ❌ REMOVED |

---

## Role Flow (enforced in every backend service)

| Role | Sees |
|---|---|
| **SuperAdmin** | All data system-wide |
| **Manager** | Only leads where `departmentId` is in their assigned departments (`CrmManagerDepartment` table) |
| **Agent** | Only leads where `teamId` is in their assigned teams (`CrmTeamMember` table) |

Two helper methods exist in every service:
```ts
private async agentTeamIds(userId)   // queries CrmTeamMember
private async managerDeptIds(userId) // queries CrmManagerDepartment
```

---

## Sidebar Structure (frontend/src/components/crm/Sidebar.tsx)

Sections and visibility:

```
OVERVIEW
  Dashboard       — all roles
  Search          — all roles

SALES
  Pipeline        — all roles  (was "Leads")
  Clients         — all roles
  Follow-ups      — all roles
  Flagged Leads   — SA + Manager only

FINANCE           — HIDDEN from Agent entirely
  Quotations      — SA + Manager
  Proposals       — SA + Manager  (was "Contracts")
  Invoices        — SA + Manager
  Payments        — SA + Manager

PRODUCTIVITY
  Meetings        — all roles
  Tasks           — all roles
  Calendar        — all roles
  Reminders       — all roles
  Notifications   — all roles

ANALYTICS
  Reports         — all roles
  Sales Targets   — all roles (Agent read-only)
  Commissions     — all roles (Agent read-only)

MY WORKSPACE
  Bid Profiles    — SA + Agent
  Connects Budget — all roles
  My Profile      — all roles

TEAM & CONFIG
  Audit Logs      — SA + Manager
  Departments     — SA + Manager
  Users           — SA only
  App Settings    — SA only  (was "Settings")
  Services        — SA only
```

---

## Lead Model (schema, verified)

Fields on `CrmLead`:
- `billingType`: `HOURLY | FIXED | null` — replaces old budget
- `hourlyRate`: Decimal | null — set when billingType = HOURLY
- `fixedPrice`: Decimal | null — set when billingType = FIXED
- `priority`: `URGENT | HIGH | MEDIUM | LOW | null`
- `bidProfileId`: Int | null — optional link to CrmBidProfile
- **NO `budget` or `budgetCurrency` fields** (removed in migration)
- `pipelineStageId`: auto-set to "New Lead" stage on creation (no manual stage picker in new lead form)

---

## Pipeline Stages (exactly these 6, in order)
1. New Lead
2. Interested
3. Follow Up
4. Proposal Sent
5. Contracted ← lead becomes a "client" at this stage
6. Lost

Clients page (`GET /clients`) shows leads in **Contracted** stage only.

---

## Custom Fields (backend/src/custom-fields/)

- `GET /custom-fields` — list all field definitions (all roles)
- `POST /custom-fields` — create field (SA only): `{ label, fieldType, isRequired, options?, entityType }`
- `PATCH /custom-fields/:id` — update field (SA only)
- `DELETE /custom-fields/:id` — delete field (SA only)
- `GET /custom-fields/lead/:leadId/values` — get field defs + current values for a lead (all roles)
- `PATCH /custom-fields/lead/:leadId/values/:fieldId` — save a field value (all roles): `{ value: string }`

Field types: `TEXT | NUMBER | DATE | SELECT | BOOLEAN`

On the lead detail page (sidebar), custom fields are shown inline with live editing:
- TEXT/NUMBER/DATE → save onBlur
- SELECT/BOOLEAN → save onChange

---

## Meetings — assistorNotes field

`CrmMeeting` schema has `assistorNotes String?`.
In the meetings form, there is an "Assister Notes" textarea.
The `bookedBy` field (person who created the meeting) + attendees are tracked.

POST /meetings accepts: `{ leadId, title, scheduledAt, durationMinutes?, meetingType?, meetingLink?, notes?, assistorNotes?, attendeeIds? }`

---

## Sales Targets — team-based option

`CrmSalesTarget` has optional `teamId` field (in addition to `userId`).
- Manager can create targets (per-agent or per-team)
- SA can create and edit any target
- Agent can only read their own targets (GET 200, POST/PATCH/DELETE 403)

POST /sales-targets: `{ targetAmount, currency, period, targetType, userId?, teamId? }`

---

## Quotations linked to Invoices

`GET /quotations/lead/:leadId` — returns all quotations for a lead (SA + Manager only).
Used by the InvoiceForm to show a collapsible panel of existing quotations while creating an invoice.

The InvoiceForm (`frontend/src/components/crm/InvoiceForm.tsx`) fetches quotations for the lead and displays:
- Radio button to link a quotation
- Expandable line items per quotation
- Status badge + total amount

---

## Reports — date range filter

`GET /reports/summary?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD`
Frontend has preset buttons (This Month / Last Month / This Year / All Time) + custom date inputs.

---

## Services (4 categories only)
- Call Centre
- Lead Generation
- Outreach
- Software Development

Sources: flat list of names only (37 seeded), no inbound/outbound grouping.

---

## Audit Logs

`GET /audit-logs` — paginated, returns `{ total, page, limit, logs }`.
- SuperAdmin: sees all logs, can filter by userId
- Manager: sees logs for users in their departments
- Agent: ❌ 403 Forbidden

---

## Critical Permission Rules

### Payments (payments.service.ts)
```ts
if (user.role === UserRole.Agent) throw new ForbiddenException('Access denied'); // in findAll
if (user.role === UserRole.Agent) throw new ForbiddenException('Agents cannot add payments'); // in create
```

### Sales Targets (sales-targets.service.ts)
```ts
if (user.role === UserRole.Agent) throw new ForbiddenException('Agents cannot set sales targets');
```

### Commissions (commissions.service.ts)
```ts
if (user.role === UserRole.Agent) throw new ForbiddenException('Agents cannot create commissions');
```

### Expenses — REMOVED ENTIRELY
No expenses module exists in backend or frontend.

### Lead findOne (leads.service.ts)
`findOne` has NO role check — any authenticated user can view any lead detail by direct URL.

---

## What's Built — Complete List

### Backend modules (`backend/src/`)
| Module | Routes |
|---|---|
| auth | POST /auth/login, /auth/refresh |
| leads | Full CRUD + follow-ups, tasks, stage, flag sub-routes |
| files | GET/POST/DELETE /leads/:id/attachments (multer, 20MB limit) |
| activities | GET /leads/:id/activities (timeline aggregator) |
| follow-ups | GET /follow-ups (global, role-scoped) |
| meetings | Full CRUD (includes assistorNotes) |
| payments | Full CRUD (Agent 403 on ALL operations) |
| quotations | Full CRUD + send + GET /quotations/lead/:leadId |
| invoices | Full CRUD + send + mark-paid (Agent 403 on ALL) |
| contracts | Full CRUD + status flow (Agent 403 on ALL) — labelled "Proposals" in UI |
| tasks | GET /tasks (global, role-scoped) |
| clients | GET /clients (Contracted stage leads only) |
| calendar | GET /calendar?from=&to= |
| reminders | Full CRUD (personal per-user) |
| search | GET /search?q= |
| notifications | GET/PATCH /notifications, PATCH /notifications/read-all |
| reports | GET /reports/summary (date range filter) |
| dashboard | GET /dashboard |
| sales-targets | Full CRUD (Agent read-only, team-based option) |
| commissions | Full CRUD (Agent read-only) |
| audit-logs | GET /audit-logs (paginated, Agent blocked) |
| profile | GET/PATCH /profile, POST /profile/change-password |
| config | GET+CRUD /config/stages, sources, services, payment-structures, payment-methods |
| bid-profiles | Full CRUD |
| connects-budget | Full CRUD |
| departments | Full CRUD — `GET /departments/all` returns teams + `managers: {id, userId}[]` |
| teams | Full CRUD — `GET /teams/all` returns teams with `members: {id, userId, crmRole}[]` |
| users | Full CRUD |
| custom-fields | Full CRUD + lead value endpoints |

### Frontend pages (`frontend/src/app/(crm)/`)
`dashboard` · `leads` (Kanban + Table) · `leads/[id]` · `clients` · `follow-ups` · `quotations` · `contracts` · `invoices` · `meetings` · `payments` · `tasks` · `calendar` · `reminders` · `notifications` · `search` · `reports` · `sales-targets` · `commissions` · `audit-logs` · `profile` · `settings` · `settings/services` · `settings/users` · `settings/departments` · `settings/bid-profiles` · `settings/connects-budget`

**Note: No expenses page.** It was removed.

### Lead detail page tabs (leads/[id]/page.tsx)
`activities | followups | tasks | meetings | payments | history | quotations | attachments`
Rendered as: Activities · Follow-ups · Tasks · Meetings · Payments · Stage History · Quotations · Files

### Leads / Pipeline page (/leads)
- Drag-and-drop Kanban board (`@dnd-kit`)
- Table view toggle
- Kanban cards show: priority badge, bid profile name, department name, tags
- No budget column

---

## Dashboard — SuperAdmin department breakdown (implemented 2026-07-17)

Dashboard KPI cards show per-department breakdown for SuperAdmin:
- Total Leads, Won, Revenue, Outstanding each show a mini list by department inside the card
- Below KPIs: a grid of department cards showing totalLeads, activeLeads, wonLeads, conversion %, collectedRevenue, outstandingRevenue
- Pipeline chart uses system-wide stage counts (not filtered by dept)
- All computed in-memory in `dashboard.service.ts` from already-fetched data — no extra DB queries

---

## React Query Cache Invalidation — Key Rules (implemented 2026-07-17)

**Global staleTime**: 30 seconds (set in `frontend/src/components/providers.tsx`)

**Broad prefix invalidation** — always invalidate the ROOT prefix to catch all sub-keys:
- `['departments']` — invalidates `['departments', 'all']` AND `['departments']`
- `['teams']` — invalidates `['teams', 'all']` AND `['teams', deptId]`
- `['config', 'stages']` — invalidates `['config', 'stages', 'all']` AND `['config', 'stages']`

**Dashboard stats** (`['dashboard-stats']`) is invalidated whenever:
- A lead is created or its stage is moved (leads/page.tsx, leads/[id]/page.tsx)
- A payment is added to a lead or marked paid (leads/[id]/page.tsx, payments/page.tsx)
- An invoice is created or marked paid (invoices/page.tsx)

**Cross-page consistency**:
- Users page mutations invalidate `['departments']` + `['teams']` so NewLeadModal dropdowns stay fresh
- Departments page mutations invalidate `['departments']` (broad) so all dropdowns refresh

---

## Departments & Users — Assignment Rules (implemented 2026-07-17)

### How assignments work
- **Manager → Department**: via `CrmManagerDepartment` table (`POST /departments/:id/managers`)
- **Agent → Team**: via `CrmTeamMember` table (`POST /teams/:id/members`)
- Agents have NO direct department assignment — their department is inferred from which team they're in

### Department filter for team member dropdown (settings/departments/page.tsx)
When adding a member to a team, only shows agents who are:
- NOT in any team (unassigned — can join any dept)
- OR in a team within the SAME department

Uses `userDeptMap` built from `allTeams` (from `GET /teams/all`).

### Department filter for manager dropdown (settings/departments/page.tsx)
When assigning a manager to a department, only shows managers NOT already assigned to ANOTHER department.

Uses `managersInOtherDepts` built from `allDepartments[].managers` (from `GET /departments/all` which returns `managers: [{id, userId}]`).

### Users page — edit dept/team assignment (implemented 2026-07-17)
- **View mode**: shows current dept name (for managers) or team name (for agents) in a column
- **Edit mode**: Department & Team Assignment section pre-filled with current assignment
  - Manager: change/remove department
  - Agent: change/remove department + team + team position
- Save handles reassignment: removes old assignment then creates new one
- **Validation**: creating an Agent with a department selected REQUIRES a team to also be selected

---

## Important Patterns

### Axios in frontend
```ts
// ALWAYS do this:
const res = await api.get('/endpoint');
return res.data;
// NEVER return api.get(...) directly — returns axios response not data
```

### Auth store
```ts
import { useAuthStore } from '@/store/auth.store'; // note: auth.store not authStore
const { user } = useAuthStore();
const role = user?.role; // not top-level
```

### AuditLog — fire and forget
```ts
this.audit.log({ userId, action, module, entityId, entityLabel }).catch(() => {});
```

### NestJS route ordering — CRITICAL
Specific routes (`@Get('lead/:leadId')`) MUST come BEFORE parameterized (`@Get(':id')`) in controllers or NestJS routes them wrong. This is already correct in quotations.controller.ts.

---

## Test Results (automated, 2026-07-16)

All 29 requirements verified:

| # | Requirement | Status |
|---|---|---|
| 1 | Expenses removed | ✅ 404 |
| 2 | Manager full access | ✅ 200 on all modules |
| 3 | Agent blocked from Finance | ✅ 403 on GET+POST quotations/invoices/payments/contracts |
| 4 | Services: 4 categories | ✅ |
| 5 | Custom fields | ✅ All roles can read/write values |
| 6 | billingType (HOURLY/FIXED), no budget | ✅ |
| 7 | New lead auto-stage = New Lead | ✅ |
| 8 | Pipeline stages (6 correct) | ✅ |
| 9 | Priority on leads | ✅ |
| 10 | Sources flat names | ✅ 37 sources |
| 11 | Pipeline tags endpoint | accessible |
| 12 | App Settings (renamed) | ✅ sidebar updated |
| 13 | Budget removed from leads | ✅ |
| 14 | Pipeline label in sidebar | ✅ |
| 15 | Follow-ups all roles | ✅ |
| 16 | Proposals (Agent blocked) | ✅ 403 |
| 17 | Clients = Contracted leads | ✅ |
| 18 | Invoice shows linked quotation | ✅ GET /quotations/lead/:id |
| 19 | All users can create tasks | ✅ |
| 20 | Sales targets team-based | ✅ |
| 21 | Reports with date range | ✅ |
| 22 | Sales targets per-agent | ✅ |
| 23 | Expenses removed (duplicate) | ✅ |
| 24 | assistorNotes in meetings | ✅ |
| 25 | Bid profile on new lead | ✅ optional field |
| 26 | Pipeline card: bid profile + dept | ✅ |
| 27 | Sidebar section headings | ✅ OVERVIEW/SALES/FINANCE/ANALYTICS etc. |
| 28 | File management deferred | ✅ intentional |
| 29 | Quotation/Invoice in Finance section | ✅ |

---

## Unit Test Coverage (split across sessions to save tokens)

### Session 1 — DONE (2026-07-16) — 93 tests, all passing

| File | Tests | Requirements covered |
|---|---|---|
| `leads/test/leads.service.spec.ts` | 28 | req 6 (billingType/no budget), 7 (auto New Lead stage), 9 (priority), 13 (no budget), 15 (follow-ups all roles), 17 (Contracted=client), 19 (tasks all roles), 25 (bid profile optional) |
| `payments/test/payments.service.spec.ts` | 17 | req 2 (Manager full access), 3 (Agent 403 on ALL payment ops) |
| `quotations/test/quotations.service.spec.ts` | 22 | req 2 (Manager full), 3 (Agent 403 on ALL), 18 (findByLead accessible) |
| `invoices/test/invoices.service.spec.ts` | 26 | req 2 (Manager full), 3 (Agent 403 on ALL), 18 (getLeadQuotations for invoice creation) |

Run with: `npx jest --testPathPatterns="(payments|quotations|invoices|leads)/test" --no-coverage`

### Session 2 — DONE (2026-07-16) — 116 tests, all passing

| File | Tests | Requirements covered |
|---|---|---|
| `sales-targets/test/sales-targets.service.spec.ts` | 22 | req 20 (team-based targets), 22 (per-agent), Agent read-only (403 on create/delete), Manager scope |
| `commissions/test/commissions.service.spec.ts` | 20 | req 3 (Agent blocked on create/delete), Manager scoped to dept members, amount = rate% of payment |
| `custom-fields/test/custom-fields.service.spec.ts` | 22 | req 5 (SA-only create/update/delete), all roles can read + set values on leads |
| `follow-ups/test/follow-ups.service.spec.ts` | 16 | req 15 (all roles accessible), role-scoped lead filter (dept/team), date/upcoming filters |
| `meetings/test/meetings.service.spec.ts` | 19 | req 24 (assistorNotes saved/updated), all roles can create meetings, SuperAdmin notification |
| `audit-logs/test/audit-logs.service.spec.ts` | 17 | Agent → 403, Manager dept-scoped, SA sees all, pagination, date filter, log() |

Run session 2 with: `npx jest --testPathPatterns="(sales-targets|commissions|custom-fields|follow-ups|meetings|audit-logs)/test" --no-coverage`

---

## Intentionally Skipped
- Campaigns, Surveys, Knowledge Base, Support Tickets
- Roles system (beyond 3 hard-coded roles)
- Contacts / Companies (separate from leads)
- Email Templates & Compose Email
- Recurring Invoices, Lead Capture Forms, Automation/Pipeline Rules
- File management (deferred to Productivity — NDAs use case)

---

## Design Direction (agreed 2026-07-17)
**Modern SaaS — Linear / Notion / Vercel style.** Refined, minimal, generous
whitespace, subtle shadows, tight typography, monochrome base with 2-3 accent
colors.

**Event/data color palette (use consistently across pages):**
- Meetings → **violet** (`bg-violet-500`, `bg-violet-500/10 border-violet-500/30 text-violet-700`)
- Follow-ups → **blue** (`bg-blue-500` families)
- Tasks → **amber** (`bg-amber-500` families)
- Primary CTA → existing `primary` (indigo) from oklch tokens

**Rules for new UI work:**
- No arbitrary sizes: use `text-xs/sm/base/lg`, `gap-2/3/4`, `p-2/3/4/6`.
  NEVER `text-[11px]`, `gap-1.5`, `mt-0.5`, `p-3.5`.
- Reuse `confirmToast()` from `@/lib/confirm` for every destructive action.
  NEVER `window.confirm` or `alert()`.
- Success/error toasts via `sonner` on every mutation.
- Loading state = skeleton via `@/components/ui/skeleton`. Not blank.
- Empty states must have icon + headline + subtext (never just "No data").
- Slide-over sheets for detail views (see EventDetailSheet pattern).
- Keyboard shortcuts on power pages (M/W/D, T for today, arrows for nav — see
  calendar).

**Reference implementation of this style:**
`frontend/src/app/(crm)/calendar/page.tsx` + `frontend/src/components/crm/calendar/*.tsx`
Rewrote as the first "modern SaaS" page in this style. Use as visual reference
when redesigning other pages.

---

## Pages that still need the modern redesign
Audit rated app 6.8/10 pre-redesign. Priorities (highest impact first):

1. **Agent dashboard** (`frontend/src/app/(crm)/dashboard/page.tsx` — 934 lines)
   Same page as SA/Manager, filtered by role at backend. Agent variant needs
   personal greeting, actionable "next steps" cards (overdue follow-ups,
   meetings today, tasks due), less corporate feel.

2. **Dashboard KPI cards** (SA/Manager view — same file as above)
   Primary metric huge, secondary metrics small, consistent card heights,
   sparkline drill-downs.

3. **Lead detail sidebar** (`frontend/src/app/(crm)/leads/[id]/page.tsx`)
   Dense; break into collapsible sections + sticky quick-actions bar.

4. **Reports page** (`frontend/src/app/(crm)/reports/page.tsx`)
   Currently a table dump; needs tabs (Summary / By Dept / By Agent) with
   card drill-down.

5. **Pipeline Kanban cards** (`frontend/src/app/(crm)/leads/page.tsx`)
   Weak visual; add priority gradient border, last-contacted date, "+ add to
   column" affordance.

**Reference implementation** (already modern, use as visual template):
- Page:       `frontend/src/app/(crm)/calendar/page.tsx`
- Components: `frontend/src/components/crm/calendar/MonthView.tsx`
              `frontend/src/components/crm/calendar/WeekView.tsx`
              `frontend/src/components/crm/calendar/DayView.tsx`
              `frontend/src/components/crm/calendar/EventDetailSheet.tsx`
- Tokens:     `frontend/src/components/crm/calendar/calendar-utils.ts`

**Shared helpers to reuse:**
- Toast confirms: `frontend/src/lib/confirm.ts` (`confirmToast({ ... })`)
- Success/error:  `import { toast } from 'sonner'`
- Skeleton:       `@/components/ui/skeleton`
- Class merge:    `@/lib/utils` (`cn()`)
- Auth store:     `@/store/auth.store` (`useAuthStore((s) => s.user)`)
- Axios client:   `@/lib/api` (`api.get/post/patch/delete`)

**When starting any redesign:** propose a plan first, get approval, then
implement.
