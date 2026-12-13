# PitchSnack field alignment audit

## Summary

- **Status: partial audit, not an all-screen pass.** 74 distinct screen/tab surfaces were rendered successfully, across 714 distinct role/language/width/state cases. Counts include wizard steps separately, not each repeated measurement. Source inventory: 166 files containing form controls or labels; files are not the same as screens.
- **Languages and widths:** English and Thai; 1440px, 1024px and 390px. All final measured scenarios use local copies of the existing DM Sans, Space Grotesk, Noto Sans Thai and IBM Plex Sans Thai Looped fonts. Desktop height was 1138px.
- **Confirmed grouped problems:** 7. A repeated problem across roles, languages and widths is grouped where the same rendered row identity was available.
- **Safety:** no sign-ins, real accounts, live company data, writes, submissions, uploads or settings changes. Original form components were rendered in a separate temporary viewer with mock props and service calls replaced. Browser network requests were restricted to that local viewer. No screenshots were taken. No financial values were invented; financial inputs were blank.
- **Unverified scope:** My Company panels; complete sign-up account/email steps; advisor wizard steps beyond its initial question; individual/representative buyer wizard variants; full Admin Approvals, Plans and Paid reports hosts; page-specific filter bars; additional forms listed below. Some attempted renders failed and are listed separately. No unrendered screen is marked as passing.

| Problem type | Confirmed grouped problems |
|---|---:|
| 1. Box tops | 1 |
| 2. Label positions | 0 |
| 3. Wrapping labels pushing boxes | 0 |
| 4. Empty reserved label space | 0 |
| 5. Tags pushing boxes | 0 |
| 6. Same-kind box heights | 0 |
| 7. Cut-off text | 3 |
| 8. Sideways overflow | 1 |
| 9. Failure to stack | 2 |

Types 4 and 5 had no independently isolated, confirmed finding in this pass; this is not proof that every hidden-hint, tag or error state is aligned. Type 7 input findings are measured text-width overruns, not screenshot judgments. Type 9 pixel values are horizontal separation because failure to stack has no vertical-offset metric.

## Buyer About Company — the two reported problems first

| Reported field | Current measured result | Interpretation |
|---|---|---|
| Investor Classification | 6–6px higher than Company size / Region in the reproduced desktop row, rather than the reported approximately 22px. | Misalignment reproduced; do not treat the historical 22px as a current measurement. Source: `src/components/my-business/buyer-investor-edit.tsx:533–559`, `src/components/common/edit-section.tsx:19–28`. |
| LinkedIn URL | The reported approximately 55px downward offset was **not reproduced** in filled and empty URL variants at the three widths in both languages. | Listed explicitly, but not counted as a confirmed defect. Current URL display and editable states differ; `AlignedRow` only discovers native inputs / selects / textareas / comboboxes and can select the hidden website anchor input. Sources: `src/components/my-business/buyer-investor-edit.tsx:599–620`, `src/components/ui/editable-url-field.tsx:93–130`, `src/components/common/edit-info-popup.tsx:345–351`. The exact original state remains unverified. |

Buyer baseline variants also included corporate, individual and representative relationships, plus Review source tags. The 390px layout stacks the classification row, so a side-by-side top comparison is not applicable there.

## Confirmed measured problems

| # | Screen and tab | Role | Language | Width | Row (fields) | Problem (type 1–9) | By how much (px) | Likely cause (file and line) |
|---:|---|---|---|---|---|---|---|---|
| 1 | Buyer Edit information (including Admin) / about | admin, buyer, control | EN + TH | 1024, 1440 | Investor Classification / Company size (when shown) / Region | 1 | 6 | `src/components/my-business/buyer-investor-edit.tsx:533–559`; `EditSec` adds an inner wrapper without the label-to-box gap used by Company size / Region; shared `AlignedRow` does not retain compensation. |
| 2 | Sign-up / + Add business questions / initial | advisor, buyer, seller | EN + TH | 390 | I don't have a company registration number, or my company is registered outside Thailand. | 8 | 27–230.22 | `src/components/login/business-steps.tsx:156`; measured element crosses the viewport; likely intrinsic width, non-wrapping text or constrained grid track. |
| 3 | Admin company information correction / initial | admin | EN + TH | 390 | 2568, 2567, 2566 | 7 | 30.42 | `src/components/financials/company-info-editor.tsx:125`; text measured wider than the control’s content area; fixed/narrow column and existing placeholder/value length. |
| 4 | Admin company information correction / initial | admin | EN + TH | 390 | 30 พ.ค. 2555 | 7 | 2.93 | `src/components/financials/company-info-editor.tsx:109`; text measured wider than the control’s content area; fixed/narrow column and existing placeholder/value length. |
| 5 | Admin company information correction / initial | admin | EN + TH | 390 | All fixed label-and-value rows: registered name, registration no., juristic type, status, date, capital, business details, website, address and filing years | 9 | 176 | `src/components/financials/company-info-editor.tsx:23–26`; unconditional `grid-cols-[160px_1fr]` keeps the label beside the field at 390px. |
| 6 | Seller Edit information / creation / initial | seller | EN + TH | 390, 1024, 1440 | https://www.linkedin.com/company/… (optional) | 7 | 7.28–62.14 | `src/components/startups/startup-form.tsx:1439–1444`, `src/components/ui/editable-url-field.tsx:121–130`; LinkedIn placeholder plus optional suffix is wider than the available input content area. |
| 7 | Admin Invite user / invite | admin | EN + TH | 390 | FIRST NAME  /  LAST NAME | 9 | 175.97–176 | `src/routes/_authenticated/users.tsx:517`; the measured grid still has side-by-side fields at 390px. |

## Rendered coverage

| Screen family | Role fixtures | Rendered tabs/steps | Language / widths |
|---|---|---|---|
| Add Contact | admin | initial | EN / TH; 1440 / 1024 / 390 (successful cases only) |
| Advisor Edit information | admin, advisor, control | about, address, admin, documents, initial, logo, services, team | EN / TH; 1440 / 1024 / 390 (successful cases only) |
| Advisor setup wizard | advisor | initial | EN / TH; 1440 / 1024 / 390 (successful cases only) |
| Shared Browse search/filter header | advisor, buyer, control, seller | initial | EN / TH; 1440 / 1024 / 390 (successful cases only) |
| Sign-up / + Add business questions | advisor, buyer, seller | about, initial, logo, sector, type | EN / TH; 1440 / 1024 / 390 (successful cases only) |
| Businesses Wanted fields | buyer, control | initial | EN / TH; 1440 / 1024 / 390 (successful cases only) |
| Buyer Edit information | buyer, control | about, address, industries, initial, media | EN / TH; 1440 / 1024 / 390 (successful cases only) |
| Admin Investor edit | admin | about, address, industries, initial, media | EN / TH; 1440 / 1024 / 390 (successful cases only) |
| Buyer setup wizard | buyer | aum, deals, listing, name, photos, rev, review, role, sectors, team, ticket, type, web | EN / TH; 1440 / 1024 / 390 (successful cases only) |
| Admin company information correction | admin | initial | EN / TH; 1440 / 1024 / 390 (successful cases only) |
| Sign-up / + Add registration confirmation | seller | initial | EN / TH; 1440 / 1024 / 390 (successful cases only) |
| Shared setup contact fields | seller | initial | EN / TH; 1440 / 1024 / 390 (successful cases only) |
| Send advisor enquiry | seller | initial | EN / TH; 1440 / 1024 / 390 (successful cases only) |
| Admin Enter data by hand | admin | company, tab-0, tab-1 | EN / TH; 1440 / 1024 / 390 (successful cases only) |
| Active NDA summary | seller | initial | EN / TH; 1440 / 1024 / 390 (successful cases only) |
| Sign-up / + Add not-found dialog | seller | initial | EN / TH; 1440 / 1024 / 390 (successful cases only) |
| Seller Edit information / creation | admin, control, seller | initial, private, public | EN / TH; 1440 / 1024 / 390 (successful cases only) |
| Seller setup wizard | seller | 0, 1, 10, 11, 12, 13, 2, 3, 4, 5, 6, 7, 8, 9 | EN / TH; 1440 / 1024 / 390 (successful cases only) |
| Share business | seller | initial | EN / TH; 1440 / 1024 / 390 (successful cases only) |
| Control Edit team contact | control | initial | EN / TH; 1440 / 1024 / 390 (successful cases only) |
| Control Add team member | control | initial | EN / TH; 1440 / 1024 / 390 (successful cases only) |
| Admin Tenant dialog | admin | initial | EN / TH; 1440 / 1024 / 390 (successful cases only) |
| Sign-up / + Add unavailable dialog | seller | initial | EN / TH; 1440 / 1024 / 390 (successful cases only) |
| Admin Edit user access | admin | initial | EN / TH; 1440 / 1024 / 390 (successful cases only) |
| Admin Invite user | admin | initial, invite | EN / TH; 1440 / 1024 / 390 (successful cases only) |

“Initial” means the original component’s initial visible state. It is not evidence that every conditional row was opened. Buyer Admin rendering uses the actual directory form; seller rendering uses the create/edit form without a persisted startup record. Control fixtures set only the role flags consumed by the tested form: the real View as switcher and navigation were not exercised. Shared components are evidence for their rendered layout, not a complete pass for every host.

## Attempted renders that could not be measured

| Screen / tab | Role | Failure |
|---|---|---|
| Send LOI / initial | buyer | Something went wrong! Hide Error Cannot read properties of undefined (reading 'short') |

## Screens not fully checked, and why

| Scope | Missing check and reason |
|---|---|
| Sign-up | Role picker, account details, password and email-confirmation screens were not rendered as a complete flow. The live route binds access-gate, auth and server-held registration state; reproducing all branches requires a dedicated stateful mock host. Shared business steps and several registration dialogs were checked. |
| + Add / Control View as | Shared question bodies were checked. Parent + Add overlays, returned company snapshots and the actual persona switcher were not rendered; they require coordinated session/authorised-list fixtures. |
| Seller setup | Only successfully rendered steps listed above were measured. Website enrichment, upload states, invalid-save errors and a persisted-profile Review & complete host were not exercised. No completion or save was attempted. |
| Buyer setup | All 13 corporate wizard steps, including Review, rendered successfully after the mock descriptions were completed. Individual and representative wizard variations, enrichment completion and full persisted Review & complete were not independently rendered. Successfully retried corporate steps supersede the initial incomplete-mock attempt. Buyer editor relationship variants were checked separately. |
| Advisor setup | Initial question only; later steps and enrichment/completion require a dedicated valid saved-progress fixture and more conditional-state coverage. Shared advisor editor tabs and contact fields were checked separately. |
| Edit information | Existing-record locked/unlocked permutations, every source badge, secondary fee modes, selected licence issuers, upload previews and all validation-error states were not exhaustively rendered. Seller public listing tabs and saved-profile hosts are not certified by the create-form measurements. |
| My Company panels | Seller, buyer, advisor and Control panels consume distinct authorised organisation/list/detail DTOs. None was rendered as a full panel; using live organisations was prohibited. |
| Deal dialogs | Active NDA summary, Send LOI, advisor enquiry and business sharing were attempted. Approval/revision branches, Share report, Order, Ask the seller to share, visits, withdrawal and invitation signing were not fully mocked. |
| Admin Approvals / Paid reports / Plans | Full review panels, Paid reports side panel and Admin view, Plans editor and publishing review depend on substantial nested records and query state. No live record was read; they remain unmeasured. Company information correction, manual entry and user dialogs are listed individually above. |
| Admin directories | Buyer directory form was rendered. Seller/advisor forms were rendered with mock/empty record props, not all directory list/detail hosts. Search, selection, owner, tenant and management permutations were not exhaustively opened. |
| Filters and search bars | Shared Browse header was attempted. Actual Browse, Watchlist, Pipeline, Businesses Wanted and Admin list bars with their full host layout were not independently rendered. Intentional tab/list horizontal scrollers were excluded from overflow defects. |
| Other forms | The source inventory below lists remaining files. A source inspection is not a pixel measurement; none of the unmeasured entries is a pass. |

## Other form/control source inventory

The following inventoried files are **not certified as complete screen audits**. Some are shared controls that were reached through the rendered forms, not standalone screens. Their untested hosts or conditional states remain unverified; rendering every host safely would require dedicated mock DTOs, permission providers, router state or query fixtures.

- `src/components/`: `user-preferences.tsx`.
- `src/components/access-gate/`: `access-gate.tsx`.
- `src/components/advisor/`: `advisor-firm-fields.tsx`, `advisor-licence-field.tsx`, `advisor-my-company.tsx`, `advisor-review-page.tsx`.
- `src/components/advisor-browse/`: `browse-advisors.tsx`.
- `src/components/ai-agents/`: `schedule-section.tsx`.
- `src/components/analytics/`: `bits.tsx`.
- `src/components/approval/`: `review-company-dialog.tsx`.
- `src/components/approvals/`: `contact-requests.tsx`, `identity-review-panel.tsx`, `one-step-approvals.tsx`, `reg-admin-box.tsx`.
- `src/components/businesses-wanted/`: `bw-admin.tsx`, `bw-apply.tsx`, `bw-city.tsx`, `bw-page.tsx`, `bw-picture.tsx`, `bw-share.tsx`.
- `src/components/common/`: `business-address.tsx`, `business-type-question.tsx`, `company-name-fields.tsx`, `company-type-field.tsx`, `identity-lock.tsx`, `set-sector-picker.tsx`.
- `src/components/company-verification/`: `page.tsx`.
- `src/components/contacts/`: `admin-contacts-page.tsx`, `marketplace-contacts-page.tsx`.
- `src/components/deals/`: `deal-documents-card.tsx`, `deal-form.tsx`, `deal-ownership-card.tsx`, `share-dialog.tsx`.
- `src/components/entity-control/`: `control-toolbar.tsx`, `draft-control-tab.tsx`, `investor-control-tab.tsx`, `startup-control-tab.tsx`.
- `src/components/financials/`: `adjustments-tab.tsx`, `financial-report-view.tsx`, `financials-edit.tsx`, `peer-basis.tsx`, `valuation-summary.tsx`.
- `src/components/global-startups/`: `global-startup-form.tsx`, `import-global-startup-dialog.tsx`.
- `src/components/handover/`: `owner-check.tsx`, `ownership.tsx`.
- `src/components/hidden-profile/`: `bits.tsx`, `hidden-profile-editor.tsx`, `public-view-fields.tsx`, `seller-wording-field.tsx`.
- `src/components/intake/`: `create-tenant-ai-agent-dialog.tsx`.
- `src/components/investors/`: `company-size-field.tsx`, `investor-ownership-card.tsx`, `investor-users-card.tsx`.
- `src/components/marketplace/`: `buyer-invitations.tsx`, `buyer-verification.tsx`, `listing-panel.tsx`, `seller-invitations.tsx`, `sidebar-share.tsx`.
- `src/components/media/`: `entity-media-editor.tsx`.
- `src/components/messages/`: `messages-page.tsx`.
- `src/components/my-business/`: `buyer-description-editor.tsx`, `buyer-my-company.tsx`, `locked-report-page.tsx`, `report-share-ui.tsx`.
- `src/components/paid-reports/`: `paid-reports-page.tsx`.
- `src/components/peer-comparables/`: `column-filter.tsx`, `listed-companies-tab.tsx`, `listed-company-dialog.tsx`, `peer-sets-tab.tsx`, `tab-toolbar.tsx`.
- `src/components/pipeline/`: `advisor-bits.tsx`, `loi-review-dialog.tsx`, `nda-approval.tsx`, `post-loi-stages.tsx`, `withdraw-deal.tsx`, `workspace-page.tsx`.
- `src/components/plans/`: `report-prices-page.tsx`.
- `src/components/public-site/`: `contact-page.tsx`, `discovery-nda.tsx`, `discovery-page.tsx`.
- `src/components/relationships/`: `create-investor-dialog.tsx`, `create-startup-dialog.tsx`, `relationship-links-editor.tsx`.
- `src/components/reports/`: `advisor-approvals.tsx`, `approvals-report-tabs.tsx`, `approvals-split.tsx`, `buyer-profile-approvals.tsx`, `reports-hub.tsx`.
- `src/components/settings/`: `default-intake-form.tsx`.
- `src/components/shared/`: `browse-pagination.tsx`.
- `src/components/startups/`: `attachment-card.tsx`, `chip-input.tsx`, `compliance-fields.tsx`, `confirm-website-dialog.tsx`, `description-story-editor.tsx`, `founder-editor.tsx`, `founder-story-editor.tsx`, `licence-lists.tsx`, `media-uploader.tsx`, `seller-listing-questions.tsx`, `seller-website-fields.tsx`, `startup-detail-panel.tsx`, `startup-ownership-card.tsx`, `startup-users-card.tsx`.
- `src/components/ui/`: `editable-url-field.tsx`, `form.tsx`, `input.tsx`, `sidebar.tsx`, `suggest-combobox.tsx`, `textarea.tsx`.
- `src/components/view-switcher/`: `view-as-switcher.tsx`.
- `src/routes/`: `accept-invite.tsx`, `forgot-password.tsx`, `handover.$token.tsx`, `login.tsx`, `reset-password.tsx`, `signup.tsx`.
- `src/routes/_authenticated/`: `advisors.index.tsx`, `approvals.buyers.$id.tsx`, `approvals.listings.$id.tsx`, `connections.tsx`, `contacts.quick-add.tsx`, `deals.$id.index.tsx`, `deals.index.tsx`, `email-alerts.tsx`, `global-startups.browse.tsx`, `global-startups.index.tsx`, `industry-map.tsx`, `investors.$id.index.tsx`, `investors.$id.portfolio.tsx`, `investors.index.tsx`, `investors.investor-images.tsx`, `my-page.tsx`, `my-startups.index.tsx`, `peer-comparables.tsx`, `shared-deals.index.tsx`, `startups.$id.index.tsx`, `startups.$id.investors.tsx`, `startups.index.tsx`, `startups.sector-images.tsx`, `tenants.tsx`.
- `src/routes/_authenticated/admin/`: `access-codes.tsx`, `analytics.tsx`, `plans.tsx`.
- `src/routes/sp2-gateway/`: `index.tsx`.

## Shared parts that can cause several rows

- **Section wrapper and row alignment:** `src/components/common/edit-section.tsx:19–28` inserts an inner wrapper; `src/components/common/edit-info-popup.tsx:324–397` discovers the first label/control and groups fields by top. The buyer Classification mismatch occurs in ordinary, Control and Admin buyer forms. Other caller forms include seller editing, advisor editing/review, addresses and bilingual company-name fields; those callers are not automatically confirmed defective.
- **Read-only URL discovery:** `src/components/ui/editable-url-field.tsx:93–130` switches from input to link-plus-pencil. `src/components/my-business/buyer-investor-edit.tsx:612` includes a hidden website anchor input. The row aligner can discover that instead of the visible URL box. Buyer and seller URL rows share this control; the reported 55px LinkedIn offset remains unconfirmed.
- **Label sizing and optional/source tags:** `src/components/ui/label.tsx:9–21`, `src/components/setup/contact-person-fields.tsx:24–48`, and advisor field labels are reused across editors and setup. Tests did not exhaustively isolate every tag/error permutation; no broad fix is recommended from unmeasured states.
- **Fixed manual record label grid:** `src/components/financials/company-info-editor.tsx:23–26` is one template for many registration-record rows. Any confirmed non-stacking findings from that template can be addressed together rather than separately by field.
- **Shared popup field sizes:** `src/styles.css:549–551` forces native and combobox field heights in Edit information. Differences outside that popup, or inside composite controls, require host-specific measurement before changing this rule.

## Code checks and preservation

- **Existing alignment regression tests:** PASS — 4 of 4 existing field-row alignment tests.
- **Automatic lint check:** INCOMPLETE — attempted once after adding the report; the 60-second command limit was reached without a completed lint result. This is not a pass.
- **TypeScript:** NOT VERIFIED — no platform TypeScript/build result was available. Manual TypeScript checks are platform-restricted; no application source changed.
- **Files changed:** only `docs/field-alignment-audit.md`; the requested downloadable copy is `/mnt/documents/field-alignment-audit.md`. Temporary viewers, mocks, scripts, measurements and font copies are outside the project under `/tmp/browser/field-audit/`. No application source, database, records or settings were changed; nothing was fixed.

## Limits of this result

This report records confirmed measurements and explicit gaps, not a claim that every PitchSnack form is aligned. Error/source-tag/selected-value/locked-record combinations and every role-specific host remain incompletely covered. The historical 22px and 55px observations are not substituted for current measured values. No screenshot comparison was used. All pixel values are CSS pixels from headless Chromium.

