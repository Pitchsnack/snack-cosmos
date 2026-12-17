# Decisions
- Pipeline and all paged Browse/watchlist screens share BrowseCount/BrowsePagination; browser-only paging slices authorised filtered DTOs and typed leaf search owns page history, preserving access and total counts.
- Pipeline keeps nav mounted, shares media-complete query options across page and review-alert readers, and defers details and reports; shared caches must never lose cover/managed DTO fields.
- PipelineTrack owns List and compact Grid markers through pipelineTrackStates, so optional completion and connectors never diverge between views.
- Businesses Wanted DTOs own privacy/access; scoped filters and `.bw-form` own layout, public input styles stay under `.bw` to avoid collisions. Cover pills/personas use tokens; browser-safe defaults own sector wording.
- Marketplace Contacts shares role UI; list/card reads recheck active NDA and owner/view access before shared projection, keeping Admin access separate.
- Admin contacts use Control+Admin directory access and user-keyed admin_contact_notes; lazy company DTOs adapt shared cards without viewer controls. Shared Admin projections preserve marketplace privacy.
- Seller setup shares bilingual fields, FounderEditor and hidden-profile Highlights; helpers own strength validity/Thai generation. Preserve access, founder IDs/bios and Website answers; read src/lib/AGENTS.md.
- Pipeline chat lazily reuses Messages Chat inside ProfileBox; parent-held drafts preserve unsent content without new storage/auth paths.
- Pipeline full-profile dialogs reuse invitationPrivateProfile's selected-deal gate, InvestorDetailPanel and shared identity parts; only All deals/watchlist opt in, preserving other viewers.
- Pipeline company chips use own-organisation DTOs from the deal's startup/linked buyer firm, never counterparty or page-selected organisations; pending/ended identity and NDA gates stay unchanged.
- Discovery Grid and Split-list cards share StandardBrowseCard through listing/investor/FirmCard adapters (fixed closed text block, no row levelling); watchlist wrappers own view state and existing DTO gates own privacy, so panels and List rows remain independent.
- Seller Connect flight is browser-only presentation using the stored invitation ID, shared Pipeline opening signal and public investor cover markers; invitation writes and authorization remain in the existing server function.
- Pending contacts share a focusable tooltip button using Connect/verification/session DTOs; own approval records determine server-side status; request authorization stays unchanged.
- My Company, Pipeline and Admin share WorkspaceSubmenu; Admin toggleOnly rows never navigate. Role colours default to amber at :root for use outside Marketplace.
- Live agreement cards use a browser-safe Bangkok calendar-day helper and a Pipeline-parent context for midnight updates and reload-only expansion reset; existing document dialogs and stored legal end dates remain authoritative.

- Admin approves listings; seller resume restores only RLS-visible approved snapshots via resume-listing.server with conditional writes. listing-status refreshes owner queries before unlocking actions. Seller covers use sector-matched setMyListingImage picks.
- Admin review uses MyBusinessProfiles in AdminReviewCtx; StartupCard serves My Business/Directory; private_notes stay server-only.
- Reports: reports-hub scopes company/deal reads; report_shares gates buyer DTOs. Private company_report_records hold analyst content. Sellers unlock on delivery; one seven-report hub reuses viewers and legacy redirects. Seller one-buyer hosts share the deal-scoped view; my-reports is an Outlet layout with an index leaf. Valuation generation needs usable peer-based inputs, not import alone.
- Deal steps: deal_pipelines/_events via pipeline.functions.ts only, after access checks; 'waiting on you' logic in pipeline-state.ts drives filters and badge.
- Messages share messages-page.tsx; check membership each call. admin-help.server.ts requires Control+Admin; latest receipt clears team unread; user DTOs hide admin identity. Users ?edit= opens editor; chat profiles read-only.
- Buyer My Company: buyer_profiles.investor_id links to the Investors Directory row (buyer-investor.functions.ts); sellers get toPublic() only until NDA.
- Loading: meta.pageLoading; LOI: config/loi-request.json; tour: marketplaceMenu/data-tour + mark_welcome_tour_seen().
- Covers: listing resolveCover/SectorArt (pick → oldest → drawn); buy-order resolveBuyOrderCover (upload first), signed DTOs, Control review; shared Sector images processing; private public-images.
- Seller Browse uses listBrowseInvestors: code names, ranges, revenue minimum; investor-browse.ts filters public ranges, never exact figures.
- Buyer investor profiles go live only by Admin approval (buyer_profiles.approval_status, decideBuyerProfile); setBuyerListing sends unapproved profiles to review.
- Advisor view: users.advisor_view gates it; advisor stars live in advisor_favourites (view='advisor'), separate from buyer/seller saves; advisor-marketplace.tsx reuses existing cards/panels and only public loaders (listAdvisorMarketplace).
- Edit-at-section: My Company Edit/Add links pass ?section=; forms use EditSec + useOpenAtSection (edit-section.tsx).
- Sign-up answers live in signup_answers; finishSignup creates each role's Draft and records sign-up-answered fields so wizards skip them while set.
- Sellers edit only own businesses via is_startup_member policies; a guard trigger preserves tenant/visibility.
- Buyer identity: buyer_profiles.buyer_relation is who the buyer is; a representative's types live in investors.acts_for_types and every display/filter uses typeName/actsForText/sortActsFor in investor-bands.ts.
- One SetSectorPicker (common/set-sector-picker.tsx) everywhere — seller single radio, buyer/advisor up to 5 with Sector agnostic; buyers store agnostic as the "Sector Agnostic" entry in preferred_industries (advisors: sector_agnostic).
- saveMyBuyerInvestor/resolveBuyer: Admin (stored role + can_manage_investor, as Edit Investor) may edit any Directory investor; buyer-side fields go to the linked buyer's row (bpUser), never the caller's.
- Roles/plans: account_role checked in plan-access.server.ts + role_is() policies; plan values from plans, counts in plan_usage.
- Seller Connect: listing_invitations (one open per listing+investor) via invitations.functions.ts only; status derived server-side; contact_requests deprecated.
- Admin Plans publish atomically; public cards share the live-plan renderer.
- Contact enquiries: sendContactEnquiry (rate-limited); email-identity.ts drives replies and Sending rules.
- Edit information = one ?edit= pop-up (edit-info-popup.tsx); forms portal Cancel/Save into it, and Edit my startup holds the public view tabs so one Save stores both.
- Buyer popup/wizard completion share BuyerInformationForm; hosts own dismissal to preserve origin.
- Browse/Favourites header, plan pill, NDA strip, match tags: browse-header.tsx; matches only via myBrowseMatches. Buyer Company Type follows buyer_relation (trigger).
- Soft-launch gate: AccessGate wraps public pages; codes/passes/claims checked only in access-gate.functions.ts; free-plan ends in free-plan.server.ts.
- Asking price: asking_price_thb + DB asking_price_band(); servers send priceFor() (asking-price.ts): exact only to Admin/own users/approved NDA, else the range. Advisor email live from owner.
- Listing names Admin-only (zz trigger); NULL = ref_no.
- Handover: run_by; profile-handover.functions.ts only.
- Buyer verification: one investor_profile_verifications row per investor via triggers; readers use profile-verification.server.ts; sellers get only investor_is_verified(). Control holds many profiles.
- workspace-scope.server.ts scopes sellers; Control sees all. Analytics: Admin readers, DB sign-ins.

- Sidebar sharing: email-bound retry-safe claims, no deletion or code seats/free plans; requests only to Help Desk.

- Company verification: dbd_store_save and produceSellerReports always call service-only make_register_verification; Paid reports reads canonical company_verifications readiness, not legacy report stubs. Atomic fingerprinted checks and opted-in profile/founder triggers preserve existing DTO, NDA and entitlement gates.

- Invitation dialogs reuse extracted watchlist profile bodies; no route-module component imports and no private profile payload before a valid approved NDA.
- NDA Invitations: one row per NDA (linked requests show only on the invitation row); Invite again (invite_count ≤ 2) via inviteAgain; approval boxes come from nda-approval.tsx and the buyer's box shows once via deal_pipelines.buyer_approval_seen_at.
- Pipeline Investor/Seller profile box is read-only from getProfileBox (profile-box.functions.ts): private person/firm facts only while the NDA is approved and valid, else the public investor profile; nothing is stored.
- Seller's view of a buyer's private profile is InvestorDetailPanel with the buyer.seller option (private-investor-panel.tsx); private fields, media and portfolio come only from listSellerFavourites' approved-NDA gate, so directory changes show in both.

- Editors share EditInfoPopup, CompactFields and business-address; directory row focus stays transient, never changing access or saves.

- Buyer texts use shared changed-only counting/Admin bypass and StandardInvestorCard. Buyer identity/readiness helpers omit retired suggestion writes and allow missing suggestions; seller fields stay unchanged.

- DBD fetch-once store: dbd_company_records (per registration number) is the only source of DBD facts; writes only via DB functions dbd_store_save/dbd_store_delete/dbd_apply_edit (Control-checked, trigger-guarded); seller report tables are materialised copies and analyst edits re-apply after refresh.
- Read nested AGENTS.md first.
- Buyer/advisor setup shares validity helpers and seller StepBar; authorised saves and monotonic setup_reached align progress.

- CompanyNameFields shares live locked names and optional twins; omit legacy second-name writes, preserve setup schemas and profile authorization.
- Advisors use Company name only; omit legacy listing/headline fields, preserve stored values and access; see nested AGENTS.md.

- Seller wording shares browser-safe counts for changed-only saves/full registration. AfterWizardTour serves buyers/sellers; only completion navigation supplies the transient flag, using boolean readiness behind setup access, not directory DTOs.

- Public Discovery reads only the public allowlist RPC and shapes listings through buildPublicListing; existing authenticated application/NDA handlers own authorization, and session-only pending actions never grant access.

- Either-side LOI transitions lock and validate party/revision in pipeline_transition; pipeline.functions.ts owns notifications and private valuation uploads/signing in a dedicated no-client-policy bucket. Workflow dates never reinterpret legacy milestones.



- Credit risk is computed by pure credit-risk.ts from stored register lines and saved as company_report_records 'credit' content via credit-risk.server.ts (register runs + Admin Generate); the component only displays stored content, so every viewer sees the same figures.

- Verification SQL regressions run local PGlite against the real migrations; report producer/order handler tests use the shared report handlers config so SSR RPC transforms cannot bypass the tested handlers.
- Register controls opt into RegisterConfirm elevation and explicit focus return; shared dialog defaults stay unchanged so unrelated Admin confirmations are report-only.

- Full register extraction uses database-claimed single-page jobs and managed scheduler authentication; the queue arms scheduler 7 only while pending and never runs from browser polling, preserving cross-request retries and one-company execution.
- My Company posting box, footer and Draft-ready/Pending pills share post-online-banner.tsx; owner-status draft_ready needs setup-done, and the seller box reaches its footer's existing review pop-up via a window event so submission stays in one place.

- Buyer side: buyer_profiles id PK, one primary/user; deals prefer investor_id; Control extras use investor_ownership.

- Every Grid | Split | List page opens cards through useBrowseCardOpener (Grid/List pop-up, Split/Profiles panel); card clicks never set the view, layout or saved view, and test/browse/card-click-rule.test.tsx mounts each page to keep it so. Admin Startups Directory keeps its own opener (tab/edit options) under the same test.
