# Investment records in conversation

## User experience

- “Cadastre um investimento manual chamado CDB Banco X, em Renda fixa.” The assistant previews the asset name and category. Confirm in SalValor to create it and open the asset in “Investimentos”.
- “Registre um aporte de R$ 500 no Fundo Y, com 2,5 cotas na sexta, pela conta corrente.” The assistant shows the resolved asset and date, cash amount, exact quantity and linked cash account. It asks for the quantity or account choice when needed. Use the same workflow for a recorded redemption.
- The initial scope is manual asset registration and recording contributions and redemptions already performed. A later release can accept a reference price explicitly provided by the user, with the date and estimated status shown in the preview.

## Model and backend responsibilities

1. Interpret the request as asset creation, a contribution or a redemption. Resolve the owner's intended manual asset and any linked cash account. Ask about similar manual and Open Finance positions or multiple accounts with the same name. Use deterministic parsing for exact decimal quantities and BRL cents.
2. Check the existing portfolio rules and show any linked ledger entry in the preview. When the user requests a new asset with its opening contribution in one request, show both changes together and save them as one confirmed operation. Use the existing atomic portfolio and cash movement logic and a stable request ID.
3. Apply the [conversational write contract](architecture.md#conversational-writes). Return the saved asset or movement link. Surface insufficient quantity, unsupported inputs or outdated drafts before changing balances. Treat the entered price and quantity as user-supplied facts.

## Proposed touchpoints and acceptance

Reuse [“Adicionar investimento” and “Nova movimentação”](../../frontend/src/ui/pages/investments-page.tsx), the [investment API](../../backend/app/investment_api.py) and the [investment store](../../backend/app/investment_store.py). Verify that the linked cash movement has the same reporting treatment as a manual record. [Current investment and ledger behavior](../architecture.md#financial-control-milestone)

Test exact decimal quantities, a missing quantity, similar assets, an imported position, a redemption larger than the position, and a linked account changing before confirmation. Verify that a retry records the movement once and that a failed opening contribution leaves no partial asset when both changes were confirmed together.
