# Report presentation

- FinancialReportView owns statements-only and P&L overview/ratios sections for all report hosts; print includes all owned sections, and legacy ratio links resolve through the existing P&L access DTO so statements never unlock ratios.
- ReportScroll uses available-width unscaled flow only in non-Admin hub reports above 999px excluding touch tablets; touch/narrow Expand hosts retain fitting and other hosts retain scrolling. Shared verification content and desktop year-table cues also apply in Admin without changing its host layout.

- Non-Admin metadata and quotes use a six-slot invocation-local read pool; the company picker reads identities only and tablet Expand stays outside deferred content, avoiding serialized reads and disappearing controls without changing access.
