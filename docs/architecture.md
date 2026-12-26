# Application foundation

## Runtime and service boundaries

| Component | Implementation |
| --- | --- |
| Web | Next.js App Router, React, TypeScript, Material UI, and Tailwind CSS provide a responsive interface. Shared assets carry the SalValor theme and brand. Better Auth runs in Next.js Server Actions. |
| API | FastAPI serves health and readiness checks, checks session ownership, and handles the manual ledger, Pluggy snapshots and owner preferences. Next.js accesses private APIs through server-side requests. |
| Proxy | Caddy publishes the single host port, bound to `127.0.0.1:8080` by default. It serves Next.js, proxies `/api` and `/api/*` to FastAPI, and blocks browser requests to `/_internal/*`. It overwrites the client-IP header used by the authentication limiter using its trusted-proxy configuration. |
| Database | PostgreSQL runs on a dedicated internal Compose network with the migration job, Next.js, and FastAPI. Its port is available inside that network. The named `postgres_data` volume persists across container recreation and `make down`. |
| Migrations | Compose waits for PostgreSQL to accept the application role's credentials before running the one-shot Alembic job. Next.js and FastAPI start after the job succeeds. Alembic runs as `postgres`. FastAPI connects as `salvalor_app`, a restricted login with per-table grants and no schema ownership or schema creation privilege. Caddy starts after Next.js and FastAPI pass their health checks. |

In demo mode, Next.js supplies the checked-in fixture independently of PostgreSQL. Receipt annotations use browser-local storage only for those fixtures.

The shared application shell shows a sidebar with nested links on desktop and a bottom navigation bar on small screens. The SalValor wordmark appears in the sidebar, and the SV monogram serves the compact header and PWA icons. The dashboard and statement show transactions in a list while keeping their category and detail links. The rebrand retains existing routes, storage keys, and authentication configuration.

## Financial control milestone

Better Auth signs in accounts using a unique normalized email and a salted scrypt password hash. Server Actions call Better Auth's server API. The browser presents a signed session token in a `Secure`, `HttpOnly`, `SameSite=Strict` host-only cookie. Better Auth persists the token in PostgreSQL and enforces an eight-hour lifetime. Private backend requests carry the separate internal service secret and the verified session ID. FastAPI checks the session's expiration and its financial owner on every request. The FastAPI database role can read only the identity and session columns required for this lookup.

Every browser mutation verifies its `Origin` against the configured origin. Private pages carry a session-specific HMAC that Next.js checks before forwarding an action. Browsers with open tabs refresh their view when a tab signals a new session. Registration and login use shared PostgreSQL rate limits scoped to the normalized email and client IP group. The limiter receives the email and operation. Better Auth handles passwords inside Next.js.

FastAPI derives the owner ID from the session for each private route. It retrieves Pluggy history using that owner's connections and stores snapshots in a bounded process cache keyed by owner and connection set. The snapshot lock is scoped to the owner so synchronization cannot hold up another owner's requests. The Pluggy API key is held server-side and reused across calls until refresh. Connect Token issuance has a PostgreSQL-backed quota per owner. Reports, including refund views, use the owner's snapshot, fetched without shared frontend caching. PostgreSQL stores owner-scoped connection references, categories, rules and reconciliation decisions. The ledger schema also enforces ownership on both sides of a refund link.

Migration `0008` introduces a dedicated identity schema and database role. Registration creates a financial owner and Better Auth credentials in a single transaction. PostgreSQL assigns the owner through an insert trigger. The identity role cannot write owner mappings or access financial records. The administrator can [link a legacy login](../README.md#migrate-existing-logins) to its existing owner ID and preserve its scrypt hash. The previous credential tables are restricted to database administrators.

Migration `0009` adds the initial manual account metadata, including institution, opening balance, card limit and archive state.

Migration `0010` stores personal tags and their assignments using the owner and existing provider transaction reference. The write API verifies the transaction against the owner's Pluggy snapshot and validates every selected tag before replacing the assignments in one database transaction. Snapshot responses re-read tag preferences from PostgreSQL so they appear after provider refreshes and across backend workers.

Migration `0011` stores expected amounts by payer and receipt allocations by owner and provider transaction reference. It keeps amounts in integer BRL cents. FastAPI verifies expenses and posted credits from the owner's snapshot. A database transaction lock serializes each owner's updates across workers. Snapshots re-read these records from PostgreSQL and keep saved references available for review when provider records are unavailable.

Migration `0012` lets an expense category assignment store a null category ID when the owner chooses “Remover categoria”. An expense with this preference appears as “Sem categoria” and is skipped by automatic rules. “Usar classificação automática” deletes the preference and restores normal category resolution. The “Etiquetas” catalog reads saved tags and assignment counts directly from PostgreSQL, including when a bank connection is unavailable.

Migration `0013` lets the application role delete tags. “Excluir etiqueta” removes the owner's tag and its saved assignments in one database transaction. The purchase records are retained.

Migration `0014` records prior local category IDs when an owner changes an imported purchase's classification. Deleting a custom category restores each purchase's immediate prior category if it is still in that owner's catalog. Purchases without a recoverable prior category are explicitly left uncategorized. The same transaction deletes rules that point to the category and clears category references on affected purchases. Initial categories are protected by the service.

Migration `0016` records an explicit choice to leave a manual expense uncategorized. Manual expenses use the same category rules and priority as imported expenses. An explicit category or explicit removal takes precedence, followed by a matching personal rule. Imported expenses fall back to their Pluggy classification, while manual expenses fall back to “Sem categoria”. Restoring automatic classification clears the explicit choice. Renaming a category updates its display in historical reports. Archiving retains explicit choices and prevents new assignments, while rules retain the existing archive-date policy. Deleting a category leaves affected manual expenses explicitly uncategorized.

Migration `0017` supports manual transaction IDs in tag assignments. Manual expenses and income can be linked to reimbursement plans and credits, including imported records when their connection is available. Manual edits serialize with reimbursement changes and reject values or dates that invalidate saved links. Removing a manual account also removes tags and reimbursement links for its deleted entries.

Migration `0018` stores owner-scoped investment assets, dated movements and reference prices. Quantities and prices use exact decimals; movement amounts use BRL cents. The latest price on or before the reporting date values the position, and its date and estimated status remain visible. A price older than 30 days is marked stale; a missing price remains unavailable. A zero-quantity position has zero value even without a price. Manual positions are combined with Pluggy positions in the financial snapshot.

An optional linked manual bank account receives a transfer entry in the same database transaction as an investment contribution or redemption. These transfers do not count as income or spending. The investment editor owns the linked entry; account removal is blocked while linked movements exist. Imported account statements are not modified or automatically matched to manual investment movements.

Removing a manual asset deletes its prices, movements, and linked manual cash entries atomically. Affected account balances are recalculated; archived accounts are reactivated if removal leaves an unsettled balance. Pluggy investments and transactions are unaffected.

## Manual ledger

“Contas” and “Cartões” let signed-in users choose “Cadastrar manualmente” or “Conectar via Open Finance”. “Lançamentos” and account or card details accept local movements. The owner can edit them, including both sides of a transfer from either detail. Manual purchases can use an owned category. Accounts with a zero balance and cards with no outstanding balance retain statements when archived. An active card's payment account must first be changed or cleared before that account can be archived.

Migration `0015` adds the balance reference date, card billing days, and owner-scoped payment account and transfer counterpart references. Local accounts have their own UUIDs and empty provider identifiers. A transfer stores a debit and credit in the same database transaction. The balance uses both legs, while the report's income and spending omit the transfer. User-entered opening balances affect the first tracked day's balance and create no income or expense. An existing card balance is treated as opening debt. Purchases are billed by their recorded closing schedule, with billing days clamped to the end of short months. Payments reduce the oldest outstanding invoice first.

The dashboard and spending reports use the same dated transaction snapshot and spending calculations. Category and tag filters apply to transactions and spending; gross or net values and reimbursement tracking apply to spending. The monthly statement summary keeps receipts on their actual dates, while net spending deducts eligible receipts from the original purchase as of the consultation date. Transfers and card payments are omitted from statement summary totals. Income and expenses can both use owner-scoped categories.

Monthly category budgets store an owner, category, first day of the month and exact limit in cents. The budget view uses the same net spending calculation as the reports, including reimbursements received by the consultation date. Unbudgeted category expenses are shown separately and do not consume another category's limit. Archived categories retain their existing budgets; deleting a category with budgets is blocked until those budgets are removed. Revision `0020` enforces category ownership with a composite foreign key.

Spending comparisons use months explicitly declared complete by the data source. When coverage is unavailable, they use observed transaction months, including the earliest, and disclose that coverage is unverified. Months without observed transactions are excluded unless explicitly declared complete. The demo declares its synthetic history. Each comparison applies its own calendar-day cutoff to expenses and deducts reimbursements received by the consultation date.

Manual ledger writes serialize for each owner across backend workers. Each create request uses a stable client-generated ID so a retry can return the already saved result. Each report request reads the ledger from PostgreSQL and combines it with the owner's available provider snapshot. Empty or unavailable connections still leave the local ledger accessible. “Conexões” displays a duplicate-balance warning for users with active manual accounts. Associating a manual account with its imported counterpart requires a separate migration workflow for the overlapping history.

After confirmation, “Remover conta” and “Remover cartão” delete the owned manual record and its entries in the same database transaction. Linked transfers and card payments lose both legs, and other cards using the deleted account lose their default payment account. The ledger reactivates archived counterparts if the deletion leaves them with an unsettled balance.

## Amounts and reporting dates

### Net worth

Net worth combines manual bank balances, manual card debt, manual investment positions, Open Finance balances and separately recorded manual assets and liabilities. Negative bank balances are liabilities. Amounts use exact BRL cents; the total is unavailable when a required amount, date or overlap decision is missing. Manual records use their latest valuation on or before the reporting date. Deleting a manual record also deletes its valuations. An evaluation older than 30 days is identified in the interface. Records before their first valuation are not included.

Open Finance account, investment and card values are captured on successful net-worth reads. Historical reports use the latest capture on or before the requested date and disclose both capture and valuation dates. A report with no earlier capture is incomplete. For a connected card, the estimate uses the larger of the nonnegative account balance and the used limit (credit limit less available credit), when both are available. Either value can represent used credit rather than actual debt, so the estimate is disclosed. A negative reported balance is treated as a credit. A user can enter a dated total debt, which takes precedence until the user restores the provider estimate. Missing balances or dates remain unavailable.

Each potentially overlapping manual and provider resource requires an owner-scoped decision: distinct, duplicate or unknown. Duplicate manual records are excluded; unknown pairs make the total unavailable. Decisions apply from the day they are made and do not silently rewrite earlier reports. Newly observed resources require their own decisions. The user must avoid separately entering other assets and debts already represented by other records. Manual investment transfers linked to a manual account change both positions in one transaction. See [Pluggy account balance documentation](https://docs.pluggy.ai/en/docs/products/accounts).

Manual item and provider valuation records are scoped to the authenticated owner. Provider captures retain only the values, dates, labels and overlap references required to reconstruct net worth. The report uses the local reporting date in America/Sao_Paulo and does not substitute current values for dates before their capture.

The development plan proposed storing BRL amounts as integer cents in PostgreSQL. The existing ledger schema uses exact `numeric(20,6)` amounts with a currency code and a separate debit or credit direction. This preserves source precision up to six decimal places. Python reads these amounts as `Decimal`. Keep this schema for the foundation. The BRL reporting boundary uses integer cents for the demo and frontend calculations. FastAPI converts supported BRL snapshot amounts to cents with decimal `ROUND_HALF_UP` rounding before sending them to the frontend.

`transactions.occurred_on` is a PostgreSQL `date`. The demo's `YYYY-MM-DD` strings and period boundaries represent dates in `America/Sao_Paulo`. For provider data, the API preserves date-only values and converts timestamps to the reporting timezone before selecting the date. The browser formats the resulting date and BRL amounts in `pt-BR`. A linked refund appears as a credit on the receipt date and reduces spending in the original purchase month once the receipt is within the report's cutoff date.

Expected amounts track what is owed. Actual receipts reduce net spending. Each allocated receipt first covers the payer selected for it, then any remainder covers outstanding shares on the same expense. Amounts above the total planned reimbursement are surplus and do not reduce the owner's share. Direct reimbursements with no plan can cover the entire expense. Cash flow keeps each original transaction amount and date.

“Lançamentos” applies the period and other active filters before totaling the displayed amounts. “Visão geral” and “Gastos por categoria” use the same tag matching for spending, including the daily pace, and retain their net spending calculation. Selecting multiple tags matches any selected tag and counts each transaction once. Projected installments are excluded while a tag filter is active.

## Starting history

The reproducible demo starts with June 2026 transactions and runs through November 14, 2026. The fixed history provides a baseline for month comparisons and the October–November refund scenario. Its entries, accounts, cards, categories and event tags are synthetic and shipped with the frontend. A clean database starts with an empty ledger. The current local date is the default for manual entry. The authenticated preview can show earlier records supplied by the provider. If a spreadsheet is supplied later, assess its format from the header and synthetic rows before specifying any import work.

### Portfolio performance

Portfolio return uses Modified Dietz with end-of-day external flows and calendar-day weights. For closing dates `start` and `end`, the return is `(ending value - starting value - net external flows) / (starting value + sum(flow * days remaining / period days))`. Contributions are positive; redemptions and distributed cash leaving the investment portfolio are negative. The calculation uses decimal arithmetic; valuations are rounded to cents and the return to eight fractional digits using half-up rounding. The chart uses the same boundary values as the summary. The result is an approximation, not an exact time-weighted return.

For manual-only portfolios, the report covers the previous month-end through the current reporting date. It reconstructs positions from dated quantities and uses the latest price on or before each boundary; a price predating a subsequent movement is insufficient. Older or estimated prices are disclosed. Manual prices may not reflect taxes or fees. For Pluggy, migration `0019` stores owner-scoped complete-connection captures at synchronization, with each investment's reported balance and reference date. The report considers valuations from the last 365 days and selects the longest compatible interval ending at the latest valuation, including available manual prices and reconciled flows. If an investment appears only in an intermediate capture or an earlier interval lacks usable prices or movements, a later compatible interval can still be used. The latest available total can still be shown with a reference-date warning when the return is unavailable. Captures are removed with their connection or owner. Pluggy's net balances and the user's manual valuations may differ in tax treatment; the interface discloses this limitation.

Pluggy buy, sell, interest distribution and amortization movements use provider-reported net cash where available, with gross amounts as a fallback. Interest credited to an investment is return, not an external contribution; interest paid out is an external withdrawal. Provider-reported tax movements affect the net valuation rather than being treated as external deposits or withdrawals. Matched transfers between investments are excluded; unmatched investment transfers and possible matching manual transfers make the calculation unavailable. The provider does not guarantee complete transaction history within the 365-day window; Open Finance and consolidated metrics are explicitly identified as estimates, with a warning about missing movements. The existing reverse-movement estimates are not substituted for performance valuations. For accurate reconstruction, retain valuations and flows for the full period and establish whether amounts include the same taxes and fees. Pluggy data availability varies by institution.

The investments screen filters the report by all investments, manual assets only, or Open Finance only. Each scope uses its own valuations and external flows; the manual and Open Finance results are partial views, not consolidated returns. Each scope reports insufficient history independently.

## Goal planning

Goals and allocations belong to the authenticated owner. Allocations refer to
manual or Open Finance bank accounts and investment positions and use integer cents. A
transaction-scoped owner lock serializes allocation changes. The sum allocated
from a resource cannot exceed its latest balance at the reporting date. If the
balance later falls below the allocated total, affected goals show funding as
unavailable until allocations are corrected. Investments without a usable
valuation are unavailable; valuations over 30 days old are flagged. Liquidity is
an optional user-entered number of days per allocation. Missing data is not
interpreted as immediate liquidity. Open Finance balances are virtual references; allocations never change provider
balances. Linked investments included in accounts and confirmed duplicate manual
records are excluded. Unresolved overlap decisions block affected allocations.
If provider data fails or balances are missing, the planning total and available
amount are unavailable. If allocations exceed a balance, the total remains
available but the unallocated amount is unavailable. Old valuations are
shown with their dates. The dashboard planning balance includes eligible accounts
and investment positions, not separately recorded assets or card balances.

The current goal state uses the current local reporting date; allocations are not
historical records. Simulations are independent of saved allocations. They use
integer cents and decimal arithmetic, monthly return followed by a contribution on
monthly anniversaries, with month-end dates clamped to the last day. Required
contributions round up to the next cent; intermediate balances are not rounded.
The supported horizon is 1,200 months, with a nonnegative explicit monthly rate
of up to 100%. A zero rate is the default and is not a return forecast.
