# Transaction categories

## Existing behavior and initial scope

SalValor resolves categories from an explicit user choice or explicit removal, then the first applicable personal rule, then Pluggy's classification or “Sem categoria” as appropriate. Begin by suggesting categories for eligible expenses without a useful classification. A possible disagreement with Pluggy can be shown as a suggestion when requested. [Current category resolution](../../backend/app/category_resolution.py) · [Category policy](../architecture.md#financial-control-milestone)

## Category changes requested in conversation

Ask “Classifique as compras do fim de semana como Lazer” or “Coloque as compras X, Y e Z em Alimentação”. The assistant resolves the requested transactions and category, then shows the date range or named matches, the current and proposed categories, and the number of changes. A request such as “Classifique essas compras” can produce individual suggestions for the user to review. Ask for clarification when a named transaction has multiple matches.

Use the same transaction selection and confirmation flow as [bulk tagging](transaction-tags.md). The backend validates the category against the owner's active catalog and checks each transaction's eligibility. A confirmed change is an explicit user choice. Highlight replacements of prior explicit choices in the preview. Apply the change to the selected transactions. A rule for future transactions requires its own request and review through “Categorias”.

## Background suggestions

1. Check existing preferences and rules first. Gather active category IDs and a small set of relevant, owner-scoped examples. Send the normalized merchant description and the minimum extra context needed for the suggestion.
2. Ask the LLM to select a supplied category ID or abstain, and return a short reason grounded in the input. The backend rechecks the selected ID, category eligibility and the current precedence when it processes a suggestion.
3. Present accepted, rejected and changed suggestions as reviewable feedback. Use corrections to improve personal rules or evaluation examples. After the evaluation supports it, enable automatic assignment separately and mark the record as a model suggestion that was applied. Save the origin and allow undo while keeping any later manual choice authoritative.

## Proposed touchpoints and acceptance

Reuse the [category resolver](../../backend/app/category_resolution.py), [rules](../../backend/app/category_rules.py) and [category API](../../backend/app/category_api.py). Decide during implementation where approved automatic assignments belong in the resolution order and how they interact with provider fallbacks. Keep model suggestions separate from manual choices in storage so undo and provenance remain clear.

For conversational changes, test an exact list, a period, ambiguous names, replacement of an explicit category, mixed current categories, and a category archived after preview. Verify the confirmed set is atomic and undo restores each prior state, including automatic resolution or explicit “Sem categoria”, when no later edit conflicts. For background suggestions, evaluate precision, coverage and abstentions on later months. Test rule changes, existing Pluggy classifications, cross-account requests and concurrent edits.
