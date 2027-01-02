- Use the authenticated control-client-groups server functions and shared root/member projections; grouping filters presentation and never grants profile, NDA or message access.
- Keep a deal's own company identity separate from its client-group label; grouping must not replace the company chip.
- Control My Company Profiles/Split share one CompanyScrollLayout host; shared ProfilePanelHead owns stable identity and the tab row owns extra actions, so sort/persona changes cannot restore owner-header variants.
- Two-column widths come only from CARD_COLUMN_GRID; Control uses a 375px card-width track with 16px to the panel, and shared split-card-scroll keeps shadow clearance outside that track without a visible bar. Control CSS sets no template or width on the layout host. my-company-toolbar.test.ts plus control_card_column.py lock both.
- Grouped Profiles/Split pass pageScroll to CompanyScrollLayout: the outer page stays scrollable and grouped columns chain at their edges; ungrouped views keep the viewport lock.
- Control My Company card details come only from useControlProfileDetails: each tab reads its own (sellers by the ids getControlClients returned, buyers through the BuyerDetailLoader batch, advisors the firms list) and ProfilePending draws waiting or missing cards, so no tab loads another's data and no card waits without a message.

- My Company uses a scoped fast inventory plus optional full presentation; enrichment decorates only already-authorized groups and selected details load separately, so counts and other cards cannot block editing.
