# Pipeline decisions

- All deals/watchlist search filters only card-visible authorised DTO fields before paging; leaf URLs own query/stage/sort/view and fixed List 10/Grid 12 sizes, while CSS highlights preserve card markup and actions.

- Email alerts: defaults live in email-alerts.ts with Admin overrides; sends use sendAlert's user switch and log. NDA RPCs store events transactionally before pipelineAlert; other Pipeline actions use log(), preventing duplicate NDA history.
- Seller/buyer Pipeline shares workspace-page/cards and four content routes plus legacy status/reports redirects; authenticated DTOs own invitations/counts, stable pipeline IDs own watchlist stars. All deals hosts buyer CompareReports; the seller Tools menu links to /my-reports. Legacy report links redirect to All deals, and report pop-ups retain their existing access gates.
- NDA Invitations uses browser-safe bucketing/sorting and a shared list separate from preserved profile dialogs; service-only atomic NDA RPCs serialize invitation withdrawal, request linking and seller decisions after server role/scope checks. Unfiltered requests remain available for the unchanged parent badge/review alert, while signedPipelineOpen gates deal lists/counts.
- Post-LOI choices use a QueryClient-scoped optimistic row journal and ordered saves; single-deal reads reuse listPipeline's owner/workspace scopes so stale responses cannot erase newer clicks or widen access. Other card actions retain useRefresh.
- All deals Client filter/Group by client show from the client count alone (pipeline-clients.ts over the own-side ownClient DTO), never a role check; the URL owns client/sort while use-deal-client-prefs keeps the pick and open sections per user and tab, so page links and later visits agree without new access paths.
