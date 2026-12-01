# Pipeline logos and All deals Grid

## Part A — logos and aligned identity box
- In the existing authorised `listPipeline` read, load the linked investor profile logo (falling back to the buyer account logo only when no investor is linked) and the startup logo. Sign only active-NDA counterpart logos from `startup-media` with one batched `createSignedUrls` request per page read, for one hour, with no image transform or raw storage path.
- Sign the same active-NDA counterpart logo in `getProfileBox`; keep the existing full-profile dialog unchanged.
- Replace the List, pending-NDA and withdrawn identity tiles with one reusable 114×52px logo/initials box, including image-error fallback and the specified mobile layout. Reuse it in the new Grid card and keep profile-box logo display working.

## Part B — All deals Grid/List
- Add the existing Browse-style Grid/List control beside Sort on All deals only. Default to List and remember the choice under `ps-deals-view` with hydration-safe browser storage.
- Add a compact, equal-height Grid card using the deal’s existing cover data and Managed-by rule, counterpart box, existing company/reports controls, seven-step progress, agreement status summaries and existing profile/review/details actions.
- Open a Grid card in the shared dialog with the same `TrackingCard` component used by List, preserving every existing action and stopping propagation on independent controls.
- Extend `PipelineRow` only with presentation-safe listing cover, city, sector/art, public image and managed fields; make no schema or record changes.

## Verification
- Add focused tests for seller/buyer signing sources, one batch request, active/expired/declined NDA privacy, no transforms/raw paths, profile-box signing, initials fallback, Grid persistence/actions/progress and reuse of the List card.
- Run the focused and related Pipeline tests, TypeScript and automatic checks. Do not sign in, run app-browser checks, take screenshots or change any stored record.
