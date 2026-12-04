# Report presentation

- FinancialReportView owns statements-only and P&L overview/ratios sections for all report hosts; print includes all owned sections, and legacy ratio links resolve through the existing P&L access DTO so statements never unlock ratios.- ReportScroll shows a report scaled to fit (transform) only where its .hub-report has an Expand button, and a click opens that Expand; elsewhere and inside the larger box it keeps sideways scroll, so places without Expand never change.
