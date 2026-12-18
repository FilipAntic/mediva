# Mediva project instructions

@AGENTS.md

## Website features (always)

- Every new user-facing feature of the clinic app is added to the public website's Features page **in the same change**:
  an entry in `website/src/content/modules.ts` and a card under `features.categories` in both
  `website/messages/sr.json` and `website/messages/en.json`. Also check the plan lists (`pricing`) and the FAQ.
- While it is being built, its status is `in_development` or `planned`; set `available` and add the card when it ships.
- Purely internal changes (fixes, speed, refactoring) are not added. If unsure whether it belongs there, ask.

## In-app news (always)

- Every new user-facing feature of the clinic app also gets an entry in `src/lib/guide/whats-new.ts` **in the same
  change**, limited to the members who can use it. `publishedOn` is the day it reaches production: check it before
  the deploy. Set `isHighlighted` only for important features.
- Never rename a published `key`: members who have seen it would get it again.

## Spec file (always)

- Read `spec.md` at the start of every task: it is the current product spec and project state.
- Every change that adds or changes a feature, plan or limit, module, environment variable, migration,
  deployment state or backlog item updates `spec.md` **in the same commit**: the relevant section, the
  "Last updated" date, and one line in the changelog (section 10). Keep the "Not pushed yet" line accurate.
- Never put secret values in `spec.md` (environment variable names only).
