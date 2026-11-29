# Shared form and Reachout presentation

Amends ADR-0030 for the controls and dialogs migrated here. On 2026-11-29,
the user authorized internal rewrites and visible UI standardization to reduce
application source while retaining product features and performance.

## Decision

- Share labeled Input, Textarea and Select rendering across Job creation,
  candidate search, Reachout setup, and the existing TanStack Form field kit.
  Keep native control props, labels, IDs, disabled states, and feedback.
- Render application preview questions and Applicant questions through one
  module. Both show the same question control, select options and custom-answer
  word count. Phone remains text with telephone input mode; other number
  questions use numeric inputs. Preview resume upload remains disabled.
- Use one Requirement list editor in Job creation and Job details. Creation
  adapts its text list; editing retains persisted IDs and include/exclude
  flags. New IDs follow the existing prefix and maximum-ID rule.
- Use one Shortlist dialog for single and bulk Reachouts. Keep the audience,
  button labels, template variables, required interview-link validation and
  existing submission actions. Both show the same message editor, disabled
  while sending, with a sending indicator on the submit button.
- Keep the product theme and four-step Job wizard. Standardize field widths,
  row spacing, requirement editors and confirmation styling. Job confirmation
  states that requirements and form settings can be edited, as the existing
  product allows.

## Verification

Exercise conditional logistics, custom shifts, requirement edits and stable
IDs, application answers and preview controls, and single/bulk Shortlist through
the existing E2E journeys. Run responsive layout checks and compare production
client output. Report net source reduction including all replacement modules;
assets and relocated code do not count toward the source reduction target.
