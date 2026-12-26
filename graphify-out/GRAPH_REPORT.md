# Graph Report - SalValor  (2026-12-26)

## Corpus Check
- 277 files · ~208,809 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 15 file(s) not represented in the graph (top: (none) 9, .woff2 2, .example 1)

## Summary
- 2225 nodes · 6640 edges · 123 communities (84 shown, 39 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 79 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `2627a491`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- apply_categories
- salvalor-classifications/prototype.js
- salvalor-identity/prototype.js
- useFinancialReports
- transactions-page.tsx
- Pluggy and identity
- react
- Account reports
- Category API
- Receivable API
- manual-actions.ts
- Category API tests
- Category storage
- datetime
- investment_api.py
- Receivable editor
- Report filters
- Purchase simulator
- a-receber/page.tsx / Page()
- category-rule-editor.tsx / CategoryRuleEditor()
- financial_snapshot.py / automatic_investment_movement()
- load_snapshot() / normalize_transaction()
- category_rules.py / first_matching_rule()
- manual_api.py / AccountInput
- create() / save()
- package.json / devDependencies
- categorization.py / Resolve provider categories without changing a mov
- ManualFinanceTests / .test_invoice_dates_respect_closing_day_and_short
- category_rule_store.py / delete_rule()
- connect
- @playwright/test
- connect-button.tsx
- SectionCard
- line-chart.tsx / chartScale()
- net_worth_api.py
- reconciliation.py / candidate_pair()
- dependencies / better-auth@1.7.27
- layout.tsx
- report
- Access and navigation
- pg@8.23.1 / category-backend.mjs
- transaction-table.tsx
- environment / environment
- category_rule_api.py / _context()
- Locale formatting
- fixed_expense_api.py
- System architecture
- Alembic migrations / Caddy proxy
- Application features
- compose.yaml / internal
- SalValor application / Better Auth sessions
- load_catalog() / Use the persisted catalog while another request is re
- Database migrations
- simulator.py
- initial_schema.py / create_tables()
- build / depends_on
- healthcheck / healthcheck
- condition / db
- scripts / build
- next
- context / dockerfile
- Visual identity
- image / networks
- goal_api.py
- financialRequest
- installment_planning.py
- pluggy_valuations.py
- CategoryStoreTests
- FixedExpenseIntegrationTests
- next.config.mjs / nextConfig
- GoalsIntegrationTests
- recurring-expenses.md
- investment-actions.ts
- simulator-sources.ts
- Agent architecture and security
- receivable-actions.ts
- postcss.config.mjs / config
- SalValor
- Brand identity
- Brazilian financial conventions
- Sensitive financial data
- Transaction categories
- Reporting timezone
- Local models and evaluation
- Next.js version-specific documentation
- SalValor AI assistant plan
- report-explanations.md
- Financial chat and summaries
- Investment records in conversation
- Purchases and manual ledger entries in conversation
- Natural-language transaction search
- Receipt capture
- Reimbursement drafts
- Telegram channel
- Transaction tags in conversation
- WhatsApp channel
- SalValor visual identity proposal
- salvalor-api

## God Nodes (most connected - your core abstractions)
1. `useFinancialReports()` - 69 edges
2. `SectionCard()` - 68 edges
3. `financialRequest()` - 65 edges
4. `formatMoney()` - 58 edges
5. `response()` - 53 edges
6. `connect()` - 52 edges
7. `react` - 52 edges
8. `next` - 45 edges
9. `DashboardPage()` - 45 edges
10. `ReportInput()` - 44 edges

## Surprising Connections (you probably didn't know these)
- `main()` --indirect_call--> `error()`  [INFERRED]
  backend/app/link_login_email.py → backend/app/auth.py
- `create_token()` --indirect_call--> `error()`  [INFERRED]
  backend/app/pluggy_preview.py → backend/app/auth.py
- `Expense` --uses--> `TransactionCategory`  [INFERRED]
  backend/app/fixed_expense_api.py → backend/app/category_api.py
- `Match` --uses--> `TransactionCategory`  [INFERRED]
  backend/app/fixed_expense_api.py → backend/app/category_api.py
- `Link` --uses--> `TransactionCategory`  [INFERRED]
  backend/app/receivable_api.py → backend/app/category_api.py

## Import Cycles
- None detected.

## Communities (123 total, 39 thin omitted)

### Community 0 - "apply_categories"
Cohesion: 0.13
Nodes (4): category_available(), apply_categories(), _automatic(), CategoryResolutionTests

### Community 1 - "salvalor-classifications/prototype.js"
Cohesion: 0.08
Nodes (60): announce(), bankKey(), bankLetters, byId(), catalogEditor(), catalogMeta, catalogSearch, catalogTabs() (+52 more)

### Community 2 - "salvalor-identity/prototype.js"
Cohesion: 0.10
Nodes (59): access(), accountExamples, accounts(), applyTheme(), arrowLink(), balancePanel(), bankBadge(), banks (+51 more)

### Community 3 - "useFinancialReports"
Cohesion: 0.15
Nodes (30): Page(), BreakdownList(), BreakdownRow, Props, InvestmentDetail(), ReportMetrics(), useFinancialReports(), summarizeCards() (+22 more)

### Community 4 - "transactions-page.tsx"
Cohesion: 0.08
Nodes (63): Page(), DemoRefundDetail(), DemoRefunds(), RefundAmounts(), RefundCredits(), RefundGroup, refundLabels, statusOptions (+55 more)

### Community 5 - "Pluggy and identity"
Cohesion: 0.08
Nodes (14): available(), Expectation, Link, Plan, save_link(), save_plan(), apply(), replace_plan() (+6 more)

### Community 6 - "react"
Cohesion: 0.08
Nodes (65): Page(), Props, CategoryEditor(), sourceLabels, CategoryRuleEditor(), ruleMatchLabels, NativeSelectField(), amountText() (+57 more)

### Community 7 - "Account reports"
Cohesion: 0.10
Nodes (39): BalanceSnapshot, ManualAccount, PlannedInstallment, ReportAccount, ReportCard, ReportInvestment, buildReports(), balanceChartPoint() (+31 more)

### Community 8 - "Category API"
Cohesion: 0.18
Nodes (15): assignments(), _category(), CategoryBudgeted, CategoryConflict, CategoryProtected, _check_name(), create_category(), delete_category() (+7 more)

### Community 9 - "Receivable API"
Cohesion: 0.11
Nodes (3): asgi_request(), CategoryApiTests, load()

### Community 10 - "manual-actions.ts"
Cohesion: 0.30
Nodes (11): field(), invalidInput, Path, removeManualAccount(), Result, save(), saveManualAccount(), saveManualMovement() (+3 more)

### Community 11 - "Category API tests"
Cohesion: 0.13
Nodes (27): authenticate(), registerAccount(), signIn(), signOut(), AccessForm(), Page(), Page(), headers (+19 more)

### Community 12 - "Category storage"
Cohesion: 0.11
Nodes (12): authentication_attempt(), charge_attempt(), client_rate_group(), enforce_rate_limits(), error(), read_attempt(), require_internal(), require_user() (+4 more)

### Community 13 - "datetime"
Cohesion: 0.10
Nodes (5): main(), connect_admin(), link_email(), main(), preview_password()

### Community 14 - "investment_api.py"
Cohesion: 0.05
Nodes (51): asset(), Asset, AssetRemoval, concentration_preferences(), ConcentrationPreferences, decimal_value(), Input, list_investments() (+43 more)

### Community 15 - "Receivable editor"
Cohesion: 0.07
Nodes (29): accounts(), application_api_key(), authenticate(), categories(), create_sandbox(), describe(), visit(), inspect_accounts() (+21 more)

### Community 16 - "Report filters"
Cohesion: 0.16
Nodes (21): performance(), api_key(), apply_owner_preferences(), cached_owner_snapshot(), Connection, create_token(), empty_owner_snapshot(), include_manual_ledger() (+13 more)

### Community 17 - "Purchase simulator"
Cohesion: 0.12
Nodes (16): apply_tags(), assign(), catalog(), create(), delete(), imported_entry(), list_tags(), _lock_assignments() (+8 more)

### Community 18 - "a-receber/page.tsx / Page()"
Cohesion: 0.11
Nodes (23): Page(), Page(), Page(), Page(), Page(), Page(), localDate, FinancialPage() (+15 more)

### Community 19 - "category-rule-editor.tsx / CategoryRuleEditor()"
Cohesion: 0.16
Nodes (20): save(), create(), save(), ActionResult, CategoryRuleDraft, CategoryRulePreview, createCategory(), deleteCategory() (+12 more)

### Community 20 - "financial_snapshot.py / automatic_investment_movement()"
Cohesion: 0.17
Nodes (22): automatic_investment_movement(), bank_code(), calendar_date(), card_installment(), card_sync_date(), cents(), estimate_month_end_balances(), expense_payment_method() (+14 more)

### Community 21 - "load_snapshot() / normalize_transaction()"
Cohesion: 0.12
Nodes (3): load_snapshot(), normalize_transaction(), FinancialSnapshotTests

### Community 22 - "category_rules.py / first_matching_rule()"
Cohesion: 0.14
Nodes (8): first_matching_rule(), normalize_draft(), preview_rule(), rule_matches(), _sort_key(), _uuid(), PersonalCategoryRuleTests, rule()

### Community 23 - "manual_api.py / AccountInput"
Cohesion: 0.16
Nodes (12): AccountInput, archive_account(), ArchiveInput, LedgerInput, manual_status(), MovementInput, remove_account(), report_date() (+4 more)

### Community 24 - "create() / save()"
Cohesion: 0.21
Nodes (16): create(), save(), TagEditor(), create(), rename(), save(), createTag(), deleteTag() (+8 more)

### Community 25 - "package.json / devDependencies"
Cohesion: 0.12
Nodes (23): devDependencies, @biomejs/biome@2.6.7, @playwright/test@^1.64.1, postcss@^8.5.0, tailwindcss@^4.0.0, @tailwindcss/postcss@^4.0.0, @types/node@^24.0.0, @types/pg@8.23.1 (+15 more)

### Community 26 - "categorization.py / Resolve provider categories without changing a mov"
Cohesion: 0.18
Nodes (3): resolve_provider_category(), text(), ProviderCategoryTests

### Community 27 - "ManualFinanceTests / .test_invoice_dates_respect_closing_day_and_short"
Cohesion: 0.22
Nodes (3): InvestmentIntegrationTests, ManualFinanceTests, ManualLedgerTests

### Community 28 - "category_rule_store.py / delete_rule()"
Cohesion: 0.20
Nodes (7): delete_rule(), disable_rule(), list_rules(), _rule(), save_rule(), CategoryNotFound, CategoryRuleStoreTests

### Community 29 - "connect"
Cohesion: 0.11
Nodes (23): account_options(), available_transaction(), categories(), CategoryDelete, CategoryInput, CategoryUpdate, create_category(), delete_category() (+15 more)

### Community 30 - "@playwright/test"
Cohesion: 0.06
Nodes (14): { hostname, port }, Goal, GoalInput, Projection, ProjectionResult, Resource, saveAllocation(), saveGoal() (+6 more)

### Community 31 - "connect-button.tsx"
Cohesion: 0.19
Nodes (9): save(), registerConnection(), saveInvestmentPosition(), saveReconciliation(), startConnection(), ConnectButton(), connect(), WidgetOptions (+1 more)

### Community 32 - "SectionCard"
Cohesion: 0.07
Nodes (47): Home(), BreakEven, isSupportedRate(), PurchaseSimulator(), calculate(), rateFormat, rateInputFormat, Results() (+39 more)

### Community 33 - "line-chart.tsx / chartScale()"
Cohesion: 0.14
Nodes (18): chartScale(), ComparedPoint, Comparison, comparisonLabel(), comparisonSegments(), comparisonState(), LineChart(), comparedPoint() (+10 more)

### Community 34 - "net_worth_api.py"
Cohesion: 0.08
Nodes (23): apply_card_debts(), apply_decisions(), CardDebt, get_report(), ItemKey, manual_components(), month_end(), overlap_pairs() (+15 more)

### Community 35 - "reconciliation.py / candidate_pair()"
Cohesion: 0.24
Nodes (8): candidate_pair(), clear_expense_classification(), fingerprint(), position_id(), reconcile(), link(), entry(), ReconciliationTests

### Community 36 - "dependencies / better-auth@1.7.27"
Cohesion: 0.10
Nodes (21): dependencies, better-auth@1.7.27, @emotion/cache@^11.14.0, @emotion/react@^11.14.0, @emotion/styled@^11.14.1, @fontsource-variable/inter@^5.0.0, @fontsource-variable/playfair-display@^5.0.0, kysely@0.29.9 (+13 more)

### Community 37 - "layout.tsx"
Cohesion: 0.09
Nodes (25): metadata, RootLayout(), viewport, Brand(), Header(), links(), Icon(), mobilePrimaryRoutes (+17 more)

### Community 38 - "report"
Cohesion: 0.09
Nodes (11): calculate_performance(), manual_value(), report(), _report(), _report_once(), InvestmentPerformanceTests, asset(), capture() (+3 more)

### Community 39 - "Access and navigation"
Cohesion: 0.11
Nodes (17): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+9 more)

### Community 40 - "pg@8.23.1 / category-backend.mjs"
Cohesion: 0.14
Nodes (13): pg@8.23.1, draftRule(), initialCategories, key, pool, receivableEntries, reconciliationCandidates, reconciliationEntries (+5 more)

### Community 41 - "transaction-table.tsx"
Cohesion: 0.10
Nodes (34): CategorySelector(), nameKey(), Notice, searchKey(), SelectorPopover(), TagSelector(), CategoryChip(), CategoryIcon() (+26 more)

### Community 42 - "environment / environment"
Cohesion: 0.14
Nodes (16): environment, environment, DB_HOST, PLUGGY_CLIENT_ID, PLUGGY_CLIENT_SECRET, POSTGRES_DB, POSTGRES_PASSWORD, SALVALOR_APP_ORIGIN (+8 more)

### Community 43 - "category_rule_api.py / _context()"
Cohesion: 0.25
Nodes (8): _context(), preview_rule(), RuleDraft, RuleSave, RuleUpdate, save_rule(), _today(), update_rule()

### Community 45 - "fixed_expense_api.py"
Cohesion: 0.09
Nodes (18): Budget, BudgetKey, list_budgets(), parse_month(), remove_budget(), save_budget(), delete_expense(), Expense (+10 more)

### Community 46 - "System architecture"
Cohesion: 0.17
Nodes (12): condition, backend, frontend, SALVALOR_TRUSTED_PROXY_CIDRS, condition, depends_on, environment, image (+4 more)

### Community 47 - "Alembic migrations / Caddy proxy"
Cohesion: 0.18
Nodes (11): Alembic migrations, Caddy proxy, Exact monetary amounts, FastAPI backend, Manual ledger, Next.js frontend, Owner-scoped snapshot cache, PostgreSQL database (+3 more)

### Community 48 - "Application features"
Cohesion: 0.27
Nodes (8): Annotation, emptyAnnotation, emptySnapshot(), parseAnnotations(), ReceiptEditor(), save(), storageSnapshot(), useReceiptAnnotations()

### Community 49 - "compose.yaml / internal"
Cohesion: 0.20
Nodes (9): internal, name, networks, database, name, services, volumes, postgres_data (+1 more)

### Community 50 - "SalValor application / Better Auth sessions"
Cohesion: 0.20
Nodes (10): SalValor application, Better Auth sessions, Category resolution, Database migrations, Investment reconciliation, Manual ledger, Meu Pluggy integration, Purchase simulator (+2 more)

### Community 52 - "Database migrations"
Cohesion: 0.22
Nodes (8): command, volumes, target, build, volumes, services, backend, frontend

### Community 53 - "simulator.py"
Cohesion: 0.11
Nodes (14): simulate(), month_after(), break_even(), advantage_at(), BreakEven, growth(), net_advantage(), project() (+6 more)

### Community 54 - "initial_schema.py / create_tables()"
Cohesion: 0.39
Nodes (3): create_tables(), upgrade(), upgrade()

### Community 55 - "build / depends_on"
Cohesion: 0.25
Nodes (8): build, depends_on, networks, restart, migrate, depends_on, condition, backend

### Community 56 - "healthcheck / healthcheck"
Cohesion: 0.54
Nodes (8): healthcheck, healthcheck, healthcheck, interval, retries, start_period, test, timeout

### Community 57 - "condition / db"
Cohesion: 0.25
Nodes (8): condition, db, build, command, depends_on, networks, restart, migrate

### Community 58 - "scripts / build"
Cohesion: 0.25
Nodes (8): scripts, build, dev, lint, start, test, test:categories, typecheck

### Community 60 - "next"
Cohesion: 0.12
Nodes (18): Page(), Page(), PageHeading(), SectionNavigation(), Budget, loadBudgets(), removeBudget(), saveBudget() (+10 more)

### Community 61 - "context / dockerfile"
Cohesion: 0.33
Nodes (6): context, dockerfile, build, networks, restart, frontend

### Community 63 - "image / networks"
Cohesion: 0.40
Nodes (5): image, networks, restart, volumes, db

### Community 64 - "goal_api.py"
Cohesion: 0.15
Nodes (11): Allocation, compile_resources(), Goal, list_goals(), lock(), Projection, resources(), save_allocation() (+3 more)

### Community 65 - "financialRequest"
Cohesion: 0.12
Nodes (20): ConcentrationPreferences, saveConcentration(), deleteFixedExpense(), FixedExpense, FixedExpenseInput, loadFixedExpenses(), saveFixedMatch(), NetWorthComponent (+12 more)

### Community 66 - "installment_planning.py"
Cohesion: 0.24
Nodes (4): ObservedInstallment, planned_installments(), purchase_name(), InstallmentPlanningTests

### Community 67 - "pluggy_valuations.py"
Cohesion: 0.14
Nodes (6): read(), save(), Connection, PluggyValuationDatabaseTests, PluggyValuationTests, Rows

### Community 69 - "CategoryStoreTests"
Cohesion: 0.20
Nodes (3): load_catalog(), replace_catalog(), CategoryStoreTests

### Community 85 - "recurring-expenses.md"
Cohesion: 0.20
Nodes (8): Financial recommendations, Model and backend responsibilities, Proposed touchpoints and acceptance, User experience, Detect a new recurring series, Match an existing fixed expense, Proposed touchpoints and acceptance, Recurring expenses

### Community 86 - "investment-actions.ts"
Cohesion: 0.42
Nodes (9): decimal(), field(), invalid, removeInvestmentAsset(), Result, save(), saveInvestmentAsset(), saveInvestmentMovement() (+1 more)

### Community 87 - "simulator-sources.ts"
Cohesion: 0.25
Nodes (6): Page(), maxMoney, simulatorSources(), SimulatorSources, accounts, snapshot

### Community 88 - "Agent architecture and security"
Cohesion: 0.29
Nodes (7): Agent architecture and security, Conversational writes, MCP decision, Privacy and operation, Proposed touchpoints and acceptance, Service boundaries, Tool contracts

### Community 89 - "receivable-actions.ts"
Cohesion: 0.38
Nodes (6): Link, Plan, Result, save(), saveReceivableLink(), saveReceivablePlan()

### Community 95 - "Transaction categories"
Cohesion: 0.40
Nodes (5): Background suggestions, Category changes requested in conversation, Existing behavior and initial scope, Proposed touchpoints and acceptance, Transaction categories

### Community 97 - "Local models and evaluation"
Cohesion: 0.40
Nodes (5): Acceptance and open inputs, Initial benchmark, Local models and evaluation, Model allocation, Training decision

### Community 99 - "SalValor AI assistant plan"
Cohesion: 0.40
Nodes (5): Capabilities, Design and operating decisions, Proposed rollout, Review before implementation, SalValor AI assistant plan

### Community 100 - "report-explanations.md"
Cohesion: 0.40
Nodes (4): Contextual report explanations, Model and backend responsibilities, Proposed touchpoints and acceptance, User experience

### Community 101 - "Financial chat and summaries"
Cohesion: 0.50
Nodes (4): Financial chat and summaries, Model and backend responsibilities, Proposed touchpoints and acceptance, User experience

### Community 102 - "Investment records in conversation"
Cohesion: 0.50
Nodes (4): Investment records in conversation, Model and backend responsibilities, Proposed touchpoints and acceptance, User experience

### Community 103 - "Purchases and manual ledger entries in conversation"
Cohesion: 0.50
Nodes (4): Model and backend responsibilities, Proposed touchpoints and acceptance, Purchases and manual ledger entries in conversation, User experience

### Community 104 - "Natural-language transaction search"
Cohesion: 0.50
Nodes (4): Model and backend responsibilities, Natural-language transaction search, Proposed touchpoints and acceptance, User experience

### Community 105 - "Receipt capture"
Cohesion: 0.50
Nodes (4): Model and backend responsibilities, Proposed touchpoints and acceptance, Receipt capture, User experience

### Community 106 - "Reimbursement drafts"
Cohesion: 0.50
Nodes (4): Model and backend responsibilities, Proposed touchpoints and acceptance, Reimbursement drafts, User experience

### Community 107 - "Telegram channel"
Cohesion: 0.50
Nodes (4): Integration, Pilot experience, Proposed touchpoints and acceptance, Telegram channel

### Community 108 - "Transaction tags in conversation"
Cohesion: 0.50
Nodes (4): Model and backend responsibilities, Proposed touchpoints and acceptance, Transaction tags in conversation, User experience

### Community 109 - "WhatsApp channel"
Cohesion: 0.50
Nodes (4): Integration, Pilot experience, Proposed touchpoints and acceptance, WhatsApp channel

### Community 110 - "SalValor visual identity proposal"
Cohesion: 0.50
Nodes (3): Identity, Navigation, SalValor visual identity proposal

## Knowledge Gaps
- **23 isolated node(s):** `salvalor-api`, `Alembic migrations`, `Caddy proxy`, `Exact monetary amounts`, `Next.js frontend` (+18 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 625 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **39 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `services` connect `compose.yaml / internal` to `System architecture`, `build / depends_on`, `condition / db`, `context / dockerfile`, `image / networks`?**
  _High betweenness centrality (0.097) - this node is a cross-community bridge._
- **What connects `salvalor-api`, `Alembic migrations`, `Caddy proxy` to the rest of the system?**
  _23 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `apply_categories` be split into smaller, more focused modules?**
  _Cohesion score 0.1330049261083744 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `SectionCard`, `line-chart.tsx / chartScale()`, `useFinancialReports`, `dependencies / better-auth@1.7.27`, `layout.tsx`, `transactions-page.tsx`, `Account reports`, `transaction-table.tsx`, `Category API tests`, `Application features`, `a-receber/page.tsx / Page()`, `package.json / devDependencies`, `next`, `connect-button.tsx`?**
  _High betweenness centrality (0.053) - this node is a cross-community bridge._
- **Should `salvalor-classifications/prototype.js` be split into smaller, more focused modules?**
  _Cohesion score 0.08306010928961749 - nodes in this community are weakly interconnected._
- **Why does `next` connect `next` to `SectionCard`, `receivable-actions.ts`, `useFinancialReports`, `dependencies / better-auth@1.7.27`, `layout.tsx`, `react`, `transactions-page.tsx`, `transaction-table.tsx`, `manual-actions.ts`, `Category API tests`, `a-receber/page.tsx / Page()`, `category-rule-editor.tsx / CategoryRuleEditor()`, `investment-actions.ts`, `create() / save()`, `package.json / devDependencies`, `connect-button.tsx`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **Should `salvalor-identity/prototype.js` be split into smaller, more focused modules?**
  _Cohesion score 0.10273224043715846 - nodes in this community are weakly interconnected._