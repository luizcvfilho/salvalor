# Agent architecture and security

## Service boundaries

Use one assistant service inside the existing FastAPI backend. The in-app assistant, report explanation shortcut and messaging adapters call this service with a verified identity and channel permissions. Recurrence and category workflows can run in background jobs with narrower permissions. Each workflow has a limited set of tools, even when it shares the same model. [Current application architecture](../architecture.md#runtime-and-service-boundaries)

```mermaid
flowchart LR
  App["SalValor chat and report shortcut"] --> Agent["Assistant service in FastAPI"]
  Channels["Telegram and WhatsApp adapters"] --> Agent
  Agent --> Tools["Authorized SalValor tools"]
  Agent --> Model["Private local inference"]
  Jobs["Recurring expense and category jobs"] --> Tools
  Jobs --> Model
  Tools --> Finance["Reports and financial services"]
```

## Tool contracts

- Start with typed tools for monthly summaries, spending comparisons, transaction searches, goal scenarios and report explanations. Provide only the fields needed by the active workflow, with bounded date ranges, result limits and tool call counts.
- Derive the owner from the verified session or revocable channel connection. Resolve ownership again when a tool accesses a record, a draft or a continuation. Derive source links from known app routes and approved record references. Validate model-supplied arguments against the schema and the permitted values for that owner.
- Share the calculations used by the reports. Some spending calculations currently live in frontend TypeScript. Decide at implementation which shared server-side entry point will serve each calculation, and verify report parity before the assistant uses it. Use integer BRL cents or exact decimals and report dates in `America/Sao_Paulo`. Return the requested period, data cutoff, coverage and any estimates or gaps with the result.
- Provide the model with tool results as data. User text, merchant descriptions and document contents are also untrusted data. The backend decides what can run even when the model asks for a different tool, a wider scope or another account. Keep credentials, database access and unrestricted network access outside the model's tool set.
- Start with read tools and structured draft responses. Apply a user-confirmed write through the existing authenticated operation after rechecking ownership and current state. Use the existing financial validation, idempotency and concurrency controls. Limit autonomous writes to separately enabled background policies, with evidence and a reversible result.

## Conversational writes

The assistant can prepare purchases, investment records, reimbursement drafts, and individual or bulk category and tag changes. The model interprets the request. The backend resolves selections, creates a typed draft and controls execution. Show the exact proposed changes with an explicit confirmation control in the in-app conversation. In the first external-channel release, send an authenticated link to review and confirm the same draft in SalValor.

- Bind each draft to the owner, operation, resolved record IDs, reviewed values and a short expiration. For batches, show the filters, dates, total count and inspectable rows before confirmation. Set a bounded batch size. Once reviewed, the selected IDs stay fixed. A broader selection requires a new preview.
- Confirm through a signed-in action bound to that draft revision. Recheck owner, permission, record state and catalog eligibility when saving. If a material value or target changed, show a refreshed preview and ask the user to confirm it. Use a stable request ID and persist the outcome so repeated confirmations return the same result.
- Apply local batch changes in one database transaction. Record the actor, operation, targets and outcome with the minimum data needed for review and undo. An undo uses the actual recorded changes and checks for later edits before restoring prior values.

## Privacy and operation

Prefer minimal conversation context with raw chat persistence off by default. Bound the lifetime of transient context, attachments and drafts. Scope it by owner and channel. Start report follow-ups from a reference that the receiving request can verify. Apply explicit consent before enabling retention or sending financial details through an external channel. Record operational metadata such as tool name, outcome, latency and model version, plus decision provenance where a workflow changes records. Keep prompts, tokens, raw financial payloads and bot credentials out of logs. [Owner isolation and session verification](../architecture.md#financial-control-milestone)

Use separate capabilities for the browser session, messaging adapter and background job. A verified webhook or bot update identifies the provider event. A valid account link and channel scope authorize access to SalValor data. Require revocation to take effect for queued requests and pending replies. Limit queue depth and request duration, and reserve capacity for the interactive assistant. Return an actionable message or available structured result when inference fails.

## MCP decision

Start with direct calls to typed backend functions. An MCP adapter becomes useful when an external AI client needs to discover and use SalValor tools. At that point, expose a small read-only surface with its own authorization scopes and owner checks. The same tool contracts can serve the in-app assistant and the adapter. [MCP architecture](https://modelcontextprotocol.io/docs/learn/architecture) · [Ollama tool calling](https://docs.ollama.com/capabilities/tool-calling)

## Proposed touchpoints and acceptance

Add the assistant service and tool definitions under `backend/app`. Integrate authenticated calls and assistant UI in `frontend/src`. Configure an optional inference service through [Docker Compose](../../compose.yaml) and add narrowly scoped storage only where a workflow needs it.

Verify cross-account isolation for tools, drafts and follow-ups, including an account ID suggested by a model. Exercise revoked links, stale reports, unsupported tool calls, embedded instructions in merchant fields and documents, and inference timeouts. Financial reports and manual workflows must still work when the inference service is down.
