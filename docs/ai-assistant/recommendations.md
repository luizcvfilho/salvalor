# Financial recommendations

## User experience

Ask “Quais despesas posso revisar para liberar R$ 300 por mês?” or “Quanto preciso guardar por mês para atingir minha meta?”. The assistant presents a small set of options with the source data, assumptions, estimated impact and links for review. It may ask the user which goal or planning horizon to use.

## Model and backend responsibilities

- Derive scenarios from budgets, observed recurring expenses, spending comparisons and existing goal calculations. Use existing net spending and allocation semantics. A scenario can show the effect of reducing a category by a user-specified amount or changing the contribution to a goal.
- Let the model choose relevant scenarios and explain tradeoffs in pt-BR. Compute totals in the scenario tool. Show observed spending, assumed reductions and projected results as separate values. Identify partial history and avoid treating an irregular charge as a stable monthly saving.
- Keep the first release focused on budgeting, reviewing expenses and planning goals. Scenarios are read operations. The user can open the referenced workflow and explicitly choose a change.

## Proposed touchpoints and acceptance

Reuse [budget rows](../../frontend/src/lib/budgets.ts), [goal calculations](../../backend/app/goal_simulation.py) and, once available, validated [recurring expenses](recurring-expenses.md). Test scenario numbers against the reports, including reimbursements, missing coverage, contributions rounded in cents and assumptions that the user changes mid-conversation. Every proposed amount should be traceable to a reported value or an explicit assumption.
