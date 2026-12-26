# Control workspace: clients, team members and leads

Plan only; wait for OK. Markdown wins. Reference switches checked without app sign-in.

## Scope and build order

Order: data/tests → scope/contacts → header → My Company/saves → deal pages/Messages → Team/identity → regressions.

New controls: verified CONTROL in Marketplace Seller/Buyer/Advisor only. Admin gets none; normal menus/pages/grouping/access unchanged. Keep Deal Management and four links, Advisor single row, History page tab and Pipeline index redirect.

Exclude publishing/Approvals changes, M&A firms, tenant removal, package updates, a Seller/Buyer/Both switch and reference sample data.

## 1. Data, migrations and RLS

### Profiles are clients

No clients table. Add nullable `client_profile_kind` and `client_profile_id` to `startups`, `investors` and `advisor_firms`. Kind is seller/buyer/advisor; id identifies that profile. Roots self-link; members link directly to roots. Both null means No client yet.

`client_started_at` preserves Client since through replacement. Root fields supply names/refs/register facts; Edit client reuses its locked profile editor.

Verified: 31 managed businesses, 6 investors, 2 firms. Leave all unlinked; no inferred groups. Exclude buyer-report companies.

Reuse `team_client_leads` keyed on root kind/id; extend its kind validation to advisor. There are currently zero lead rows, so no initial lead migration. Preserve existing non-Control firm-workspace behavior.

One new `control_workspace_preferences` table stores per-user/workspace Client and Team choices, not client entities. Own-user plus Control RLS, explicit grants/indexes; no persistent browser storage.

No Control Team members currently exist. Resolve own-member defaults by an unambiguous account-email/active-Team-work-email match. No match means no own-led clients, not Everyone; no account or role is created.

### Integrity and privacy

- Writes require verified Control and existing source-profile management permission; target must be an accessible managed root. Grouping grants no ownership, NDA or message access.
- Database guards validate paired fields, kinds, existing targets, self-root integrity and managed status; index root/filter keys.
- Keep profile RLS intact. Row policies cannot hide columns: protect new metadata with column grants and explicit normal-user projections, replacing affected `select('*')` paths so all old fields remain readable. Strip metadata from public/counterparty/Admin DTOs. Test direct access, not only hidden controls.
- Privileged handlers verify callers before service-client use. Keep existing Team manager/viewer write permissions.
- Group changes and audit entries commit atomically: new client, join, assign, move, root replacement and lead change, with actor/old/new values. Unrelated wizard edits are not grouping events.
- Recheck installed definitions; migrations/types wait for approval.

### Root replacement

Root deletion/withdrawal/handover/move with remaining members requires “Choose the new client profile for {client}”. Cancel changes nothing. Atomically repoint members/lead to a self-linked replacement, preserving Client since; name follows it. Empty groups retire through existing actions. Deals/NDAs/messages remain intact; deal withdrawal alone needs no replacement.

## 2. Pages, functions and files

- Header: `src/components/workspace-header.tsx`, `workspace-switcher.tsx`, `app-sidebar.tsx`; tab badges: `src/components/marketplace/marketplace-frame.tsx` (`PersonaCard`).
- New shared grouping modules: `src/lib/control-client-groups.ts`, `.server.ts`, `.functions.ts` for authenticated reads, selection, assign/move/replacement. Integrate `control-clients.server.ts`, `workspace-scope.server.ts`, `session-context.functions.ts`.
- Seller My Company: `src/routes/_authenticated/my-startups.index.tsx`, `src/components/my-business/my-business-profiles.tsx`, `src/lib/startups.functions.ts`.
- Buyer My Company: `src/components/my-business/buyer-my-company.tsx`, `src/lib/buyer-investor.functions.ts`.
- Advisor My Company: `src/components/advisor/advisor-my-company.tsx`, `src/lib/advisor-firm.functions.ts`. Control reads managed profiles across preparers, including eligible ownerless firms; normal primary/owner reads stay unchanged.
- Wizard creation/save integration: `src/lib/seller-setup.functions.ts`, `seller-setup.server.ts`, `buyer-investor.functions.ts`, `advisor-firm.functions.ts`, `add-company-check.functions.ts`.
- Overview/All deals: `src/lib/pipeline.functions.ts`, `pipeline-clients.ts`, `pipeline-overview.server.ts`, `pipeline-overview.functions.ts`; `src/components/pipeline/overview-page.tsx`, `workspace-page.tsx`, `workspace-cards.tsx`.
- Messages: `src/lib/messages.functions.ts`, `messages-list.ts`, `src/components/messages/messages-page.tsx`.
- Team/contacts: `src/lib/team.ts`, `team.server.ts`, `team.functions.ts`, `team-contact.server.ts`, `src/components/team/team-page.tsx`.
- Root lifecycle: `src/lib/delete-draft.functions.ts`, `startups.functions.ts`, `profile-handover.functions.ts`, `profile-handover.server.ts`, `advisor-firm.functions.ts`.
- Facilitated names: `src/components/common/managed-badge.tsx`, `src/components/messages/hat-mark.tsx` and shared listing/investor/firm adapters.

## 3. Server filtering and counts

Apply before paging and aggregation:

```text
Existing authorized profiles/deals
 ∩ existing active-workspace scope
 ∩ Control managed-profile eligibility
 ∩ selected member's root clients (unless Everyone)
 ∩ selected Client / No client yet (unless All clients)
```

Scope only requested Control Marketplace readers; Admin/auth and normal paths unchanged.

Team selection narrows Client/My Company/Overview/All deals. Reset incompatible picks on member/workspace changes; Client persists across tabs.

Control All deals uses roots in its Client drop-down/grouping, consistent with the header. Preserve Stage/Sort/Clear and linked-deal opening; normal grouping remains profile-based.

Overview/Interest aggregate each authorized profile once per root; unassigned stays separate. Client-card deal/thread totals deduplicate across tabs; unread is per signed-in person.

Messages changes only Control Client grouping, not access/read/archive/Help desk/badges. Scope-aware query keys and invalidation refresh all affected lists, counts and contacts.

## 4. Control-only interactions

### Header and saves

Client options: search, Add new client, All clients, named groups with three-role holdings, No client yet last. Team options: Show clients led by, Everyone, members/counts and “Leads are set on the Team page.” Control admins default Everyone; other Control members default own clients.

Add new client opens the existing Seller/Buyer/Advisor wizard. Server-held origin survives header changes. Cancel/failure leaves no new client or partial group.

Add with a selected client joins it; All clients or No client yet leaves the new profile unassigned. Successful save shows the supplied confirmation, selects newly created clients and marks the root Client profile. All wizard screens/questions/steps/validation stay unchanged.

### My Company

Preserve toolbars/profile picker. Control defaults Group by client; add No client status. Folded No client first (amber/Needs a client), multi-profile groups next (counts/lead/not-live/Change lead), Other last. Grid/List/Split share headers; warning opens/scrolls No client; panels/card dialogs remain.

Assign/Move share the specified searchable scrolling picker, counts/current/New client, no-match and grouping-only copy. Move requires a different destination.

Selected-client card shows all specified dates/actions/role/deal/unread counts and registered/contact/lead/workspace Details. Role counts switch tabs; empty tabs use supplied wording.

### Team and facilitated identity

Team: member cards, Client/Holds/Lead, unled first, requested counts; shared lead picker from Team/headers/Details. Lead covers all members; existing permissions remain.

Before NDA keep hidden identity/Managed by hat. When the existing valid-NDA gate permits the name, counterparty line is “{name} · Facilitated by” plus official HatMark, accessible PitchSnack, black light/white dark. Root lead supplies contact with existing team fallback. Own views/normal profiles unchanged; no other group member is disclosed.

## 5. Risks and acceptance tests

- Privacy/isolation: direct metadata reads/writes, normal users' old fields preserved, clean public/Admin/counterparty DTOs, pending/expired NDA and own views. Normal seller/buyer/advisor and Admin get no new controls; normal multi-client grouping remains.
- Integrity: local migration tests for three kinds, self-root/join/assign/move, invalid targets/cycles, cancellation/replacement, atomic audit/lead transfer and no existing-profile backfill.
- Scope/counts: Everyone/own/no-match defaults, removed/viewer members, No client/zero tabs, tenant intersections, paging/stale choices, cross-tab deduplication and matching page counts.
- Wizards/contacts: all three origins for each role, header changes mid-wizard, failed/retried saves, ordinary-user creation limits, group-lead contact without extra message access.
- Run relevant menu/card-click/owner-list/setup/Messages/Overview/Team tests, TypeScript, lint and architecture checks. No package updates; use isolated mutation fixtures.
- After approval, reset only Dan's workspace_context to Platform Control (active_tenant_id null, workspace type CONTROL), preserve other values and audit it. This turn confirmed Acme selected. Verify by read without sign-in; never delete/move tenants.

Accept supplied Thai texts, including ดำเนินการโดย. Details verification uses “the company register” and the project's Thai equivalent, not the prohibited acronym.

Publishing/independent-admin approval and unrelated Advisor preview content remain separate. No app code/schema/data/settings change before approval.
