# Purchases and manual ledger entries in conversation

## User experience

Ask “Registre R$ 84,90 de mercado ontem no cartão Inter e coloque a etiqueta Casa”. The assistant shows the description, exact date, amount, selected card and any requested category or labels. Ask which destination to use if the card name is ambiguous. After reviewing the draft, confirm in the in-app assistant and get a link to the saved entry in “Lançamentos”.

Start with purchases paid from a manual account or card. Extend the same interaction to supported manual income and transfers. For a transfer, show both accounts and the effect on each. For example, “Registre uma transferência de R$ 200 da conta corrente para a poupança” creates a draft to review. [Manual ledger behavior](../architecture.md#manual-ledger)

## Model and backend responsibilities

1. Extract movement type, amount, date, description, intended account or card, and requested category and labels. Resolve relative dates in `America/Sao_Paulo` and normalize BRL amounts into integer cents. Resolve account and catalog references within the authenticated owner's options. Ask for any information required to complete the draft.
2. Check for an existing entry in the available manual or Open Finance history. Present a candidate as a possible match with an option to open it. If the referenced account is Open Finance-only, show its matching entries and explain which manual destinations can accept a new record. Let the user choose an eligible manual destination when appropriate.
3. Save the confirmed record using the [conversational write contract](architecture.md#conversational-writes) and the existing ledger rules. Use the same creation ID on retry. Treat requested category and labels as part of the reviewed entry and validate them before saving. If the user confirms them as one action, save the movement and its approved assignments atomically.

## Proposed touchpoints and acceptance

Reuse [“Novo lançamento”](../../frontend/src/ui/pages/manual-movement-controls.tsx), the [ledger API](../../backend/app/manual_api.py), the [ledger store](../../backend/app/manual_store.py) and the [tag store](../../backend/app/tag_store.py). Let [receipt capture](receipt-capture.md) produce the same draft when an image supplies the input.

Test the user's example with a card, a purchase from a bank account, duplicate account names, an imported match, a card billing cutoff and two same-amount purchases. Verify exact cents, date resolution, repeat confirmation, invalid or archived destinations, and that a transfer creates both legs with the same behavior as the manual workflow.
