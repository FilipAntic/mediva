# MEDORA project instructions

@AGENTS.md

## Spec file (always)

- Read `spec.md` at the start of every task: it is the current product spec and project state.
- Every change that adds or changes a feature, plan or limit, module, environment variable, migration,
  deployment state or backlog item updates `spec.md` **in the same commit**: the relevant section, the
  "Last updated" date, and one line in the changelog (section 10). Keep the "Not pushed yet" line accurate.
- Never put secret values in `spec.md` (environment variable names only).
