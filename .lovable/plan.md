# Control's + Add saves as Managed by PitchSnack

## What changes
- **Control + Add (seller, buyer, advisor):** new profile is saved as Managed by PitchSnack, with "prepared by" set to the Control user and the time now.
- **Admin not in Control using + Add:** saved as Prepared by PitchSnack (never "owner").
- **Founders and buyers adding their own:** stay "owner".
- Admin Directories, sign-up, hidden buyer-report companies, existing profiles, Client leads, Contacts, Browse badge: unchanged.

## How
1. Add one small shared helper that decides the value from the caller: Control Admin -> `pitchsnack`, other Admin -> `none`, everyone else -> leave alone. Control is checked with `is_control` through the caller's own session.
2. **Seller (`addDraftBusiness`)** and **buyer extra profile (`addInvestorProfile`)**: both already insert with the backend service client, so the database default rule does not run; put `run_by`, `prepared_by`, `prepared_at` directly in the insert. Everything else (ownership rows, tenant, ref, activity) unchanged.
   - Buyer: the Admin's first profile goes through the existing linked-profile path; that path is left as is (it is the account's own profile, not a + Add extra). Flag in the reply.
3. **Advisor (`createAdvisorDraft`)**: it inserts with the caller's session, and the database rule then forces `none` for any Admin, overwriting an explicit value. For a Control Admin only, the insert switches to the service client with `run_by = 'pitchsnack'` and prepared fields set; the firm keeps the caller as `owner_user_id`, status draft and the same fields. Non-Admin advisors keep today's path. No database change needed.
4. No database or data changes.

## Tests (new file under test/my-company)
- Control + Add for seller, buyer, advisor -> `pitchsnack`, `prepared_by` = caller.
- Admin not in Control -> `none`.
- Founder/buyer own add -> no `run_by` written (stays `owner`).
- Directory adds (`createStartup`, `createInvestor`, ownerless firm RPC) don't write `pitchsnack` (stay `none` via the rule).
- Handover helpers: a `pitchsnack` profile allows Invite the owner; accepting sets `owner`; Stop managing sets `none`.
Run with existing handover/my-company tests, then TypeScript check and lint. No browser checks.

## Reply will include
Files changed; the current list of Control + Add profiles still `owner` (6 sellers PS-1034/1040/1043/1048/1049/1050, 5 buyers INV-1040/1046/1048/1049/1050, re-read live; advisors none); anything not checkable.
