# SalValor AI assistant plan

This proposal covers the features discussed for review before implementation. One SalValor assistant handles conversations in the app and through channel adapters. It can consult reports, record new entries, and apply categories and tags to selected transactions after confirmation. Background workflows handle recurring expenses and category suggestions. The main interface shortcut for AI is “Entender este valor”, which opens the same assistant with the report already selected.

## Design and operating decisions

| Plan | Decision |
| --- | --- |
| [Agent architecture and security](architecture.md) | FastAPI orchestrates typed tools. SalValor authorizes each call and calculates financial results. MCP is an optional adapter for future external clients. |
| [Local models and evaluation](local-models.md) | Start with one local text model. Compare candidate sizes on the target server. Use a vision-capable model for receipts and revisit training based on measured errors. |

## Capabilities

| Plan | Where it starts | First release |
| --- | --- | --- |
| [Financial chat and summaries](financial-chat.md) | Assistant in SalValor, then external channels | Read-only questions on financial reports |
| [Financial recommendations](recommendations.md) | Conversation | Explain budget, spending and goal scenarios calculated by SalValor |
| [Report explanations](report-explanations.md) | “Entender este valor” | Explain incomplete or estimated values in “Patrimônio” and link to the relevant record |
| [Recurring expenses](recurring-expenses.md) | Background processing in “Despesas fixas” | Suggest matches and new recurring expenses, then automate validated cases |
| [Transaction categories](categories.md) | Background processing and conversation | Apply an owner-confirmed category to one or more transactions and suggest categories for eligible expenses |
| [Transaction tags](transaction-tags.md) | Conversation | Apply a tag to purchases selected by period, filters, or an explicit list |
| [Natural-language search](natural-language-search.md) | Conversation | Open “Lançamentos” with visible filters based on the request |
| [New purchases and ledger entries](ledger-entry.md) | Conversation | Record a confirmed manual purchase, followed by other supported ledger entry types |
| [New investments and movements](investment-entry.md) | Conversation | Register a manual asset and record confirmed contributions or redemptions |
| [Reimbursement drafts](reimbursements.md) | Conversation | Prepare a split or propose a credit link for review in “A receber” |
| [Receipt capture](receipt-capture.md) | Conversation with an attachment | Read a receipt and prepare a draft or surface a possible duplicate |
| [Telegram](telegram.md) | Private bot conversation | Account linking, approved messages and authenticated app links |
| [WhatsApp](whatsapp.md) | Private bot conversation | Same assistant through the official Cloud API, subject to platform eligibility and pricing |

## Proposed rollout

1. **Local pilot.** Set up a private inference service and a small set of typed tools. Compare the model against synthetic finance cases on the target server. Verify that SalValor works when inference is unavailable.
2. **In-app assistant.** Ship read-only chat, natural-language filters and “Entender este valor” in “Patrimônio”. Add grounded recommendations once summary and scenario results match the reports. Extend report explanations to “Investimentos” and spending with reimbursements.
3. **Background suggestions.** Introduce recurring expense and category suggestions. Measure accuracy and coverage on later months before enabling automatic changes for validated cases. This work can progress independently of the chat interface.
4. **Conversational writes.** Start with purchases and single or bulk category and tag changes. Add other manual ledger entries, investments and reimbursement drafts. Show structured previews and let signed-in users confirm in SalValor. Add receipt extraction after a separate vision benchmark.
5. **External channels.** Pilot Telegram first and WhatsApp next. Generate drafts through conversation as each capability becomes available and use authenticated links for confirmation in the first release. Expand access to summaries, reminders and attachments where account preferences and channel policies support it.

## Review before implementation

- Record the server CPU, RAM and any GPU and VRAM. Confirm an acceptable response time while the reports run.
- Agree on the initial set of tools and the first “Patrimônio” cases. Each capability plan lists its proposed touchpoints and acceptance checks.
- Set the retention period for drafts and channel events, and choose which external message types may include financial values.
- Set the quality threshold and minimum evidence for automatic recurring matches and category assignments after inspecting pilot results.
- Confirm the platform terms, recipient identity and expected message costs before activating each external channel. Add future capabilities to this index with their own scope and release criteria.
