# Financial chat and summaries

## User experience

Ask “Quanto gastei neste mês?” or “O que mais pesou no orçamento em novembro?” in the SalValor assistant. The answer shows the result, relevant period and a link to the report. Follow-up questions can reuse the selected period and report within the same conversation. The in-app chat is the first release. External adapters use the same tools under their respective permissions.

## Model and backend responsibilities

1. The model identifies the intent and proposes a structured query. It asks a short follow-up when an account, period or scope is ambiguous. Resolve unambiguous relative dates using the reporting calendar.
2. An authenticated financial tool returns posted income, expenses, category changes, budget totals, net worth or goal progress as requested. Start with monthly cash flow and spending comparisons. Reuse the existing distinctions between gross and net spending, actual and projected installments, and transfers and expenses. Compare periods with an explicit cutoff when a month is still open. [Financial report semantics](../architecture.md#manual-ledger)
3. The assistant presents figures from the tool result in BRL, labels estimates and missing history, and offers an approved report link. Keep numbers in structured renderable fields where practical. Where the answer includes narrative, validate any numerical claims against the returned facts before sending them.

## Proposed touchpoints and acceptance

Build a private assistant entry point in Next.js and a read-only tool set in FastAPI. Reuse the [financial report data](../../frontend/src/data/financial-reports.tsx), [spending logic](../../frontend/src/lib/finance.ts) and [report links](../../frontend/src/lib/report-links.ts) through the service boundary described in [agent architecture](architecture.md).

Test that a partially reimbursed purchase, a card payment, a transfer and a later installment give the same totals and dates as the corresponding report. Cover incomplete provider history, no matching entries, tool failure and a follow-up that changes the comparison period. The model should say when the requested comparison is unavailable and show any usable partial data clearly.
