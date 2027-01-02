# Report presentation

- FinancialReportView owns statements-only and P&L overview/ratios sections for all report hosts; print includes all owned sections, and legacy ratio links resolve through the existing P&L access DTO so statements never unlock ratios.
- ReportScroll keeps normal host fitting/scrolling rules; larger hosts alone use available-width flow and report-body width/760 clamped to 1–1.4, with measured proportional chart geometry and text while freezing header/tabs and retaining print presentation. Shared verification content and desktop year-table cues also apply in Admin without changing its host layout.

- Non-Admin metadata and quotes use a six-slot invocation-local read pool; the company picker reads identities only and tablet Expand stays outside deferred content, avoiding serialized reads and disappearing controls without changing access.
