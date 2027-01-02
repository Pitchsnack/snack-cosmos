# Extract before publishing and instant report orders
- [x] Shared publishing boxes, extraction completion/retry, and server bypass check on every publication path.
- [x] Control Admin No company data tab, number checks, shared-number removal and buyer company generation.
- [x] Approved additive migration: report runs, automatic delivery and three order-function checks; no backfill or current-record changes.
- [x] Automatic generation/delivery/opening, pending/unavailable report presentation and removal of Authorise actions.
- [x] Add rule/handler/SQL tests and run TypeScript/code checks without packages, sign-in, browser or screenshots.

- Verification: 384 targeted tests pass: publication/order SQL and rules 95, report handlers 21, report redesign 123, one-buyer 28, verification offers 49, approval handlers 7, register UI 14, extraction queue 21, Pipeline summaries 26. Automatic TypeScript/build and new-file/edited-line lint and whitespace checks pass. No packages, sign-in, browser checks, screenshots, extraction, backfill or manual changes to current records/orders. Approved migrations 0194–0197 are applied. No company data has 17 eligible companies rather than 18 because INV-1033 is Individual Investor. Three older unmounted review components are retained; directly reachable legacy listing/buyer review pages remain checked. Existing full-file lint and unchanged financial viewer year/fact differences are outside this edit.

# Larger report chart and text sizing
- [x] Correct expanded chart geometry and apply one bounded report-body factor while preserving normal hosts, tabs, header and PDF.
- [x] Add resize, sizing, normal-view and chart-shape regressions; run code checks without browser/sign-in/screenshots.
- [x] Report chart inventory, cause, changes, results and visual verification limits.
- Verification: 199 checks passed (123 shared report including 39 new sizing checks, 27 one-buyer and 49 verification). Automatic TypeScript/build, focused/new-file and edited-line lint, scoped formatting and whitespace checks pass. Geometry/DOM coverage includes 1920/1440/1280/1024/390, EN/TH and light/dark inputs, resize, normal fitting, fixed tabs/header, circular SVG and print switching. This is not rendered visual coverage: no sign-in, browser checks, screenshots or database/package changes. Owner must check actual clipping/overlap, every report/theme/viewport and PDF appearance.

# Control My Company client footer
- [x] Move assigned client labels to the open header and removal to its existing menu; retain unassigned Assign and black-card crowns across all tabs/views.
- [x] Run TypeScript, automatic code checks and relevant regressions without sign-in/browser/screenshots; save and report.
- Verification: Control 235 passed/1 existing opt-in skipped; My Company 126 passed; crowns 18 passed. Automatic TypeScript/build, new-file and edited-line lint, and whitespace checks pass. All three tabs already have menus in open Profiles/Split and Grid/List profiles, including drafts; no new menu required. No browser checks/sign-in/screenshots, database or access changes.

# Hidden Split card scrollbars
- [x] Read the brief and measure accessible Control and Admin Split layouts before editing.
- [x] Apply one shared hidden card scrollbar with focusable columns, card-width tracks, 16px gaps and exterior shadow clearance; preserve panel styles, card sizes and narrow layouts.
- [x] Run rendered before/after, keyboard/wheel, size-lock and code checks; report inaccessible pages and remaining limits.
- Verification: Control 229 passed/1 skipped; My Company 126 passed; Browse pagination/parity 264 passed; card actions 141 passed; rendered shared sizes 18 passed, Control columns 9 passed, scrolling fixture 12 passed plus dark/mobile. Main Browse/watchlist and Control Seller grouped/ungrouped, Control Buyer/Advisor Split/Profiles, Businesses Wanted and three Admin directories measured at 1280/1440/1669 in EN/TH. Tenant owner My Company cannot be opened without an available tenant workspace; physical touch, Firefox/Safari and per-page dark-mode checks remain unverified. No database/data/access changes.

# Locked shared card size
- [ ] Measure every shared-card page and view before and after at 1280, 1440 and 1669px in English and Thai; tenant My Company still needs a tenant session.
- [x] Move the shared closed/tabbed heights and Split/Profiles width into one shared stylesheet; leave Public Discovery's different Grid columns unchanged and report them.
- [x] Add rendered size-lock checks for card variants, tabs, selection, grouping and one-card rows; run the code checks and commit.
- Verification: 102 non-tenant before/after measurements; closed cards 452px, tabbed wrappers 512px and Split/Profiles cards 375px. Grid remains equal-width with three cards per desktop row; Public Discovery keeps 360px English / 358.75px Thai Grid columns and 375px Split cards (its separate action row is not a tab row). Tenant My Company pages were not opened because this session has no tenant workspace. The broader suite still has two unrelated pre-existing failures: saved-workspace server-function ID and the old Control 14px-padding assertion.

# Control black-card crown and no-client wording
- [x] Control-only black-card client actions use the 34px crown pill; full pills remain elsewhere, and client-name tags use the specified dark colours without changing their box height.
- [x] Remove the no-client tag from Control cards, use the freed description space, and change Control wording to “No client” / “ไม่มีลูกค้า” without changing grouping, access or saved data.
- [x] Lock Control closed cards at 452px, folder tabs at 60px and Split/Profiles cards at 375px while preserving the shared 416px column.
- Verification: Control suite 228 passed, 1 skipped, with one unrelated saved-workspace failure; pill suite 18 passed; English/Thai Grid, Split and Profiles rendered checks pass at 1280, 1440 and 1669px; column lock passes. Two older rendered scripts retain unrelated stale assertions (buyer-panel tab count and advisor card/box width).

# Speed step 2: safe client picking, then speed
- [x] Part 1 (safety, saved separately): every Marketplace request names its own Client and Team member; the server checks it before every handler and answers for it or refuses; late answers for an older pick are dropped. No database change.
- [x] Part 2 (speed): page released after the save without waiting for the full client list; menu/alert readers after the page or 5 s; each pick kept aside for 30 s and dropped on any action; page rebuilt on every pick.
- Not checked in a browser (no sign-in allowed): on-screen speed and the request headers at runtime remain for the owner's check. Workspace picker unchanged: requests do not name their workspace. One older unrelated check (profile box logo) fails as before.

# Speed step 1
- [x] Remove Overview opening invalidation and deduplicate return refresh.
- [x] Visible-only 15-second menu unread count with batched exact totals.
- [x] Batch NDA history, delivered reports and client unread membership; preserve verification_owner if no equivalent batch exists.
- [x] Correct Overview timing click without running the timing/browser test.
- [x] Run regression and automatic code checks; report static before/after request counts and exceptions.

- Verification: 166 regressions pass; automatic TypeScript/build, new-file and edited-line lint, formatting and diff checks pass. No sign-in, browser/timing execution, screenshots, schema, package or presentation changes. verification_owner remains the existing single-company permission RPC; a bulk equivalent needs Rita’s approval.

# Manual Client / Team / menu timing test
- [x] Save opt-in Python Playwright test outside automatic checks; no app-code or package changes.
- [x] Run no-sign-in preflight: Chromium 159.0.8154.112; stopped before opening the app because no sandbox session exists.
- [x] One-run permission received; original selections confirmed: Control workspace, All clients, Everyone, Buyer. Picker inspection finds one named client and no named team members; three-client/two-member/fast-two-client cases are unavailable without creating data.
- [x] Collected 18 Client timings at 1440×900: My Company, All deals and Messages (one client and All clients, three rounds). The run stopped on My reports because the test matched two main elements; fixed the saved locator and failure classification. Original selections restored onscreen; read-only query confirms Control/all clients/everyone saved. Temporary sandbox session absent.
- [ ] My reports, Team, menu, role-tab and Marketplace/Admin timings remain unmeasured. A fresh one-run session permission is pending; the discarded session will not be reused. Three-client/two-member/fast-two-client coverage remains unavailable without creating data.

# Client and Team member picker responsiveness
- [x] Lightweight same-rule choice validation and immediate latest-wins picker update.
- [x] Clear previous-client data and gate page actions during background refresh.
- [x] 314 regressions pass (25 new), one existing opt-in skipped; TypeScript/build, focused lint/format and edited-line sidebar checks pass. Workspace picker read-only review: separate membership/role checks and saved context, optimistic label, background refresh; unchanged. No sign-in/browser/screenshots, schema/package/width changes or publishing.

# iPad pop-up rotation and fit
- [x] Stable page tree and Favourites verification host.
- [x] Safe vertical constraints, fixed controls and scrolling bodies.
- [x] 286 regressions pass; Chromium actual-component fixtures preserve tabs/scroll across 960px/1100px, fit header/footer at 768×1024 and 1024×768, and preserve all measured window widths. Checkout retains its payment tab. TypeScript/build and focused new-code checks pass. No real iPad Safari or signed-in full-page check; no packages/data/access changes.

# Tier 1 tabs, crowns and sealed Exclusive view (Dec 31)
- [x] Crown footer/header pills, scoped gold active tabs, bilingual sealed buyer body with existing interest flow; preserve sizes and authorised owner/NDA views.
- [x] 390 tests pass, one existing opt-in skipped; TypeScript/build and new-code checks pass. No packages, stored data, access rules or sizes changed. No sign-in/browser checks/screenshots; not published.

# Tier 1 card and buyer listing pop-up (Dec 31)
- [x] Part A: same-size gold Crown for Required NDA; previous gold accents and Control selection preserved.
- [x] Part B: scoped public listing pop-up design across Browse, Favourites and NDA Invitations; stored founding/size, own public checks and existing actions; no width/size or access changes.
- [x] 223 tests pass (50 eligibility/stored-values/pop-up/access, 7 pill/crown, 141 card interactions, 3 dismissal, 22 Browse privacy); TypeScript/build and new-code lint/format/diff checks pass. Inherited lint findings did not increase.
- Verification limit: no sign-in, browser checks or screenshots; appearance remains unverified in-browser. No packages, stored records or schema changed; not published.

# Eligibility review by PitchSnack (Dec 31)
- [x] Database: on/off per managed business (Control only, audited), criteria per client, expressions of interest, review chat; no direct access for sellers or buyers.
- [x] Control My Company: ⋮ menu item with On/Off, two pop-ups, card pill + SEALED, group bar pill and Eligibility criteria.
- [x] Buyer: pill + SEALED on listings, Express interest replaces Request NDA (Connect invitations skip it), eligible / not eligible pop-ups, amber tag.
- [x] NDA Invitations: Control's mixed Waiting for you with Show chips, Review pop-ups, Pending response; client pill + note; buyer status rows; three bell + email messages; chat (also in Control's Messages).
- [x] 34 new tests (who may turn it on, what sellers and buyers receive, rules, deadline); 285 Control, 455 Browse, 187 Pipeline, 61 Messages and 119 My Company/Marketplace regressions pass; 6 Pipeline single-deal read tests, 1 seller setup test and the architecture count baseline fail in code this request did not touch. TypeScript clean.
- Not checked in a browser: no sign-in was used, so the screens are unverified by eye.
- Choices made: listing name sits under the buyer name (confirmed); the card still opens the listing and Express interest is its button; the pill sits on the cover under the status row; Thai beyond the brief's table is drafted; Public Discovery shows a message pointing to Browse listings for these listings.
- Not built: a profile picker for Control acting for several buyer profiles (uses the main one); Chat with PitchSnack on a passed buyer's row.

# December 30 loading and tablet controls
- [x] Control My Company: fast authorized inventory, optional counts/contacts/pictures, selected details independent of other cards; preserved layout/access and cached cards.
- [x] My reports: lightweight company picker, parallel ownership reads, report metadata/quotes overlapped with six-slot request-local pool; open report retains its separate loading state.
- [x] Tablet Expand remains outside deferred content for all seven available reports; second table buttons, phones, desktop and Admin preserved.
- [x] 291 regressions pass (159 Control, 84 report/tablet, 27 report hosts, 21 server/read-pool); one pre-existing opt-in skipped. Automatic TypeScript/build, focused lint, changed-line server lint, formatting and diff checks pass. Existing lint findings outside edited lines and one report hook warning remain.
- Verification limit: no sign-in, browser checks or screenshots; actual end-to-end timings and the two-second target remain unmeasured. No package/database changes or publication.

# Desktop reports redesign (Dec 30)
- [x] Full-size desktop reports, compact sticky seller list and inline request actions; preserve tablet/narrow/Admin layout.
- [x] Shared verification redesign and latest-year table scrolling with cues.
- [x] 107 report regressions pass (15 new); automatic TypeScript/build, focused ESLint (one inherited warning), formatting and whitespace checks pass. No sign-in/browser checks/screenshots or database/package changes. Read-only stored-fact audit: 5 of 13 company-info rows lack English names; none lack Thai name, number, status or capital. Inherited formatting in company-profile-card remains untouched; its only edit is a scope marker.

# My Company panel headers (Dec 29)
- [x] Update role headers, preserve lower content/status pills and remove seller Directory box without data changes. Advisor right panel has no card/cover; no new card or Live pill inserted.
- [x] 11 new header/status/publication tests plus existing suites: 123 My Company/deal-client and 134 Control pass, one existing opt-in skipped. Automatic TypeScript/build, new-file lint, focused formatting and diff checks pass. Nine pre-existing buyer lint errors and seven existing warnings remain unchanged; no sign-in, browser checks, screenshots, data or package changes.

# Report sharing download wording (Dec 29)
- [x] Remove controls, display fields and permission wording; leave stored settings and sharing access unchanged.
- [x] 92 report/sharing regressions pass; automatic TypeScript/build and focused code/format/diff checks pass (four existing lint warnings). No sign-in, browser checks, screenshots, database or package changes.

# Admin-only report PDF buttons (Dec 29)
- [x] Remove marketplace PDF actions and align report headers; preserve Admin and printing/sharing.
- [x] 84 report tests pass; automatic TypeScript/build, focused ESLint (no errors), formatting and diff checks pass. Existing lint warnings remain. No sign-in, browser checks, screenshots, database or package changes.

# Desktop whole-table Expand (Dec 29)
- [x] Window-wide desktop Expand and first-fitting statement layouts, preserving tablets/Admin/PDF.
- [x] 71 tests pass (10 desktop, 17 tablet, 21 financial rules, 23 seller deal reports); automatic TypeScript/build, focused ESLint, Prettier and diff checks pass. No sign-in, app browser checks or screenshots; actual live-data scales remain unmeasured as requested.

# Touch tablet reports (Dec 29)
- [x] Touch-only list, compact statements, control taps, synchronized second Expand and fullscreen statements; preserved desktop/phone/Admin/PDF.
- [x] 61 report tests pass (17 tablet, 21 existing financial rules, 23 seller deal report tests). Automatic TypeScript/build, formatting and diff checks pass; lint has no errors and one existing effect-dependency warning. Only the attached reference was opened; no sign-in, app browser checks or screenshots.

# Statement table year lines (Dec 29)
- [x] Apply shared year/pair borders, alternating displayed-year bands, paired spacing and dark-theme colors without changing figures or other report controls.
- [x] 21 existing report regressions pass; automatic TypeScript/build, focused ESLint, formatting and diff checks pass. Shared Income/Position/Cash Flow tables cover reports, Expand, Admin and standalone Financials; PDF controls print the same HTML, not a separate table. No sign-in, app browser checks or screenshots.

# Control standard two-column layout
- [x] Share stable Seller/Buyer/Advisor headers and two-column presentation, preserving owners and actions.
- [x] 404 regressions pass (129 Control, 112 My Company, 141 card click, 22 privacy), one opt-in skipped. Build/TypeScript and focused code checks pass. Nine real 1280px layouts plus Buyer Grid popup verified; Seller name widths 272/432/528px at 1280/1440/1669px, grouped 246px, aligned tops, synchronized tabs and independent scrolling.
- [x] Deliver 16 real-data screenshots in a self-contained Files gallery; no profile/database/package changes.

# Standard Control panel tabs in every sort
- [x] Show inside-box Listing/Exclusive tabs in grouped Profiles and Split on Seller/Buyer/Advisor; synchronize with card tabs, preserve full-width bars, scrolling and private contacts.
- [x] 397 tests pass, one opt-in skipped; TypeScript/build, focused ESLint/Prettier and diff checks pass. All six real grouped pages checked for inside-box tabs, two-way card synchronization, aligned columns and private contacts; no records or packages changed.

# Control profile panel tabs inside the white box
- [x] Share Seller-style tabs inside Buyer/Advisor cards; stable Buyer header, no outer Advisor label.
- [x] 397 regressions pass (122 Control, 112 My Company, 141 card-click, 22 privacy), one opt-in test skipped. Real 1280px Profiles/Buyer view switching/Grid pop-ups/ungrouped and grouped Split checked; gallery delivered. Build/TypeScript and focused lint/diff checks pass; no records or packages changed.

# Control portfolio assignment confirmation (Dec 29)
- [x] Add pick/review/Completed/assign-more/removal and Undo all with existing audited operations.
- [x] Cover English/Thai, retries, clear search and unchanged owner cards: 16 workflow tests; 102 Control, 112 owner/deal-group, 141 card-click and 22 privacy tests pass (377 total).
- [x] TypeScript/build, focused lint, formatting and diff checks pass. Live Control pick checked; isolated actual-component workflow screenshots delivered, no real portfolio changes. Full real-card before/after removal remains unverified to avoid changing existing portfolios.

# Control My Company Grid and Split visibility tabs (Dec 28)
- [x] Reuse shared seller/buyer cards and firm cards with independent per-profile Listing/Exclusive choices in every non-List view.
- [x] 361 regressions pass (86 Control, 112 My Company, 141 card-click, 22 privacy); TypeScript/build and focused code/diff checks pass. Nine 1280px screens and 768px wrapping checked; fresh screenshot collection delivered. No profile/package/wizard changes.

# Control My Company final mockup corrections (Dec 28)
- [x] Correct Control-only Add, name/ref picker, wrapping filters/title, full-width group rows, firm wording and selected tabs.
- [x] Restore shared Listing/Exclusive cards and details with first-profile selection; shared three-column Grid.
- [x] 358 tests pass: 83 Control, 112 My Company, 141 card-click, 22 privacy. TypeScript/build OK, code/diff checks clean. Nine 1280×1800 Control screenshots and 768px wrapping checked. Missing seller refs show No ID yet; unnamed ADV-1007 shows New firm profile; no record edits.

# Control My Company toolbar restoration
- [x] Restore original shared controls with Control-only mockup styling and current-tab profiles on /my-startups.
- [x] 356 tests pass (81 Control, 112 My Company, 141 card click, 22 privacy); TypeScript/build OK, focused code checks and diff checks clean. Fresh 1280px Control Seller/Buyer/Advisor screenshots checked; navy Profiles/Grid and Acme Seller → Buyer exercised. Screenshot checks temporarily selected Control then restored Acme.
- [x] Normal seller screenshot excluded by Dan; completed Control screenshots delivered without requiring a reference file.

# Control My Company reference correction (Dec 27)
- [x] Match the two toolbar rows, amber warning, group headers and card footer without changing records.
- [x] Verify 27 tab/layout/width combinations; Acme Buyer is empty, Seller/Advisor cards checked. 352 regressions pass using dedicated configurations; final Control 77 pass. Seller Grid/Split screenshots captured. Acme saved by Dan workspace event at 17:45:12 UTC; no workspace/data changes. Mobile filters scroll horizontally; client/Other groups lack live data and are component-tested.

# Control workspace switcher (Dec 27)
- [x] Reset only Dan to Platform Control with one audit entry.
- [x] Immediate selection/close, failure message and authoritative saved label without membership.
- [x] Header refresh listener and 73 passing Control tests, TypeScript/build and edited-line code checks; no sign-in or screen check.

# Control workspace clients (approved Dec 26)
- [x] Confirm the advisor setup preview remains removed and add a regression check (Dan, Dec 27).
- [x] Protected profile-root links, saved choices, atomic audit/lead changes and lifecycle guards.
- [x] Control-only header, counts, My Company grouping/assign/move/client card and unchanged wizard saves.
- [x] Shared server filtering, deal/Overview/Messages root groups, Team and counterparty contacts/identity.
- [x] Reset only Dan to Platform Control; tests, TypeScript/code checks and verification.

- Verification: 565 relevant tests passed, including real migration, privacy, retry, card, Messages, Team and wizard checks. TypeScript/build and focused new-code lint passed; no signed-in app screen check. The older frozen architecture baseline has 9 failures, reproduced on the pre-Control source; it was not changed or hidden.
- Existing profiles were not linked: 31 businesses, 6 investors, 2 advisor firms; Dan reset to Platform Control with one audit entry. Profile-publishing rules and packages stayed unchanged.

# Messages: real names, Group by client, Archive (Dec 24)
- [x] Deal chats show client + reference instead of the code name; Group by Status | Client; per-person Archive with Archived view, unarchive on new message and automatic reasons. 51 list, 10 archive (database + server), 62 Overview, 38 Messages and 5 access/draft tests pass; build OK. Not checked on screen.
- [ ] Waiting on Dan: automatic archive runs when the chat list loads rather than as a nightly job; confirm or ask for the job.
- [ ] Not done: tidy the code-check findings added to the Messages page (323 → 378) and its server file (92 → 100), mostly line-length formatting.

- [x] Messages: safe desktop load selection, phone no selection, named-thread links and shared header/row RolePill; 30 focused, 62 Overview and 38 Messages tests pass; build and focused code checks pass. Existing Messages-page lint findings remain. No sign-in or screen check.
- [x] Messages: Unread · Read · No messages yet groups, unread row look, role pill, empty-chat state and PitchSnack help hat button with bubble and pop-up; 20 new tests, 62 Overview and 43 Messages regressions pass. Not checked on screen.
# Overview chat and empty By client (Dec 24)
- [x] Open p:/a:/c:/e: chat rows in the shared Messages pop-up; preserve thread summaries, reading and explicit Messages links.
- [x] Keep the empty By client heading with the bilingual No views yet line.
- [x] Pass 62 Overview tests (including real non-deal Chat), 40 Messages/contact/draft regressions and 3 message-thread access tests; TypeScript/build and changed-code checks pass. Shared Messages lint remains inherited, with fewer findings. No sign-in, browser check, data or package change.

# Three test-account sign-up emails (Dec 21)
- [x] Diagnose missing buyer11, seller11 and advisor11 codes: all three auth accounts were confirmed immediately on Dec 20; no confirmation_sent_at or managed delivery event; recipients are not suppressed and sender setup is active.
- [x] Correct the earlier request for codes: the sign-up screen still renders the email-code step for an immediate session while starting the company check; no auth settings, accounts, packages or application code changed.
- [ ] Full buyer/seller/advisor setup walkthroughs remain unverified; prior temporary browser sessions are no longer present, so resuming requires authenticated test-account sessions, not sign-up codes.

# Browse List Sector and Pipeline action colour (Dec 18)
- [x] Put Sector in Browse listings List's own two-line column and remove sector/deal type from line 2/the figure columns.
- [x] Make every in-scope Open in Pipeline action light green while preserving Connect and NDA-requested styles.
- [x] Pass 264 Browse/shared, 56 My Company, 71 card-click, 3 popup-dismissal and 19 privacy tests; TypeScript and changed-line code checks pass without sign-ins, screen checks or package updates.

# All deals and watchlist search toolbar (Dec 13)
- [x] Add shared bilingual search/stage/sort/view toolbar, authorised visible-text search, highlights and URL history.
- [x] Keep existing cards/tabs, use List 10 and Grid 12 paging; 45 search/paging, 25 Pipeline and 23 report regressions pass.
- [x] Verify Control seller/buyer All deals/watchlist, search, stage counts, clear/Escape, Back/refresh, and EN/TH 1440/1024/390 layouts with 40px controls and no overflow/runtime errors. Six requested screenshots delivered; other accounts/tenant/View as permutations were not signed into independently.

# Pipeline Reports — Option B (Dec 13)
- [x] Remove Reports from Pipeline tabs/submenus and move buyer Compare reports to All deals.
- [x] Restore seller Tools › My reports and redirect the old Reports address with its deal selection preserved.
- [x] 75 focused Pipeline/report tests pass; signed-in old-address redirect, four tabs, seller Tools link and seven loaded report rows verified. Desktop/390px checks show no page overflow or runtime errors. Buyer Compare reports correctly stays disabled with one shared financial report; its enabled opening/selection/closing path passes the component test, not a live two-report check.

# Seller menu: My reports row removed (Dec 13)
- [x] Remove only the sidebar row for My reports from the seller menu; keep the /my-reports route, its legacy redirects, notification and email links, and the Pipeline › Reports link untouched.
- [x] Verify live in the seller view that the TOOLS heading and the row are gone from the desktop sidebar and the phone drawer, and that /my-reports still opens; 22 reports tests pass, TypeScript clean, build OK.

# Deal timeline label alignment (Dec 13)
- [x] Centre all four EN/TH labels on their existing dots with 12px slots and two-line wrapping; contain them inside the green box with 16px edge clearance.
- [x] Verify the real seller List, opened Grid and direct-deal rendering in English and Thai at 1440, 1024 and 390px: 0.008px maximum dot offset, 12px label gaps, 16px band edges, no clipping/page overflow or browser errors; 24 focused tests pass and no deal data changed.

# Smaller deal-step pop-ups (Dec 13)
- [x] Reduce only the brief's shared pop-up dimensions to 300px with smaller titles, rows and buttons; keep wording, colours and actions unchanged.
- [x] Verify all four pop-ups in English and Thai at 1440px and 390px on the seller Lakeshore Capital card, including 16px phone clearance, exact dimensions and no clipping or page overflow.
- [x] Twenty-four focused regressions and automatic builds pass; seller Contact/Message screenshots delivered in English and Thai; no deal-data changes.

# Standard deal-step pop-ups (Dec 13)
- [x] Apply one 360px bilingual pop-up style to Contact, Message, Financial report and Visit company without changing their existing actions.
- [x] Show Contact list, consistent detail rows and a centred authorised Contacts link; preserve active-NDA privacy.
- [x] Twenty-four Pipeline and 42 Contacts/team tests pass; lint and automatic builds pass. Buyer/seller links, legacy redirect, all four EN/TH pop-ups and 390px 16px clearance verified live with no deal-data changes.

# Contact links and PitchSnack Contacts tab
- [x] Link deal contacts to authorized company rows with typed Contacts search.
- [x] Move the stored team contact into Marketplace/advisor/Admin Contacts and redirect the old page.
- [x] Update bilingual Team copy, run focused tests, and capture EN/TH screens.

# Team contacts, members and client leads (Dec 13)
- [x] Add workspace-scoped team contact/member/client-lead records with server authorization and no invented people or assignments.
- [x] Build the bilingual Control Team page; leave advisor-firm UI out because current account flows do not let a firm own several clients.
- [x] Add seller/buyer Team contact navigation and pages using the stored Control contact.
- [x] Show managed-client lead/team work details only in approved active-NDA Contact pop-overs and Contacts; keep admin identities, Messages and Deal Support unchanged.
- [x] Add focused access, member/lead, contact/privacy, paging and Thai tests; run TypeScript and automatic checks without sign-ins, browser checks or screenshots.
- [x] 151 focused and related regression tests pass; TypeScript, new-file lint, diff checks and preview builds pass. The inherited pinned architecture reconciliation still fails against the current tree; no sign-ins, browser checks or screenshots.

# Six-step deal timeline and commercial discussion (Dec 12)
- [x] Replace the seven-step track with six display steps without changing stored steps; show the unnumbered discussion stage before any open LOI.
- [x] Add the bilingual Contact, Message, Financial report and Visit company band, private per-user done states, pop-overs and existing chat/report actions.
- [x] Add only the private Call/Visit action table; keep advisors, request cards, Details and ended-deal behavior within the brief.
- [x] 22 focused discussion/RLS tests, 6 scoped-read tests, 52 card/stage regressions and 22 report pop-up tests pass; TypeScript and diff checks pass. One unrelated inherited profile-logo test fails; no sign-ins, browser checks, screenshots or record edits.

# Seller Browse/Watchlist profile-specific NDA privacy (Dec 12)
- [x] Match statuses and private-data reads by investor_id; resolve historical account-only deals only to the primary profile.
- [x] Fifteen code-only privacy/status regressions and automatic preview checks pass; no record changes, sign-in or browser checks.

# Seller one-buyer Reports pop-up and route (Dec 9)
- [x] Open the seller deal-card Reports button in the existing report window without navigation, scoped to that deal's company and buyer on All deals and Deal watchlist in List/Grid and Grid details.
- [x] Show the deal listing/ref company line in all four seller one-buyer hosts and select a pending request, otherwise the first ready report, otherwise the first row; named reports still win.
- [x] Make `/my-reports/buyer/$pipelineId` render its own one-buyer page while `/my-reports` retains Tools › My reports; preserve buyer and Admin views, access rules and data.
- [x] Sixteen focused tests plus 83 existing report/Pipeline tests pass; TypeScript, automatic builds, new-file lint and diff checks pass, with inherited lint counts unchanged and architecture at 32 pass/9 existing failures. No sign-in, browser checks, screenshots or record changes.

# Browse subtitle counts and filter rows (Dec 7)
- [x] Move the live range/total into Browse investors, Browse advisors, every role watchlist and advisor Browse marketplace headers; retain the bottom paging bars and Browse listings' right-aligned filter count.
- [x] Group search beside filters with whole-group wrapping, remove duplicate standalone counts, and align Split panels with cards (including advisor role lines); leave Businesses Wanted unchanged.
- [x] 235 focused Browse tests and 23 Pipeline tests pass; changed-file lint is at or below baseline and automatic builds pass. Architecture remains at its inherited 32 pass/9 fail baseline. No sign-in, browser checks, screenshots, database or record changes.

# Browse paging (Dec 7)
- [x] Shared count/paging on investors, advisors, all role watchlists and Businesses Wanted; retain cards/access and excluded pages.
- [x] 115 new paging tests, 19 existing card/sort/Discovery regressions and 23 Pipeline paging tests pass. Automatic TypeScript/build and new-file lint pass; no increased findings on changed source. Architecture remains at its inherited 32 pass/9 fail baseline. No sign-in, browser checks, screenshots or data changes.

# Pipeline watchlist Grid and deal pages (Dec 7)
- [x] Share All deals Grid/List with watchlist and paginate both views with 12/24/48, URL pages, remembered size and bilingual controls; slice the existing authorised all-at-once cache, preserving total tab counts.
- [x] 23 paging/shared-card tests and 24 existing Pipeline regressions pass; automatic TypeScript/build and new/changed app-file lint pass. Existing card-test lint falls from 152 to 13 inherited findings; architecture retains 32 pass/9 existing failures. No data changes, sign-in, browser checks or screenshots.

# Company verification on every register save (Dec 6)
- [x] Every stored-data report run and register save makes canonical verification, including background jobs (migration 0168).
- [x] Paid reports includes completed canonical checks without changing report presentation or access.
- [x] PS-1052 verified from stored facts and its legacy verification stub marked generated; 61 focused tests pass, new tests lint clean, no added lint findings. Automatic build OK; architecture remains 32 pass/9 existing failures. No fetch, sign-in or browser checks.

# All-deals Grid follow-up (Dec 1)
- [x] Keep covers and Managed by consistent with Browse through every shared Pipeline cache reader.
- [x] Fit EN/TH Grid/List labels without squeezing, and align every Grid section at fixed heights.
- [x] Reuse the List timeline in compact size; add cover/cache and timeline parity tests.
- [x] 157 Pipeline tests plus 7 existing Bun tests pass; automatic preview builds pass. No sign-in, app browser checks, screenshots or data changes; only the supplied static reference was opened.

# Reliable DBD company checks (Dec 1)
- [x] Wait for rendered company details for up to 30 seconds; classify only DBD's explicit missing-company answer as not found.
- [x] Retry the background check up to three times, keep waiting checks to one try, and prevent unavailable results from consuming changes or limits.
- [x] Add bilingual unavailable alerts for sign-up and + Add, preserving existing found/not-found/request flows.
- [x] Record attempt number, duration and result; audit every historical not-found with one unsaved fixed check per number.
- [x] Reset only Rita's specified test seller check state, run focused tests and report changed files and observed timings without accounts or live sign-up tests.

# Pipeline logos and All deals Grid (Dec 1)
- [x] Sign active-NDA counterpart logos from `startup-media` in one batch, without transforms or raw paths, in deal lists and profile boxes.
- [x] Reuse a 114×52px logo/initials box across List, Grid, watchlist and History while preserving pending/ended privacy.
- [x] Add All-deals-only persistent Grid/List, compact progress cards with real covers and Managed by, and a shared-dialog full `TrackingCard` pop-up.
- [x] Add signing/privacy/Grid tests and run focused regressions, TypeScript and automatic checks without sign-in, browser checks, screenshots or record changes.

# Requests to PitchSnack (Dec 1)
- [x] Add Admin-only request notes and transactional status/note history without altering existing requests.
- [x] Share ENQ references, trimmed phone storage, team emails and bilingual set-up confirmations across sign-up and + Add; enforce the brief's four-per-hour set-up limit.
- [x] Add Approvals Requests queue, review actions and live counts; show the latest open + Add request on My Company.
- [x] Code-only verification: 68 new tests, 7 existing queue tests and 56 other regressions pass; three unchanged buyer-identity tests still assert the earlier optional Wants-to-buy rule. Preview build OK. Supplied reference opened; current five requests remain New (two set-up, three Contact), with zero notes/history events. No sign-ins, real requests or app-browser checks; detailed change report provided in Files.

# Approvals Published-as fallback (Nov 30)
- [x] Fall back to the listing's own published name when a Control-written code_name has no seller suggestion, so the Published as box opens filled in; the seller-suggested column still reads Not given.
- [x] Five fallback tests plus the existing one-step review and queue-column regressions pass; preview build OK. No data or record changes and no sign-in.

# Approvals obsolete-field fix (Nov 30)
- [x] Remove the nonexistent named_customers read; preserve records and all unrelated queries.
- [x] Remove the approved registered_name_th and team_size reads; retain registered_name and buyer people as the existing name/Team sources, without changing data.
- [x] Trace field history and audit 1,338 src select calls against generated types matching all 159 live public tables; leave remaining missing-column/table queries unchanged.
- [x] Seven handler tests pass, including all three populated queue branches and schema-checked reads; read-only live query checks return three waiting sellers and empty buyer/advisor queues. Preview build OK; no sign-in or live-screen check.

# Instant Pipeline choices (Nov 27)
- [x] Optimistically unlock, select and clear only the current deal; serialize row saves and preserve newer clicks during failures/refetches.
- [x] Re-read the authorized single deal through listPipeline's optional id filter and quietly refresh list/count queries; preserve other card actions, other pages and all save handlers.
- [x] 26 choice/read/control tests and 57 existing Pipeline regressions pass; automatic preview checks and diff checks pass. No sign-in, browser checks, screenshots or database writes; live behavior remains for Dan to check.

# My Company uses Browse cards and rows
- [x] Reuse each role's existing Browse adapter and shared card/row in Profiles, Grid, Split and List while preserving panels, tabs, selection, filters and ordering.
- [x] Add one owner presentation for status, no star/last login/other-user actions, centred Show more and unchanged Managed by; omit the firm cover pill because a 240×96px logo can intersect its 24px area.
- [x] Map latest saved draft values with Admin-published text taking precedence, switching to newly saved wording while live edits await review; no database or authorization changes.
- [x] Ten render/parity tests plus focused seller/buyer/advisor regressions pass; preview build OK. Live My Company editing, EN/TH overlap and viewport measurements were not run under Dan's no-sign-in rule.

# Tighter shared Browse cards
- [x] Reduced the shared figures box to 115px at a 294px top offset, expanded the name/description space to 156px with measured whole-line descriptions, and centred the existing bottom row while keeping every closed card 451px.
- [x] Preserved all adapters, cover content, actions and viewer-independent behavior; replaced Admin one-step custom previews with shared seller/buyer/advisor cards using existing authorised profile reads for exact figures and media without changing authorization.
- [x] Passed 29 focused tests, TypeScript/preview builds and geometry assertions for all 12 public seller cards at 1440/1024/390px in EN/TH; verified Show more/less and no horizontal overflow without signing in. Protected Browse, My Company, Contacts and Admin screens were not opened under Dan's no-sign-in rule.

# Seller Website-step button placement
- [x] Move only “No company website” from the website field row to immediately before Continue, retaining its wording, behavior and bordered 50px style with a 12px gap.
- [x] Let the website field use the vacated space while Check website remains beside it; preserve existing narrow-screen wrapping and all buyer/advisor/other-step behavior.
- [x] Four focused test files (30 tests), TypeScript and preview build pass. Sign-up and + Add My Business verified in EN/TH at 1440/390px with eight screenshots, 50px buttons, a 12px No-website/Continue gap, no horizontal overflow and working No-company-website behavior.
- [x] Used only a temporary seller account and synthetic drafts; no real company was confirmed. Deleted every draft named TEMP Seller Website Signup 20261124 and TEMP Seller Website Add 20261124, plus the temporary sign-up answers/app account records; verified zero remaining rows.

# Control-added buyer profiles after setup
- [x] Replace the completed extra-profile placeholder with the buyer's shared folder-tab card, PublicPanel/BuyerPrivatePanel, section editing and state footer; keep unfinished profiles on DraftCompanyPanel.
- [x] Pass the authorized investor id through registration, verification, pause/resume, review, decision and identity-check handlers; keep extra approval state in the existing investors.wizard.bp record without creating accounts or changing saved records.
- [x] Include submitted extras in Admin Approvals and approved live extras in Browse investors; share Listing/Exclusive selection between Profiles/Split cards and panels.
- [x] Code-only verification per Dan: focused storage/rule tests, related approval tests and TypeScript. No sign-in, browser checks, screenshots or database-record changes.

# Profile field-row alignment sweep
- [ ] Enumerate every seller, buyer and advisor side-by-side labelled field row in Edit information, Review & complete and Control/Admin hosts, including custom grids outside `CompactFields`.
- [ ] Measure custom rows at desktop widths in EN/TH, fix only rows that remain out of line, and preserve settled data, permissions and phone stacking.
- [ ] Re-run focused tests and live read-only checks; report every checked surface and any surface that could not be exercised.

# Buyer shared field-row alignment
- [x] Equalize label areas through the shared `CompactFields` grid while preserving each label's wording, wrapping, gaps, tags and required markers; exclude later hints/errors and retain the phone stack.
- [x] Route the Buyer Investment Mandate money row through the same grid and keep Region's existing 20px refresh button, 14px icon and re-detection handler unchanged.
- [x] Read-only Buyer Edit information checks at 1440/1024px: EN Fund's AUM/Average investment tops 795.03125px and Investor Classification/Company size/Region tops 512.75px; TH tops 802.53125px and 494.875px respectively; every row spread is 0px. Review & complete also passes with 0px spreads, and 390px EN/TH fields stack without overflow.
- [x] Control seller/advisor audit found no naturally misaligned shared-grid rows, so none changed. Four focused alignment tests plus four source-tag tests, TypeScript and preview build pass; no typing, saving, Continue, Auto Enrich or Region refresh actions were invoked. Four requested 1440px EN/TH screenshots delivered using pitchsnack+corporate@gmail.co.th.

# Remove every “Your answer” field tag
- [x] Suppress “Your answer” centrally in the shared Buyer and Advisor source-tag renderers, including Review & complete, Edit information and Admin/Control hosts, while preserving Auto Enrich, Company registry, DBD, language, optional and required labels.
- [x] Verified buyer Review & complete and Edit information in every EN/TH tab, seller Review and every editor tab in EN/TH, advisor Review (EN) and every Control/Admin editor tab in EN/TH; DBD, New, optional and language labels remain, with no horizontal overflow or saved-value changes. Used the named buyer login and Control per Dan's later choice; separate seller/advisor sign-ins were declined. Three correct 1440px English screenshots delivered; four focused tests, TypeScript and preview builds pass. Thai advisor Review was not reopened after its loading panel stalled, but every Thai advisor editor tab passed.

# Buyer Review & complete About Company alignment
- [x] Remove Review-only “Your answer” tags from the About Company identity fields and Investor Classification while preserving Auto Enrich and DBD indicators.
- [x] In the shared Buyer form, set the corporate first row to 200px / flexible / one-third with 22px non-wrapping labels, ellipsis protection and the existing gaps and phone stacking.
- [x] Read-only `test Coroporate` checks pass at 1440/1024px in EN/TH: every first-row input top is 546.75px, Year Founded is 200px, Registered Number and Region are 255.328px, every label is 22px and every DBD tag has one client rect. The 390px EN/TH rows stack without overflow; 31 focused tests, TypeScript and preview builds pass with no browser errors or saved profile changes. English/Thai screenshots delivered using pitchsnack+corporate@gmail.co.th.

# Buyer wizard Firm step
- [x] Remove only the first green company-record notice from the Buyer Firm step; preserve the DBD lock note and all field behavior.
- [x] Rename only this step's Firm name label to Company name / ชื่อบริษัท, widen Year founded to 200px, and keep both 22px label rows on one line with ellipsis protection.
- [x] Verified test Coroporate read-only at 1440/1024px in English and Thai: both input tops differ by 0px, Year founded is 200px, the gap is 14px, both label rows are 22px, Verified stays in line, and one DBD note remains; 390px stacks without overflow. Fourteen focused tests pass; English/Thai screenshots delivered using pitchsnack+corporate@gmail.co.th.

# Buyer Listing preview frame and one-language editing
- [x] Put the existing What sellers see caption and unchanged card in the specified light-blue frame on the Listing step and every Buyer Description & Mandate editor, with desktop alignment and the compact phone card inside.
- [x] Show one Listing language at a time: buyers follow the app language; Control/Admin reuse Texts in with EN/TH tags; the preview follows the selected language and both saved languages retain validation/translation.
- [x] Fourteen focused tests and TypeScript pass; Listing/Edit information verified at 1440 and 390px in English and Thai, including Control switching, 451.1875px desktop cards, compact 312px phone cards, no overflow, hidden-language Continue validation and cleanup of TEMP Buyer Listing Control 20261122. Screenshots delivered; the separate unfinished-Firm setup guard remains unchanged.

# Buyer firm, private descriptions, Listing step and NDA cards
- [x] Open every buyer wizard on its existing prefilled firm/company question; add the Listing step before Review with bilingual generated card texts and protected translations.
- [x] Store Website Short description privately for post-NDA cards, preserve public descriptions and existing buyer texts, and update private card titles/descriptions without changing fixed card height.
- [x] Make website reading produce distinct short/long texts, show the green line only for actual fills, and share precise empty/invalid Continue guidance across wizards.
- [x] Fifty-seven focused tests pass; existing counts: 25 in setup, 0 approved with empty public Description, 4 approved with empty published Wants to buy. Real Seller Browse/approved-NDA cards and a browser-only private-text/long-name fixture pass; buyer and seller closed cards are 451.188px with/without Wants to buy at 1440/1024/390 in EN/TH with no overflow. Screenshots delivered; TEMP Buyer Wizard PE 20261121 and TEMP Buyer Wizard Individual 20261121 deleted, with no other profiles removed.

# Buyer wizard Website Auto Enrich
- [x] Enable Website Continue for a valid URL with both descriptions empty so Auto Enrich can run; preserve required descriptions and failure behavior.
- [x] Start buyer website reading when Control's + Add company check is confirmed with a website, matching sign-up's welcome path.
- [x] Check the advisor Website step and fix only the same Continue/reader deadlock if present.
- [x] Twenty focused tests, TypeScript and preview build pass; live sign-up and Control + Add readable-site reads, Review Answer, unreadable-site blocking and advisor reads pass with before/after screenshots; all temporary profiles, checks, media and the test Control grant removed.

# Buyer and advisor + Add parity with sign-up
- [x] Make Control + Add Investor Profile save the same relation, types, company facts, sectors, logo and wizard markers as buyer sign-up through shared server code; Control-only extra profiles retain their confirmed per-profile storage.
- [x] Repair existing + Add buyer profiles from their held company check or official stored record: one Corporate profile repaired with official Year founded 2024 and missing skip markers; no unresolved profiles.
- [x] Compare advisor + Add Firm Profile with advisor sign-up; existing save fields and markers already matched, so no advisor application code changed.
- [x] Thirty-four focused tests plus 40 broader sign-up/buyer tests, three Bun advisor tests and TypeScript pass; live Website/Review comparisons match at 8/8 Corporate, 7/7 adviser, 6/6 Individual and 6/6 advisor. Four side-by-side screenshots delivered; all temporary profiles, checks and logo removed.

# Seller Description set sentences
- [ ] Replace automatic seller Description paragraphs with five bilingual editable sentence rows in wizard step 13 and Edit information › Listing Identity, reusing founder-story part styling and write-it-yourself mode.
- [ ] Populate parts from existing answers, omit incomplete lines from buyer text, preserve the 420-character limit and protected translations, and persist the parts server-side.
- [ ] Replace only automatically written existing Descriptions, preserve seller-written text, and report replaced/kept counts plus PS-1040 and PS-1006 buyer text.
- [ ] Add focused tests and verify Control/non-Control EN/TH flows, owner handover, incomplete lines, manual mode, translation marks, screenshots and no unrelated changes; remove any temporary test profiles.

# Automatic seller listing texts and tag fallbacks
- [x] Generate and save empty seller listing names, bilingual headlines and bilingual descriptions without overwriting seller text; preserve limits, identity checks and Admin approval.
- [x] Add Description to wizard step 13 and Review, remove seller Listing Identity auto-fill/Suggest controls, and synchronize untouched automatic translations.
- [x] Backfill eligible existing seller profiles: 35 listings changed; 24 names, 11 English/34 Thai headlines and 19 English/34 Thai descriptions filled; no unresolved rows.
- [x] Diagnose PS-1040 preview tags and add other-language tag fallbacks across preview, Browse, Split panels and Discovery.
- [ ] Focused tests, TypeScript and preview build pass; PS-1040's real English preview shows its Thai product/market tags and generated bilingual texts. Full new-profile Control/non-Control + Add EN/TH wizard walkthroughs and their screenshots remain unchecked; no temporary test profiles were created.

# Bilingual completion, wizard language routing and company-check repairs
- [ ] Count either-language values in seller, buyer and advisor completion; buyer's 30% item reads Wants to buy with its existing label and weight.
- [ ] Route setup wizard text/tags by typed language, preserve the other language and reopen saved values; backfill only misplaced text where the correct column is empty and report counts.
- [ ] Add buyer/advisor other-language description fallbacks across shared cards and panels.
- [ ] Save seller/advisor English registered names, correct the Legal name label, and keep checked sub-districts in No. and street; backfill qualifying existing records and report counts.
- [ ] Run focused tests and live test-account checks, capture PS-1040 completion and บริษัท เพ็ท มีโซ จำกัด Address screenshots, remove any temporary test profiles, and verify no unrelated behavior changed.

# Bilingual Highlights and registered-address postal codes
- [x] Detect each typed/generated Highlight's language, save it to that language, translate the other language, and preserve user-edited translations across seller wizard/Edit information paths for Control and non-Control; buyers/advisors retain their existing fields because they have no Highlights.
- [x] Mark untouched automatic translations bilingually, clear the mark on edit, and backfill one-language existing profiles: 16 listings/50 rows filled, no unresolved Highlight translations and no one-language sets remain.
- [x] Resolve missing Thai postal codes after sign-up/+ Add company confirmation; require only Postal code when no unique match exists and retain all other company-check behavior.
- [x] Add required red asterisks and bilingual missing-field explanations in Edit information › Address; filled 3 existing profiles. The 30 unresolved profiles have no usable sub-district/district address to match and remain listed in the authorised repair report.
- [x] Twenty-one focused language/translation/postal/setup tests, TypeScript and preview build pass; verified the example company's Listing Highlights and Address in English and Thai, including automatic-translation tags, 10220, red stars and exact missing-postcode messages.

# Founder story written from earlier answers
- [x] Compared the uploaded brief with both seller editing places; corrected the help placement, protected every company-name variant and website host, and kept answer-based year/sales blue and synchronized while typed parts stay unchanged.
- [x] Twenty-one focused tests pass. Real completed sellers verified EN/TH generation, all seven available parts blue, Thai translation, About Owner typing/own-words mode and company-name removal; no browser errors. Later-answer updates are covered by focused tests rather than changing live answers.
- [x] Captured the requested English and Thai About the founder screenshots for a seller with completed earlier answers.

# Reliable photo drops in every role
- [x] Accept desktop file drags over every shared empty/occupied photo slot without file-type detection during dragover; keep existing validation on drop.
- [x] Prevent slot illustrations, labels and icons from cancelling drags; stop handled drops bubbling into the page-level filler.
- [x] Treat broken stored image URLs as empty spaces so they accept replacements and do not hide the photo drop box.
- [x] Cover seller/buyer/advisor setup and Edit information through the shared components; 11 placement/autosave tests and TypeScript pass. Real empty-type and replacement drops passed in seller Edit information, buyer Edit information and the advisor editor through Admin; broken stored-photo recovery passed in seller. Every edit was cancelled without saving; separate role-account and wizard browser runs were not needed to prove the shared handler.

# Image drop behavior sweep
- [x] Audited sign-up/+ Add LogoPicker; seller Images & Logo, legacy logo and PhotosQ; buyer EntityMediaEditor and wizard; advisor LogoDrop, AttachmentCard and SetupReview; Admin create/edit LogoSlot and media editors; uploadPending, seller syncMedia, saveBuyerMedia and advisor save functions.
- [x] Fixed the remaining occupied AttachmentCard logo and advisor SetupReview photo targets; all other listed surfaces already replace the pending image and retain existing validation, ownership checks and saved data.
- [x] Nine placement/autosave tests, TypeScript and preview build pass. Human-paced real PNG drops replaced both seller PS-1005's occupied logo and photo previews without browser errors and were cancelled without saving; other surfaces were code-checked rather than browser-run.

# Existing photo slot drag and drop
- [x] Fix occupied Images & Logo photo slots ignoring file drops: dropping now replaces that slot, extra files fill empty slots, and the same occupied-slot handling covers the shared entity editor.
- [x] Five focused placement tests and TypeScript pass; a real PNG drop on PS-1005 showed Drop to replace and changed the preview with no browser errors. Cancelled without saving, leaving stored company media unchanged; preview build OK.

# Admin-only identity check
- [x] Remove seller/buyer identity warnings and submission/setup/save blocks while retaining static privacy guidance.
- [x] Build one server-side pre-NDA finding engine excluding province/region/country and covering only the brief's seller/buyer fields, with province-aware bilingual fixes.
- [x] Add Identity check to active seller/buyer Admin approval reviews with contextual/preview highlights, audited fixes, focused Edit and non-blocking publish warning.
- [x] Show the exact bilingual post-approval PitchSnack word-change notice until the seller next edits the listing.
- [x] Add focused rule tests; 29 Vitest and 13 Bun tests pass, TypeScript is clean, and a real Admin finding/preview renders without browser errors. Admin screenshot delivered.
- [ ] Live one-click before/after and seller no-warning screenshots remain unverified: there are no pending seller/buyer reviews, and existing live listing wording was not changed for a screenshot.

# Founder story year synchronization
- [x] Leave the founder-story year empty when the company year is missing, showing the existing bilingual hint.
- [x] In the seller wizard and Edit information › About Owner, update blank or previously synchronized story years when the company year changes; preserve custom-typed years and existing bios.
- [x] Six focused tests and 86 seller regressions pass; live unsaved Edit information checks covered empty, changed and custom years with About Owner closed between changes; preview build OK.

# Photo deletion during autosave
- [x] Queue the latest seller, buyer and advisor wizard media change instead of dropping clicks made while an upload/save is running; never restore stale completed state over a newer deletion.
- [x] Delete storage objects only when their path is absent from every incoming slot, so moving a photo left does not delete its file.
- [x] Add four focused regression tests; verify a delayed real upload deleted with one click stays gone after reload, and a shifted survivor still loads after reload. Restored Automation Test Seller Eleven to zero photos with its original logo unchanged; preview build OK.

# Shared company step, assisted form and rejected-number retry
- [x] Apply the exact bilingual registration link and sign-up Thai help line in every seller/buyer/advisor sign-up and + Add entry point.
- [x] Make assisted setup a standalone screen with the specified fields, responsive buttons, Back behavior and unchanged request sending.
- [x] After No/Not found, show only the yellow company explanation and allow cached same-number confirmation using one change without a new lookup.
- [x] Add focused regression tests; verify EN/TH desktop/phone flows and Control/Admin shared behavior without creating accounts or changing company data.
- [x] Deliver English/Thai assisted-form and after-No screenshots and list every shared link/form entry point.
- [x] Correct the Individual Investor sign-up Thai help line to the brief's exact wording and cover it with a regression test.
- [x] Complete the brief's separate seller, buyer and advisor EN/TH assisted-form and after-No browser proof without creating profiles or sending requests; cached retries reached 1 change left with no browser errors.

# Logo drop hint everywhere
- [x] Add the exact bilingual “+ Add logo” / “Or drop it here.” empty state to the shared sign-up and + Add logo box without changing its 120px size or file checks.
- [x] Apply the same two lines and working drop behaviour to seller, buyer, advisor and Admin logo editors, including directory creation/editing and setup review; hide both lines once a logo is present.
- [x] Check EN/TH, phone sizing and real dropped-file previews in the shared controls; audit every entry point. Full seller host dialog stayed on its loading panel, so host-level Save was not exercised.

# Shared sign-up and + Add company flow

## One flow for sellers, buyers and advisors
- [ ] Reuse sign-up's role-specific About/type/sector/company/logo steps in + Add, omitting only Role, Account and email confirmation.
- [ ] Share the registration confirmation, lookup, limits, DBD-store save and bilingual + Add wording; preserve sign-up behavior and authorization.
- [ ] Create the role draft with all pre-answers and wizard answered progress only after Yes; open it selected on My Company without a welcome pop-up.
- [ ] Keep buyer + Add Control/Admin-only, preserve identity locks, and verify shared limits and no-create-on-cancel paths with focused tests.
- [ ] Run existing signup/Add tests and live EN/TH checks; capture + Add My Business at “Whose business are you selling?”, report changed files and unverified paths.

# Browse cards brief (lovable-seller-buyer-cards.md)

## Seller Industry removal and required Sector
- [x] Export the existing 28 ref/industry values for the final reply only; no database backup copy.
- [x] Remove seller/Admin Industry editing and reads, replacing displays, filters, matching, reports, Pipeline, relationships, maps and projections with SET sector.
- [x] Make Sector required in Edit information with bilingual missing counts while preserving Save/Create behavior and existing review rules.
- [x] Run focused rules/tests and live Control/Admin EN/TH checks; capture the three requested screenshots. Separate non-Control seller check not run at Dan's choice.
- [ ] Drop the Industry column/index and regenerate types: blocked by Settings → Agent permissions → “Execute backward incompatible database migrations” = “Never allow”; Dan must choose “Ask each time” or “Always allow” before retrying.

## Individual-investor registration correction recovery
- [x] Restore Back and the existing no-registration-number assisted-setup option during correction; preserve rejection and lookup limits.
- [x] Verify the affected buyer can open and leave assisted setup in EN/TH on desktop and phone without changing account data or sending requests.
- [x] Run signup regression tests (18 passed) and check preview errors (build OK).

## Seller Company row half and half
- [x] Make Company name and Company Registration Number equal-width columns; keep the registration label on one line and the existing mobile stack.
- [x] Verify EN/TH alignment at 1440px and 1280px, registration-error alignment and the 390px stack; capture the requested 1440px English screenshot.
- [x] Buyer and advisor setup checked: neither places the firm name and registration number in one row, so no buyer or advisor row changed.

## Finish and submit three test profiles
- [x] Complete buyer10, Sasu advisor and seller10 with authorised invented answers; no new accounts or sign-up tests.
- [x] Submit all three through Register your company and verify each appears in the matching Admin approval queue.
- [x] Record any validation blocker and leave submitted profiles awaiting Admin review; do not approve them.

## Seller wizard Listing step
- [x] Reuse Listing Identity wording fields and Buyer preview before Review; include unfinished setup progress and bilingual validation.
- [x] Save to existing identity columns and enforce completion without changing completed businesses or other roles.
- [x] Seller rules/handler tests and isolated EN/TH desktop/mobile browser checks; no accounts, sign-up tests or company edits. Live saved read-back deliberately not exercised because company writes are prohibited.

## Investor revenue highlight
- [x] Use the existing buyer-blue tokens for valued Min. target revenue rows in both investor card implementations.
- [x] Verified Browse investors, advisor Browse marketplace and My Company Buyer in Grid/Split/List; empty rows, values, secondary baht text and seller Asking price stay unchanged. Typecheck and preview build pass; no runtime errors.

## Setup wizard momentum follow-up
- [x] Start one owner-gated website read at Create business profile; persist and poll its result for seller, buyer and advisor instead of reading again on reopen or Finish.
- [x] Combine buyer/advisor website and descriptions, require both descriptions, add corrected contact-person rows and role-specific founder/team prefill.
- [x] Prefill only owner/family-owner seller founders and individual-investor team members; preserve agents, founder IDs/stories and private access.
- [x] Reuse sign-up logos with photo-only buyer upload steps; add shared loading, missing-field and review wording.
- [x] Finish seller layout spacing and focused save/background-read/prefill tests; typecheck clean, with no sign-up tests or new accounts.
- [ ] Full live wizard walkthroughs remain unverified: existing My Company profile data took over 25 seconds to load and draft selection did not open during the available check.

## Statements-only financial report and P&L ratios
- [x] Update shared and legacy viewers, sample, expanded views and PDF printing without changing report access.
- [x] Move report descriptions and route old ratios links only when P&L is accessible.
- [x] 32 tests pass; signed-in Control My reports and buyer Pipeline, EN/TH, phone, Expand and print section visibility verified.
- [ ] Separate non-Control seller/buyer, View as, seller per-buyer and Admin modal live checks require suitable sessions or reliable populated opening controls; actual PDF page layout and Compare (only one shared report) remain unverified.

## Review alert on every page
- [x] Mount one shared seller/buyer alert in the authenticated top-bar layout; remove the All deals copy and exclude Admin/advisors.
- [x] Preserve folding across navigation, refresh live counts every five seconds and make LOI/NDA review actions work from every eligible page.
- [x] Control seller My Company, Browse, watchlist, Messages, Notifications, reports and every Pipeline page; folded navigation, LOI/NDA destinations, Thai, dark mode, 1440×900, 1280×720 and 1024; one alert only and no runtime errors.
- [ ] Buyer-with-items screenshot and live new-NDA arrival remain unverified: the available Control buyer view has nothing waiting, and no live NDA was created. Buyer empty state, Admin and advisor exclusions checked; separate role accounts unavailable.

## Merged NDA Invitations
- [x] Merge pending/completed lists, sorting, four-part steps, history, bilingual controls and deep links; retain existing dialogs and Applications.
- [x] Remove Deal status navigation; exclude unsigned NDAs from All deals/watchlist without changing stored deals or parent badge.
- [x] Add atomic seller invitation/buyer request withdrawal, opposite-side bells and two standard email alerts.
- [x] 44 rule tests and build OK; Control buyer/seller screens, Cancel focus, NDA reader, direct links, redirect, EN/TH, dark and 1440/1280/1024 checked.
- [ ] Separate seller/buyer accounts, live withdrawal/race/email delivery and seller ended-row screenshot: no designated test accounts or ended seller row; real NDAs and emails were not changed.

## Pipeline top page links
- [x] Read brief, open reference, and report existing seller/buyer menu counts and distinct addresses.
- [x] Add six bilingual links above every Pipeline title, reusing live sidebar counts; leave sidebar and other content unchanged.
- [x] Verify all six pages in both Control views and EN/TH (24 combinations), exact sidebar counts, navigation and independent 390px scrolling; 28 existing rule tests pass, no runtime errors, latest build OK; four 1280 screenshots delivered.
- Separate seller/buyer accounts were not exercised; checks used Control viewing each side. No real deal data changed.

## Pipeline completion colours follow-up
- [x] Use existing NDA/LOI and side-specific valuation/legal completion signals; keep Deal Support current after acceptance and payment confirmation.
- [x] Green completed rows with outside steps, yellow unfinished rows, blue Deal Support, payment pulse and scoped hover.
- [x] 38 focused tests pass; live Control buyer/seller accepted cards, buyer watchlist, report/outlined-button/LOI-step hover and 16 EN/TH width checks without overflow; genuine 1280 screenshots saved, latest build OK.
- [ ] Seller screenshot with completed valuation and live payment-confirmation pulse remain unverified: real seller valuation is unfinished and real confirmations were not changed. Separate role-account transitions and receipt/SPA writes require authorised test data; no real deal records modified.

## Optional Pipeline Financial & Valuation reports
- [x] Read brief and try reference folding, buyer/Thai controls and report action.
- [x] Report current seven-report state availability and current yellow row/Step chip; Dan chose existing actions only, including existing unavailable checkout/quote flows.
- [x] Reuse per-deal report states/actions in expandable All deals/watchlist lists; preserve report pricing/access and advisors.
- [x] Make Financial & Valuation optional and independently complete; approved NDA/completed report rows green.
- [x] 41 focused tests; live Control buyer/seller lists, real shared-report viewer, and 32 role/language/theme/width checks without horizontal overflow; 1280 buyer/seller screenshots captured.
- [ ] Standalone role-account mutations, buyer-owned pending-order distinctions, and live watchlist read-back remain unverified; available session is Control and no real orders/shares were altered. Missing quote requests, free-order confirmations and buyer checkout deliberately stay unchanged per Dan.

## Five Sign out fixes
- [x] Keyboard/touch selection, shared duplicate lock, busy indicator, Thai copy, ordered logout and origin-aware cache teardown; preserve existing expiry guard/login.
- [x] Focused ordering/duplicate/failure/external-event tests passed; live Enter/Space, Thai confirmation and auth failure checked. Added query pause and approval-watcher guard for observed logout refetches.
- [ ] Final no-refetch retest, touch and expiry/next-login end-to-end checks remain unverified: preview menu repeatedly detached during automation; real next-login credentials are unavailable.

## My Company independent panel scrolling
- [x] Shared CompanyScrollLayout for desktop Profiles/Split across roles, including Control extra buyer profiles; pinned themed headers, focusable contained regions, viewport sizing and selection/filter resets.
- [x] Live Control seller Profiles/Split, buyer Profiles/Split and advisor Profiles: independent scrolling and pinned headers; 1440×900, 1280×720, 1024, 1000 and phone, dark mode, keyboard PageDown, filter reset and normal Grid/List checked; 12 focused tests passed, build OK.
- [ ] Separate seller/buyer/advisor signed-in account checks and full advisor Split matrix need suitable role sessions; current managed session is Control. Buyer has only two cards, so its halfway-scroll screenshot has no overflowing list.

## Businesses Wanted Grid / Split / List
- The second uploaded pair is byte-identical to the first; it does not change the scope.
- [x] Reuse Discovery controls and frames without changing its rendering or existing marketplace cards.
- [x] Add transient sorting, saved layouts, selected role-aware details and list actions; preserve privacy/view counting.
- [x] Exact before/after Grid card widths/heights/covers match at 1440/1280; populated Control buyer EN/TH Grid/Split/List at six widths without overflow, saved layout, details, dark mode and empty-selection recovery; Discovery Split/List still render; 56 tests passed, preview build OK.
- [ ] Separate seller/advisor/buyer-owner Advertisement and closed-order checks require suitable role accounts/records; role switches returned empty pages. Tile arrows need a populated multi-industry list to verify live; delayed-cover rerun and all menu-fold combinations remain unverified.

## Either-side LOI and post-LOI Pipeline
- [x] Review brief, try reference and trace shared permissions, cards, alerts and messaging; Admin is Deal Support for now.
- [x] Add protected two-sided LOI transitions, revisions, consent records, decline acknowledgements and mirrored notifications.
- [x] Build shared bilingual letter dialogs, confirmations and expandable LOI timelines.
- [x] Add Admin support assignment, optional-stage choices/report receipt, shared server-only SPA date display and bilateral payment readiness.
- [x] Add All deals top-bar review alert and update canonical waiting/stage counts.
- [x] 38 focused tests; live buyer reading/tick/Cancel and twelve width/language/theme combinations; phone alert and eight Thai clauses; preview build OK.
- [ ] Full live two-sided send/accept/decline, report upload/read-back, payment and email checks need an authorised test deal; current offers are real and were not changed. Separate seller session and concurrent-transition end-to-end remain unverified.
- [x] Card rows one line down to 720px card width, grey pre-acceptance rows with "—", one-line review tag with orange edge, aligned step-bar labels and Optional bracket; buyer/seller/Thai/390px checked live, 59 tests passed, build OK.

## Public Discovery
- [x] Public, privacy-whitelisted live data and EN/TH two-tab page with shared header/footer.
- [x] Reuse cards, covers, industry picker and details across Grid, Split and List.
- [x] Wire continued Apply/NDA/Share after login/signup; waiting boxes and role notes.
- [x] Checked public live data, Grid/Split/List, details, signed-out NDA → login waiting → Back, current-account role restrictions, 24 language/tab/width combinations, delayed/failed/cached/reduced-motion photos; 33 tests passed.
- [ ] Full buyer/seller completion and actual email delivery: current injected account is Admin; no approved buyer/seller session or requested recipient supplied. Existing soft-launch invitation remains required for new signup.

## Businesses Wanted no-flash covers
- [x] Neutral lookup/photo loading, shared opt-in photo fade/cache handling, drawn failure fallback and reduced motion; preserve all other cards and cover overlays.
- [x] Delayed-photo grey → loaded photo, cached details/redraw, failed-photo fallback, reduced motion and Seller/Buyer/Advisor light/dark checked; 47 tests passed and preview build OK.
- [x] Admin check and Post an advertisement previews inspected under delayed image loading; temporary order status restored, no new post submitted.

## Seller Website key business strengths
- [x] Read the supplied brief and try the HTML reference's typing, Enter and empty-row Suggest.
- [x] Add four bilingual shared Highlights rows, three required, with protected Suggest/enrichment and Review count; user approved adding missing waiting/reading/found states.
- [x] Verify EN/TH saved read-back, Listing Identity Thai preservation, real enrichment, desktop/mobile/dark views and 64 focused tests; restore test answers. Preview build OK.

## Seller after-wizard listing identity
- [x] Add completion navigation and one-time shared pop-up.
- [x] Apply bilingual wording limits, growing fields and registration checks without direct database edits.
- [x] 39 focused tests passed; test-seller EN/TH pop-up, 1440/1024/390, errors and dismissal verified. No saved over-limit refs found.
- [x] Control Listing name field: "Suggested names" / "More ideas" dropdown removed; typing, availability badge, counter and taken error verified live.
- [ ] Full wizard completion and Control Seller-tab click-through: available test seller has incomplete required setup; no completion or publication performed.

## Seller website and founder setup
- [x] Reorder seller steps, migrate legacy progress on read/save, combine founded/size, require Website descriptions/tags, and reuse founders.
- [x] Expand Website with real enrichment and bilingual sector examples; preserve manual fields and later auto-fill safeguards.
- [x] Verify setup saving/read-back, EN/TH, dark and 1440/1024/390 views; deliver full bilingual sector table and change inventory.
- [ ] Populated live enrichment success: tested website yielded no readable text; no invented results used. Edit information populated read-back and final publication/new-business end-to-end remain unverified.

## Advisor company name
- [x] Use Company name on firm cards; move ref/city and managed hat onto cover.
- [x] Remove advisor name/headline inputs and checks from editing, registration, review and notices without changing legacy data or other roles.
- [x] EN/TH Browse at 1440/1024/390 and test-firm About Company checked; server registration/approval regression tests passed.
- [ ] Live new-firm registration/approval and cleanup: existing Admin deletion only allows never-submitted drafts, so a registered test firm cannot be removed through Admin; no new firm created. Current approval queue is empty; managed firms are not live in Browse, so those requested screenshots remain unavailable without changing records.

## Compact advisor panels
- [x] Compact shared Browse/My Company and separate Admin sections; accessible photo viewer, scoped hover and section-specific edits.
- [x] Ten exact EN/TH service lines updated throughout app and Partners; saved data and fee words elsewhere unchanged.
- [x] Admin and seller/buyer/advisor view switches checked; 1440/1024/390 without overflow; EN/TH, hover/focus, dark tokens, 0/1/3-photo browser-only cases and 20 focused tests passed. Separate role-account sessions and populated feedback remain unverified.

## Advisor licence dropdown
- [x] Shared grouped picker, issuer lines, Other, duplicate prevention and validation.
- [x] Persist keys, preserve legacy credentials, localize displays and snapshots, including active one-step review.
- [x] 64 relevant tests; authenticated Admin save/read-back on ADV-1009; eight desktop/mobile EN/TH light/dark checks. Legacy ADV-1014 “test”: “accoutning” remains Other, possible CPA match (note “2 CPA”).

- [x] 1. DB: user_activity table (last_active_at), RLS own-row read, touch_last_active() RPC (15-min throttle), backfill from auth.users.last_sign_in_at
- [x] 2. Server: last-login step helpers + touchLastActive server fn
- [x] 3. DTOs: lastLoginStep on listings, investors, firms; never send timestamps
- [x] 4. Client: touch on sign-in + app open/focus (__root.tsx)
- [x] 5. Buyer card = seller card shape: US$-only rows, Investment focus one-line, Geography + baht rows in Show more
- [x] 6. Show more row: last login left, Show more right; previews/Admin unchanged
- [x] 7. Badges all 24px (Managed by, Verified advisor green), star 32px
- [x] 8. Firm card: 150px cover, logo ≤96x240, Languages row in box, foot = last login + Show more, Send enquiry inside Show more
- [x] 9. i18n: 4 last-login lines EN/TH + tooltips
- [x] 10. Tests: step thresholds pass; tsgo clean
- [x] 11. Advisor Browse EN/TH and opened firm checked; investor/listing cards unchanged by compact advisor work.
- Architecture baseline remains untouched (479 direct calls versus frozen 243); not part of this task.

## Pipeline cards open on their own
- [x] Removed Expand all / Collapse all from All deals, Deal watchlist and History; Sort unchanged.
- [x] All deals / Deal watchlist open with only the first card open; per-card toggles stay independent; deep-linked deal still opens.
- [x] Verified live (buyer view, 8 cards): no link EN/TH, first card open on load and after reload, independent toggles; 52 pipeline tests pass, build OK.

- [x] Company-first sign-up with registration check (Nov 12 brief)

## Registration lookup correction
- [x] Build entity-aware register profile URLs for public companies, private companies and partnerships in the shared lookup used by every role.
- [x] Add bilingual Edit Company Registration Number to the unavailable-register dialog and permit corrected pending numbers after unsuccessful checks.
- [x] 73 sign-up/financial tests and isolated EN/TH dialog action checks pass; no accounts created or company data changed. Full external extraction was not rerun.

## Responsive sign-up verification
- [x] Make Verifying cancellable in English and Thai, without stale results overriding a corrected registration number.
- [x] Use the company-profile-only register lookup for sign-up; keep financial extraction in its existing Admin/report flows and never store an identity-only read as financial data.
- [x] 74 sign-up/financial tests pass; real reported company lookup succeeds in 15.8 seconds (previously ~93); isolated real-component Edit, Cancel, Escape and 390px touch checks pass without runtime errors. No accounts created.
- [ ] Full email-confirmed correction/resume remains unverified without a designated pending sign-up account; server attempt tokens and conditional writes are covered by code review, not a live account flow.

## Seller industry picker
- [x] Reuse the two-pane picker for every seller sector editor, including Admin and financial matching.
- [x] Add required bilingual selected/empty states and preserve saving and setup wizards.
- [x] Ten focused tests passed; Admin Automotive save/read-back verified in English/Thai and the test seller restored to Commerce; preview build OK.

## Faster Pipeline tabs (Nov 27)
- [x] Shared intent query prefetch and persistent navigation.
- [x] Retained lazy card interiors and first-render opening.
- [x] One authorized report-summary request and transformed logos with original fallback.
- [x] 60-second visibility-aware review refresh and code-only regression tests.
- [x] Report available request-log evidence and verification limitations; no sign-in or stored changes.

## Wizard progress save repair (Nov 30)
- [x] Show and apply safe progress migration; audit buyer, seller and advisor keys without updating existing profiles.
- [x] Add shared failed-save retry and serial saving across all three wizards.
- [x] Run step-list and save regression tests: 40 pass, including live temporary-table checks.
- [x] Verify EN/TH buyer Listing → Review → Finish and reload persistence with a temporary test account; forced save failure shows Retry and recovers; test profile and account deleted.

# Automatic Company verification and unavailable Shareholders
- [x] Compute and save six checks on future register runs, atomically and idempotently; re-check opted-in profiles on name/founder changes.
- [x] Preserve report design/access; use PitchSnack wording and disable new Shareholders orders across all lists and server paths, retaining existing holders.
- [x] Run automatic rule/regression checks, inspect checker results and report exact changed lines and stored field limitations; no sign-in or browser checks.

- Verification result: 92 focused tests passed; automatic builds passed; UI/new-test lint clean. Legacy lint and the same nine architecture failures were reported, not concealed. No live register run or record backfill.

# Full extraction waits for every part (Dec 5)
- [x] Separate sign-up and full-extraction scrape settings; no default wait.
- [x] Full extraction waits for capital, directors, address and each statement table; incomplete copies save nothing and tell Admin, with Try again.
- [x] Full extraction never uses the 30-minute memory; sign-up check unchanged.
- [x] Tests, TypeScript and code checks; read-only report of incomplete runs since 1 Dec.

# Company-register confirmations on top (Dec 6)
- [x] Scope confirmation elevation/focus to register controls, including Paid reports.
- [x] Keep running controls blocked and feedback visible in their host panel.
- [x] Run mocked stacked-dialog tests and automatic checks; 14 UI and 11 handler tests pass, automatic TypeScript/build pass, changed files have zero lint errors; the known 32-pass/9-fail architecture baseline remains.
- [x] Report other Admin stacking candidates without claiming equal z-index alone proves a hidden box; leave them unchanged.

# Background full register extraction (Dec 6)
- [x] Add private jobs/call logs, Admin-only enqueue, single-company/page claims, delayed retries and atomic final save.
- [x] Authenticate the worker with the managed server secret; activate the scheduler only while the queue has work.
- [x] Adapt full-fetch Admin entry points and existing progress/results; leave sign-up and + Add unchanged.
- [x] Final automatic TypeScript/build and 80 focused tests pass; new files lint clean and changed-file lint counts decrease without new warnings. Architecture retains its existing 32-pass/9-fail baseline. No live fetch, sign-in or browser checks.

# Browse listings and marketplace paging (Dec 7)
- [x] Reuse shared count, remembered size and full/compact paging on both pages without changing access or records.
- [x] 186 Browse/card/filter tests and 23 Pipeline paging tests pass; automatic build passes, new lines are lint-clean, shared header findings decrease, and the existing 32-pass/9-fail architecture baseline remains. No records, sign-in or browser checks.

- [x] Dec 7: My Company "Post your profile online" box, footer and pill for sellers, buyers and advisors

# First-class Control-added buyer profiles (Dec 11)
- [x] Add independent buyer profile IDs and migrate Control's five added profiles.
- [x] Switch profile reads, writes, approvals and verification to the new rows.
- [x] Add migration and handler regression tests.
- [x] Run focused tests, TypeScript and build checks; verify the migrated rows.
- [x] Commit the completed migration.

# Card popup header close buttons (Dec 18)
- [x] Align Advisor Browse marketplace, Buyer/Advisor My Company, Admin Advisors Directory and Browse advisors popups using the existing header close.
- [x] Run dismissal/card-click, Browse/My Company tests, TypeScript and code checks; no sign-in or screen check.

# Control Split full-width groups (Dec 29)
- [x] Full-width single-open group bars, aligned independent scrolling and card-only visibility tabs.
- [x] Private existing-data Client contact box, No client assignment and bilingual copy.
- [x] Regression checks, fresh real screenshots and report missing fields.

# Control Profiles grouped layout (Dec 29)
- [x] Share Split full-width groups, scrolling, card tabs and private contacts in Profiles only for Control.
- [x] 392 regressions pass (117 Control, 112 My Company, 141 card-opening, 22 privacy); one opt-in E2E test skipped. TypeScript/build, focused lint, formatting and diff checks pass. Real Seller/Buyer/Advisor Profiles screenshots, contact scrolling, card tabs/group toggling and narrow-screen stacking checked; screenshots saved to Files, no test groups or record/package changes.

# Control My Company loading (Dec 30)
- [x] Card-sized placeholders, error line with Retry and not-found card on all three tabs; "Loading profile…" removed.
- [x] Each tab reads only its own details; sellers by id with no 100 limit; buyers in one batched request; loaded cards stay while refreshing.
- [x] Tests for placeholders, error line, not-found card, per-tab requests and refreshing; Control, My Company and card-opening suites, TypeScript and code checks. No sign-in or browser checks.

# Tier 1 simpler listing pop-up (Jan 1)
- [x] Simplify listing cover, facts, customer section and opportunity band.
- [x] Move checks into the shared interest intro and retain existing Continue flow.
- [x] 74 focused tests, TypeScript, new-code lint, formatting and diff checks passed; no browser or sign-in checks.

# Company verification quote display (Jan 1)
- [x] Preserve unlimited/free/group/amount quote fields and share offer/count wording.
- [x] Fix buyer box, confirmation, toast and report page without changing access, prices or sizes.
- [x] 49 quote-display tests, 84 report regressions and 4 rotation tests pass; TypeScript/build, edited-code lint, formatting and diff checks pass. Existing server any-type lint warnings are unchanged. No database, package, sign-in or browser changes.

# Client/menu browser timing (Jan 1)
- [x] Reusable opt-in test at scripts/browser-timing/check.py; two authorised runs done, selections restored, session discarded.
- [ ] Unmeasured: Seller menu repeats, Buyer/Advisor menus, role tabs, Marketplace/Admin, Deal Management pages (Overview not ready in 30s). Waits on a new one-run permission from the user; multi-client and team-member cases need more clients/members in the workspace.
