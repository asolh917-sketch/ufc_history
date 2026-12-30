# Data folder

`champions.json` and `fights.json` are the checked-in JSON preview dataset used by the website when MongoDB is not configured. `supplemental-fights.json` contains additional manually checked edge cases that are merged by the refresh process.

At the checked-in starter snapshot (22 December 2026):

- 109 division-specific champion profile entries (99 distinct fighter names).
- 83 fight records in the starter JSON, including 12 manually checked 2026 men's divisional title bouts through 14 November 2026.
- Four supplemental edge-case records are applied by `npm run archive:refresh`.

These are starter counts, not a claim of full historical coverage. Run `npm run archive:refresh` to discover and enrich the historical lineage from the configured sources. Run `npm run archive:audit` to report the actual totals, duplicate keys, missing details, source links, portrait gaps and unclassified title types.

Temporary resumable importer progress files are ignored by Git and are not part of the curated dataset.
