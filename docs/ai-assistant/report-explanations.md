# Contextual report explanations

## User experience

Add “Entender este valor” next to the value being explained. Start in “Patrimônio”, followed by “Investimentos” and spending totals affected by reimbursements. Selecting the button opens the existing assistant with the exact metric, reporting date or period, and active filters. The user can continue with “Qual é a aplicação?” or “Desde quando isso afeta o relatório?”.

For an incomplete net-worth report, the assistant could say “Seu patrimônio de novembro está incompleto porque ainda falta confirmar se uma aplicação cadastrada manualmente é a mesma que veio pelo Open Finance. Abra ‘Patrimônio’ para revisar os dois registros.” Show a direct link when the underlying report identifies the relevant record or decision. [Net-worth reporting rules](../architecture.md#net-worth)

## Model and backend responsibilities

1. Pass a typed metric reference and active report filters. FastAPI validates the report context for the signed-in owner and obtains the same report values and reasons the screen uses.
2. Return the value when available, report status, as-of date, reason codes, affected records and permitted next actions. Possible reasons include a missing historical valuation, a stale price, an unresolved overlap or an estimated card debt.
3. Translate those reasons into a short explanation with the most relevant next action. Keep status, dates, numbers and destination links tied to the structured report result. Provide a short explanation from known reason codes if the model is unavailable.

## Proposed touchpoints and acceptance

Start with the [net-worth page](../../frontend/src/ui/pages/net-worth-page.tsx) and [net-worth service](../../backend/app/net_worth.py). Reuse existing report context and scoped links when extending to [investment performance](../architecture.md#portfolio-performance) and [spending with reimbursements](../architecture.md#manual-ledger).

Test the explanation for each supported reason and for a healthy report, a missing target and legacy data with incomplete history. Confirm that the assistant opens with the displayed filters, follows the correct record, and can answer a follow-up without changing the reporting date. Verify the shortcut on desktop and iPhone with visible focus and an accessible label.
