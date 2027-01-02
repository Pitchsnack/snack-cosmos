# My Company layout
- Desktop Profiles/Split share CompanyScrollLayout for measured viewport height, independent scroll regions and selection resets; hosts keep cards, access, selection and mobile behavior, and explicit panel-header markers scope sticky styling.- My Company card-width tracks and 16px gaps come from CARD_COLUMN_GRID; separate DIRECTORY_CARD_COLUMN_GRID preserves Admin card sizes. Shared split-card-scroll hides only card-column bars and retains exterior shadow clearance.

- Wizard autosaves use the shared serial save queue and retry status; database step lists are migration-tested against each wizard, and unknown progress keys retain old progress without blocking answers.
