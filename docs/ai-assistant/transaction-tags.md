# Transaction tags in conversation

## User experience

- “Compras feitas nesse fim de semana recebam a tag Viagem.” The assistant resolves the weekend in the reporting timezone and shows the inclusive dates, matching purchases, and how many will receive “Viagem”. Ask whether the user means the last or upcoming weekend if the date is ambiguous.
- “Compras X, Y e Z recebem tag W.” The assistant shows a distinct match for each named purchase, with date, amount and source when available. Ask the user to select a match when a name is ambiguous, or clarify a missing item before applying the batch.
- Show labels already present and which records will change. “Adicionar etiqueta” appends the requested label while preserving the other labels. If “W” does not exist, offer to create it and include creation in the confirmed plan only after the user chooses that option.

## Model and backend responsibilities

1. Interpret the target as an explicit list, a filter or a reference to results already shown in the conversation. Pass typed selection arguments to the same authorized search used by the reports. Filter to eligible posted purchases for a request about purchases. Use exact owned transaction references once the user has reviewed the selection.
2. Resolve the label against the owner's catalog. Show the exact date range, active filters or named matches, the tag, and the totals for already tagged and pending records. Show any coverage limitations when Open Finance data is incomplete. Let the user narrow or correct the selection before confirmation.
3. Apply only the reviewed changes via the [conversational write contract](architecture.md#conversational-writes). Reuse the additive single-tag semantics and owner-specific limits in the batch operation. When the user confirms creation and assignment together, create or resolve the label and assign it in the same database transaction. Undo removes only assignments added by that operation when they have had no intervening changes.

## Proposed touchpoints and acceptance

Reuse the [tag API](../../backend/app/tag_api.py), [tag store](../../backend/app/tag_store.py) and [natural-language search](natural-language-search.md). Extend shared tag validation and storage for atomic batches of eligible manual and Open Finance transactions.

Test a weekend spanning two calendar months, an exact list with duplicate merchant names, incomplete provider data, a new tag, an already assigned tag, a transaction at its tag limit and a record that changes after preview. Verify that confirmation retries preserve existing tags, that a failed batch leaves each row as it was and that undo affects only the assignments created by that batch.
