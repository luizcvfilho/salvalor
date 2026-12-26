# Recurring expenses

“Despesas fixas” already lets the owner define a reference purchase and confirm a monthly match. The screen can suggest same-name purchases, and the backend records link changes. Extend the workflow with matching for existing expenses and detection of new recurring series. [Current suggestions](../../frontend/src/ui/pages/fixed-expenses-page.tsx) · [Match validation and history](../../backend/app/fixed_expense_api.py)

## Match an existing fixed expense

- After synchronization or a relevant manual ledger change, evaluate only the affected owner and period. Start from posted expenses that satisfy the existing month, ownership and allocation checks. Compare normalized merchant or a stable identifier when available, date window and a configured amount tolerance.
- Suggest a match when the evidence is incomplete or candidates compete. Once the rule is validated and enabled, apply a link automatically for a single candidate with strong evidence and no competing fixed expense. Respect manual links and explicit dismissals. Use the existing lock, conflict checks and history when saving.
- Record the matched transaction, origin, evidence and rule version with enough context to review the decision. Provide an undo action and remember the dismissal so a retry does not immediately restore the same link.

## Detect a new recurring series

- Group posted purchases by merchant identity and cadence. Start with monthly patterns and permit variation in amounts when the pattern supports it, such as an energy bill. Compare multiple occurrences and account for incomplete source history, date drift and duplicate imports.
- Exclude known installments and projections from recurring-series evidence. Separate contractual-looking series from frequent purchases at one merchant, using an explicit uncertain result if the evidence is weak. Use installment metadata and the existing transaction type before asking a model. [Existing installment behavior](../../README.md#connect-your-accounts-with-meu-pluggy)
- Use the LLM only to help interpret ambiguous merchant descriptions or rank candidates selected by the detector. Pass the minimum relevant details and require a bounded structured result. Start with suggestions for new series. Consider automatic confirmation only for validated patterns the user has enabled. Discovery can classify a series as recurring without creating a new planned expense. Creating or changing a planned amount or due date requires its own authorized action.

## Proposed touchpoints and acceptance

Reuse the [fixed expense service](../../backend/app/fixed_expense_api.py), [financial snapshot](../../backend/app/financial_snapshot.py) and [installment planning](../../backend/app/installment_planning.py). Put the matcher behind a configurable background job. Use existing “Despesas fixas” to show why a link was suggested or applied.

Begin with suggestions and measure precision and coverage for existing matches and new-series discovery separately. Hold out later months for evaluation. Include subscriptions, variable utilities, installments, grocery trips, same-merchant duplicates, skipped months, reimports and manual overrides. Test idempotent retries and races with manual links. Agree on minimum evidence and precision thresholds before enabling automatic matches.
