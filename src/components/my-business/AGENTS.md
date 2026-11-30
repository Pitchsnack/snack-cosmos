# My Company layout
- Desktop Profiles/Split share CompanyScrollLayout for measured viewport height, independent scroll regions and selection resets; hosts keep cards, access, selection and mobile behavior, and explicit panel-header markers scope sticky styling.- Card lists beside a panel (My Company Profiles/Split, user My Company, Admin directory Split) take width and gaps from CARD_COLUMN_GRID in card-column.ts so every page stays aligned.

- Wizard autosaves use the shared serial save queue and retry status; database step lists are migration-tested against each wizard, and unknown progress keys retain old progress without blocking answers.
