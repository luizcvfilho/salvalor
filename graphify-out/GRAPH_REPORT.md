# Graph Report - Balsave  (2026-12-16)

## Corpus Check
- 196 files · ~163,450 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 15 file(s) not represented in the graph (top: (none) 9, .woff2 2, .example 1)

## Summary
- 1638 nodes · 4687 edges · 100 communities (64 shown, 36 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 65 edges (avg confidence: 0.88)
- Token cost: unavailable (agent usage was not reported)

## Community Hubs (Navigation)
- Classification editors
- Classification prototype
- Identity prototype
- Manual ledger API
- Authentication and backend
- Pluggy and identity
- Tags API
- Account reports
- Category API
- Receivable API
- Frontend dependencies
- Category API tests
- Category storage
- Financial snapshot
- Financial reports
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
- category_api.py / account_options()
- playwright.categories.config.ts / { hostname, port }
- classificacoes/page.tsx / Page()
- app/page.tsx / Home()
- line-chart.tsx / chartScale()
- connect() / tag_api.py
- reconciliation.py / candidate_pair()
- dependencies / better-auth@1.7.27
- assets_balsave_symbol / @mui/material@^9.5.0
- Environment configuration
- Access and navigation
- pg@8.23.1 / category-backend.mjs
- transaction-reconciliation.tsx / Counterpart()
- environment / environment
- category_rule_api.py / _context()
- Locale formatting
- argparse / link_login_email.py
- System architecture
- Alembic migrations / Caddy proxy
- Application features
- compose.yaml / internal
- Balsave application / Better Auth sessions
- load_catalog() / Use the persisted catalog while another request is re
- Database migrations
- assets_balsave_logo_dark / assets_balsave_logo_light
- initial_schema.py / create_tables()
- build / depends_on
- healthcheck / healthcheck
- condition / db
- scripts / build
- application_api_key() / Reuse the server credential with a margin befo
- context / dockerfile
- Visual identity
- image / networks
- Dark brand logo
- Light brand logo
- Dark brand symbol
- Light brand symbol
- Classification concepts
- Ascending financial growth bars / Protection and balance arc
- Categories and rules / Classification prototype
- next.config.mjs / nextConfig
- Inter font license
- Playfair font license
- Balsave emblem / Balsave logo
- Inter font / SIL Open Font License
- Playfair Display font / SIL Open Font License
- postcss.config.mjs / config
- Balsave
- Brand identity
- Brazilian financial conventions
- Sensitive financial data
- Balsave symbol
- Reporting timezone
- Balsave symbol
- Next.js version-specific documentation
- balsave-api

## God Nodes (most connected - your core abstractions)
1. `useFinancialReports()` - 54 edges
2. `SectionCard()` - 51 edges
3. `formatMoney()` - 40 edges
4. `react` - 39 edges
5. `financialRequest()` - 39 edges
6. `normalize_transaction()` - 38 edges
7. `next` - 38 edges
8. `CategoryApiTests` - 37 edges
9. `DashboardPage()` - 35 edges
10. `useReportQuery()` - 33 edges

## Surprising Connections (you probably didn't know these)
- `main()` --indirect_call--> `error()`  [INFERRED]
  backend/app/link_login_email.py → backend/app/auth.py
- `create()` --uses--> `CategoryInput`  [INFERRED]
  backend/app/tag_api.py → backend/app/category_api.py
- `Link` --uses--> `TransactionCategory`  [INFERRED]
  backend/app/receivable_api.py → backend/app/category_api.py
- `Plan` --uses--> `TransactionCategory`  [INFERRED]
  backend/app/receivable_api.py → backend/app/category_api.py
- `TransactionReference` --uses--> `TransactionCategory`  [INFERRED]
  backend/app/tag_api.py → backend/app/category_api.py

## Import Cycles
- None detected.

## Communities (100 total, 36 thin omitted)

### Community 0 - "Classification editors"
Cohesion: 0.06
Nodes (20): category_available(), apply_categories(), _automatic(), month_after(), ObservedInstallment, planned_installments(), purchase_name(), break_even() (+12 more)

### Community 1 - "Classification prototype"
Cohesion: 0.08
Nodes (60): announce(), bankKey(), bankLetters, byId(), catalogEditor(), catalogMeta, catalogSearch, catalogTabs() (+52 more)

### Community 2 - "Identity prototype"
Cohesion: 0.10
Nodes (59): access(), accountExamples, accounts(), applyTheme(), arrowLink(), balancePanel(), bankBadge(), banks (+51 more)

### Community 3 - "Manual ledger API"
Cohesion: 0.13
Nodes (40): BreakdownList(), BreakdownRow, DemoRefundDetail(), DemoRefunds(), RefundAmounts(), RefundCredits(), RefundGroup, refundLabels (+32 more)

### Community 4 - "Authentication and backend"
Cohesion: 0.12
Nodes (44): clientSnapshot(), matchesSearch(), Option, PeriodFields(), readDate(), ReportMultiSelect(), ReportSelect(), SearchField() (+36 more)

### Community 5 - "Pluggy and identity"
Cohesion: 0.07
Nodes (15): available(), Expectation, Link, Plan, save_link(), save_plan(), apply(), lock() (+7 more)

### Community 6 - "Tags API"
Cohesion: 0.09
Nodes (36): CategoryEditor(), save(), sourceLabels, CategorySelector(), create(), save(), nameKey(), Notice (+28 more)

### Community 7 - "Account reports"
Cohesion: 0.10
Nodes (33): CategoryVisual, categoryVisuals, chipColors, defaultCategoryVisuals, buildReports(), balanceChartPoint(), balanceHistory(), canCompare() (+25 more)

### Community 8 - "Category API"
Cohesion: 0.13
Nodes (18): assignments(), _category(), CategoryConflict, CategoryNotFound, CategoryProtected, _check_name(), create_category(), delete_category() (+10 more)

### Community 10 - "Frontend dependencies"
Cohesion: 0.08
Nodes (33): BreakEven, isSupportedRate(), calculate(), rateFormat, rateInputFormat, Scenario, scenarioInput(), money() (+25 more)

### Community 11 - "Category API tests"
Cohesion: 0.13
Nodes (25): authenticate(), registerAccount(), signIn(), signOut(), AccessForm(), Page(), headers, POST() (+17 more)

### Community 12 - "Category storage"
Cohesion: 0.10
Nodes (12): authentication_attempt(), charge_attempt(), client_rate_group(), enforce_rate_limits(), error(), read_attempt(), require_internal(), require_user() (+4 more)

### Community 13 - "Financial snapshot"
Cohesion: 0.16
Nodes (3): main(), connect_admin(), asgi_request()

### Community 14 - "Financial reports"
Cohesion: 0.18
Nodes (20): Account, card_invoice(), day_in_month(), Entry, invoice_due_on(), monthly_balances(), next_month(), project() (+12 more)

### Community 15 - "Receivable editor"
Cohesion: 0.19
Nodes (22): accounts(), authenticate(), create_sandbox(), describe(), visit(), inspect_accounts(), inspect_meu_pluggy(), inspect_sandbox() (+14 more)

### Community 16 - "Report filters"
Cohesion: 0.18
Nodes (20): api_key(), apply_owner_preferences(), cached_owner_snapshot(), Connection, create_token(), empty_owner_snapshot(), include_manual_ledger(), invalidate_owner_snapshot() (+12 more)

### Community 17 - "Purchase simulator"
Cohesion: 0.11
Nodes (16): apply_tags(), assign(), catalog(), create(), delete(), imported_entry(), list_tags(), _lock_assignments() (+8 more)

### Community 18 - "a-receber/page.tsx / Page()"
Cohesion: 0.11
Nodes (21): Page(), Page(), Page(), Page(), Page(), localDate, simulatorSources(), FinancialPage() (+13 more)

### Community 19 - "category-rule-editor.tsx / CategoryRuleEditor()"
Cohesion: 0.16
Nodes (25): CategoryRuleEditor(), ruleMatchLabels, ActionResult, CategoryRuleDraft, CategoryRulePreview, createCategory(), deleteCategory(), failure() (+17 more)

### Community 20 - "financial_snapshot.py / automatic_investment_movement()"
Cohesion: 0.20
Nodes (22): automatic_investment_movement(), bank_code(), calendar_date(), card_installment(), card_sync_date(), cents(), estimate_month_end_balances(), expense_payment_method() (+14 more)

### Community 21 - "load_snapshot() / normalize_transaction()"
Cohesion: 0.11
Nodes (3): load_snapshot(), normalize_transaction(), FinancialSnapshotTests

### Community 22 - "category_rules.py / first_matching_rule()"
Cohesion: 0.14
Nodes (8): first_matching_rule(), normalize_draft(), preview_rule(), rule_matches(), _sort_key(), _uuid(), PersonalCategoryRuleTests, rule()

### Community 23 - "manual_api.py / AccountInput"
Cohesion: 0.16
Nodes (12): AccountInput, archive_account(), ArchiveInput, LedgerInput, manual_status(), MovementInput, remove_account(), report_date() (+4 more)

### Community 24 - "create() / save()"
Cohesion: 0.17
Nodes (21): create(), save(), FinancialFooter(), TagEditor(), create(), rename(), save(), createTag() (+13 more)

### Community 25 - "package.json / devDependencies"
Cohesion: 0.12
Nodes (23): devDependencies, @biomejs/biome@2.6.7, @playwright/test@^1.64.1, postcss@^8.5.0, tailwindcss@^4.0.0, @tailwindcss/postcss@^4.0.0, @types/node@^24.0.0, @types/pg@8.23.1 (+15 more)

### Community 26 - "categorization.py / Resolve provider categories without changing a mov"
Cohesion: 0.13
Nodes (5): resolve_provider_category(), text(), categories(), CategoryCatalogTests, ProviderCategoryTests

### Community 28 - "category_rule_store.py / delete_rule()"
Cohesion: 0.21
Nodes (6): delete_rule(), disable_rule(), list_rules(), _rule(), save_rule(), CategoryRuleStoreTests

### Community 29 - "category_api.py / account_options()"
Cohesion: 0.20
Nodes (12): account_options(), available_expense(), categories(), CategoryDelete, CategoryInput, CategoryUpdate, create_category(), delete_category() (+4 more)

### Community 30 - "playwright.categories.config.ts / { hostname, port }"
Cohesion: 0.10
Nodes (5): { hostname, port }, expect, accounts, snapshot, @playwright/test

### Community 31 - "classificacoes/page.tsx / Page()"
Cohesion: 0.23
Nodes (16): Page(), Page(), Page(), PageHeading(), save(), registerConnection(), saveInvestmentPosition(), saveReconciliation() (+8 more)

### Community 32 - "app/page.tsx / Home()"
Cohesion: 0.22
Nodes (14): Home(), MetricCard(), Props, Props, SectionCard(), RecentTransactions(), Category, SpendingCategories() (+6 more)

### Community 33 - "line-chart.tsx / chartScale()"
Cohesion: 0.15
Nodes (17): chartScale(), ComparedPoint, Comparison, comparisonLabel(), comparisonSegments(), comparisonState(), LineChart(), comparedPoint() (+9 more)

### Community 34 - "connect() / tag_api.py"
Cohesion: 0.21
Nodes (11): connect(), assign(), catalog(), create(), delete(), TagDelete, TagUpdate, TransactionReference (+3 more)

### Community 35 - "reconciliation.py / candidate_pair()"
Cohesion: 0.25
Nodes (8): candidate_pair(), clear_expense_classification(), fingerprint(), position_id(), reconcile(), link(), entry(), ReconciliationTests

### Community 36 - "dependencies / better-auth@1.7.27"
Cohesion: 0.10
Nodes (20): dependencies, better-auth@1.7.27, @emotion/cache@^11.14.0, @emotion/react@^11.14.0, @emotion/styled@^11.14.1, @fontsource-variable/inter@^5.0.0, @fontsource-variable/playfair-display@^5.0.0, kysely@0.29.9 (+12 more)

### Community 37 - "assets_balsave_symbol / @mui/material@^9.5.0"
Cohesion: 0.15
Nodes (13): @mui/material@^9.5.0, metadata, RootLayout(), viewport, SessionViewContext, SessionViewProvider(), onPageShow(), reload() (+5 more)

### Community 38 - "Environment configuration"
Cohesion: 0.25
Nodes (17): PurchaseSimulator(), Results(), ScenarioSummary(), amountText(), Draft, eligibleTransaction(), Expectation, LinkDraft (+9 more)

### Community 39 - "Access and navigation"
Cohesion: 0.11
Nodes (17): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+9 more)

### Community 40 - "pg@8.23.1 / category-backend.mjs"
Cohesion: 0.14
Nodes (13): pg@8.23.1, draftRule(), initialCategories, key, pool, receivableEntries, reconciliationCandidates, reconciliationEntries (+5 more)

### Community 41 - "transaction-reconciliation.tsx / Counterpart()"
Cohesion: 0.14
Nodes (14): Counterpart(), TransactionReconciliation(), compactMoney, compactUnits, currency, formatSignedMoney(), fullDate, fullMonth (+6 more)

### Community 42 - "environment / environment"
Cohesion: 0.14
Nodes (16): environment, environment, BALSAVE_APP_ORIGIN, BALSAVE_AUTH_SECRET, BALSAVE_BACKEND_URL, BALSAVE_BETTER_AUTH_SECRET, BALSAVE_DB_PASSWORD, BALSAVE_IDENTITY_DB_HOST (+8 more)

### Community 43 - "category_rule_api.py / _context()"
Cohesion: 0.28
Nodes (8): _context(), preview_rule(), RuleDraft, RuleSave, RuleUpdate, save_rule(), _today(), update_rule()

### Community 45 - "argparse / link_login_email.py"
Cohesion: 0.23
Nodes (3): link_email(), main(), preview_password()

### Community 46 - "System architecture"
Cohesion: 0.17
Nodes (12): condition, backend, frontend, BALSAVE_TRUSTED_PROXY_CIDRS, condition, depends_on, environment, image (+4 more)

### Community 47 - "Alembic migrations / Caddy proxy"
Cohesion: 0.18
Nodes (11): Alembic migrations, Caddy proxy, Exact monetary amounts, FastAPI backend, Manual ledger, Next.js frontend, Owner-scoped snapshot cache, PostgreSQL database (+3 more)

### Community 48 - "Application features"
Cohesion: 0.27
Nodes (8): Annotation, emptyAnnotation, emptySnapshot(), parseAnnotations(), ReceiptEditor(), save(), storageSnapshot(), useReceiptAnnotations()

### Community 49 - "compose.yaml / internal"
Cohesion: 0.20
Nodes (9): internal, name, networks, database, name, services, volumes, postgres_data (+1 more)

### Community 50 - "Balsave application / Better Auth sessions"
Cohesion: 0.20
Nodes (10): Balsave application, Better Auth sessions, Category resolution, Database migrations, Investment reconciliation, Manual ledger, Meu Pluggy integration, Purchase simulator (+2 more)

### Community 52 - "Database migrations"
Cohesion: 0.22
Nodes (8): command, volumes, target, build, volumes, services, backend, frontend

### Community 53 - "assets_balsave_logo_dark / assets_balsave_logo_light"
Cohesion: 0.36
Nodes (5): Header(), links(), Icon(), sections, SignOutForm()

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

### Community 61 - "context / dockerfile"
Cohesion: 0.33
Nodes (6): context, dockerfile, build, networks, restart, frontend

### Community 63 - "image / networks"
Cohesion: 0.40
Nodes (5): image, networks, restart, volumes, db

### Community 64 - "Dark brand logo"
Cohesion: 0.40
Nodes (5): Category and tag chips, Responsive navigation, Theme colors, Typography, Visual identity prototype

### Community 66 - "Dark brand symbol"
Cohesion: 0.50
Nodes (4): Ascending arrow, Balsave logo, Balsave monogram, Balsave wordmark

### Community 67 - "Light brand symbol"
Cohesion: 0.50
Nodes (4): Ascending arrow, Balsave logo, Balsave monogram, Balsave wordmark

### Community 68 - "Classification concepts"
Cohesion: 0.50
Nodes (4): Ascending financial growth bars, Protection and balance arc, Stable base and horizon, Balsave symbol

### Community 69 - "Ascending financial growth bars / Protection and balance arc"
Cohesion: 0.50
Nodes (4): Ascending financial growth bars, Protection and balance arc, Stable base and horizon, Balsave symbol

### Community 70 - "Categories and rules / Classification prototype"
Cohesion: 0.50
Nodes (4): Categories and rules, Classification prototype, Statement, Tags

### Community 85 - "Inter font license"
Cohesion: 0.67
Nodes (3): Desktop navigation, Mobile navigation, Visual identity prototype

## Knowledge Gaps
- **54 isolated node(s):** `balsave-api`, `Balsave`, `Sensitive financial data`, `Brand identity`, `Brazilian financial conventions` (+49 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 465 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **36 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `CategoryApiTests` connect `Receivable API` to `Financial snapshot`?**
  _High betweenness centrality (0.022) - this node is a cross-community bridge._
- **What connects `balsave-api`, `Balsave`, `Sensitive financial data` to the rest of the system?**
  _54 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Classification editors` be split into smaller, more focused modules?**
  _Cohesion score 0.06126331811263318 - nodes in this community are weakly interconnected._
- **Why does `next` connect `Manual ledger API` to `app/page.tsx / Home()`, `dependencies / better-auth@1.7.27`, `assets_balsave_symbol / @mui/material@^9.5.0`, `Tags API`, `Environment configuration`, `Authentication and backend`, `transaction-reconciliation.tsx / Counterpart()`, `Frontend dependencies`, `Category API tests`, `a-receber/page.tsx / Page()`, `category-rule-editor.tsx / CategoryRuleEditor()`, `assets_balsave_logo_dark / assets_balsave_logo_light`, `create() / save()`, `package.json / devDependencies`, `classificacoes/page.tsx / Page()`?**
  _High betweenness centrality (0.020) - this node is a cross-community bridge._
- **Should `Classification prototype` be split into smaller, more focused modules?**
  _Cohesion score 0.08306010928961749 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Tags API` to `app/page.tsx / Home()`, `line-chart.tsx / chartScale()`, `Manual ledger API`, `dependencies / better-auth@1.7.27`, `Authentication and backend`, `Environment configuration`, `Account reports`, `assets_balsave_symbol / @mui/material@^9.5.0`, `transaction-reconciliation.tsx / Counterpart()`, `Frontend dependencies`, `Category API tests`, `Application features`, `a-receber/page.tsx / Page()`, `category-rule-editor.tsx / CategoryRuleEditor()`, `create() / save()`, `package.json / devDependencies`, `classificacoes/page.tsx / Page()`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._
- **Should `Identity prototype` be split into smaller, more focused modules?**
  _Cohesion score 0.10273224043715846 - nodes in this community are weakly interconnected._