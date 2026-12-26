# Natural-language transaction search

## User experience

Ask the assistant “Mostre minhas compras parceladas no cartão em novembro”. It shows the interpreted period and filters and links to the matching report with the filters applied. In the app, the user can inspect and edit the filters on the report. Telegram and WhatsApp can deliver an authenticated link under the same access rules.

## Model and backend responsibilities

Map the request to a structured set of supported filters. Resolve account, card, category and tag names against the owner's authorized options. Ask a question if “meu cartão” matches multiple cards and the choice changes the result. Offer “Lançamentos” or “Gastos por categoria” according to the filters each screen supports. Run the search with the same deterministic filters as the report and build the link from a known route. Surface unsupported filters instead of silently widening the search.

A follow-up such as “Dê a essas compras a etiqueta Viagem” can use the results already shown in the conversation to start a [tag](transaction-tags.md) or [category change](categories.md) preview. Review the affected records and changes before confirming.

## Proposed touchpoints and acceptance

Reuse [report query handling](../../frontend/src/components/details/report-query.ts) and [report links](../../frontend/src/lib/report-links.ts). Test relative dates, accented names, multiple tags, hidden or archived filters, duplicate card names and zero matches. Confirm that the link and the assistant results agree. For external channels, keep sensitive free-text terms and financial identifiers out of exposed links by using an opaque, owner-scoped reference when needed.
