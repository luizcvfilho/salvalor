"use client";

import Accordion from "@mui/material/Accordion";
import AccordionActions from "@mui/material/AccordionActions";
import AccordionDetails from "@mui/material/AccordionDetails";
import AccordionSummary from "@mui/material/AccordionSummary";
import Button from "@mui/material/Button";
import Link from "next/link";
import { SectionNavigation } from "../../components/details/section-navigation";
import { type ReactNode, useId, useRef, useState } from "react";
import { SectionCard } from "../../components/cards/section-card";
import { CategorySelector, TagSelector } from "../../components/details/classification-selectors";
import { CategoryEditor } from "../../components/details/category-editor";
import { DemoRefundDetail, DemoRefunds } from "../../components/details/demo-refunds";
import { ReceivableDetail, ReceivablesList } from "../../components/details/receivable-view";
import { ReceiptEditor, useReceiptAnnotations } from "../../components/details/receipt-annotations";
import { matchesSearch, PeriodFields, ReportMultiSelect, ReportSelect, SearchField, usePeriod } from "../../components/details/report-filters";
import { ReportLayout } from "../../components/details/report-layout";
import { ReportMetrics } from "../../components/details/report-metrics";
import { useReportQuery } from "../../components/details/report-query";
import { TagEditor } from "../../components/details/tag-editor";
import { TagFilter, useTagFilter } from "../../components/details/tag-filter";
import { CategoryChip, TagChip } from "../../components/details/transaction-classification";
import { kindOptions, orderOptions, useCategoryOptions } from "../../components/details/transaction-filters";
import { TransactionReconciliation } from "../../components/details/transaction-reconciliation";
import { InstitutionLabel, orderedTransactions, TransactionTable } from "../../components/details/transaction-table";
import { useControlReady } from "../../components/details/use-control-ready";
import { cardLabel } from "../../data/financial-data";
import { useFinancialReports } from "../../data/financial-reports";
import { bankBalanceImpact, isIncoming, matchesTransactionTags, type Transaction, transactionCategory, transactionCategoryKey, transactionKindLabels, transactionTotals } from "../../lib/finance";
import { formatDate, formatMoney, formatNumericDate, formatSignedMoney } from "../../lib/format";
import { optionValue, optionValues, reportHref, type ReportQueryValues } from "../../lib/report-links";
import { ManualMovementAction } from "./manual-movement-controls";
import styles from "./transactions-page.module.css";

export function TransactionsPage() {
  const { params, href, update } = useReportQuery();
  const tagFilter = useTagFilter(params);
  const { live, reportedTransactions } = useFinancialReports();
  const dashboardMonth = params.get("painelMes");
  const refunds = !live && params.get("aba") === "reembolsos";
  const receivables = live && params.get("aba") === "a-receber";
  const id = params.get("lancamento");
  const period = usePeriod(params);
  const selected = reportedTransactions.find(transaction => transaction.id === id);
  const [search, setSearch] = useState("");
  const transactionHref = (entryId: string) => href({ lancamento: entryId });

  if (id) {
    const fromReceivables = params.get("origem") === "a-receber";
    const query = new URLSearchParams(params);
    query.delete("lancamento");
    query.delete("origem");
    return (
      <ReportLayout
        title={selected?.name ?? "Lançamento indisponível"}
        description={selected ? `${formatNumericDate(selected.date)} · Detalhe do lançamento` : undefined}
        dashboardMonth={dashboardMonth}
        back={fromReceivables ? { href: reportHref("/a-receber", query), label: "Voltar para A receber" } : {
          href: href({ lancamento: undefined }),
          label: receivables ? "Voltar a receber" : refunds ? "Voltar aos reembolsos" : "Voltar aos lançamentos",
        }}
      >
        {selected ? <TransactionDetail key={selected.id} transaction={selected} /> : (
          <SectionCard id="lancamento-ausente" title="Lançamento não encontrado">
            <p className="report-muted">Volte aos lançamentos para selecionar outro item.</p>
          </SectionCard>
        )}
      </ReportLayout>
    );
  }

  return (
    <ReportLayout title="Lançamentos" description="Consulte entradas, saídas e classificações."
      dashboardMonth={dashboardMonth} dashboardTags={tagFilter.query}
      dashboardFilters={{ categoria: params.getAll("categoria") }}
      controls={!refunds && !receivables && (
        <div className="report-filters report-heading-filters">
          <ManualMovementAction />
          <PeriodFields period={period} update={update} compact />
          {tagFilter.tags.length > 0 && <div className={styles.desktopTags}>
            <TagFilter tags={tagFilter.tags} selected={tagFilter.selected} onChange={values => update({ etiquetas: values.join(",") || undefined })} />
          </div>}
        </div>
      )}>
      <SectionNavigation section="extrato" label="Detalhes do extrato" />
      {receivables ? <ReceivablesList transactionHref={transactionHref} /> : refunds ? <DemoRefunds transactionHref={transactionHref} /> : <TransactionLedger period={period} search={search} setSearch={setSearch} tagFilter={tagFilter} />}
    </ReportLayout>
  );
}

type LedgerFilters = {
  types: ReadonlySet<string>;
  banks: ReadonlySet<string>;
  cardIds: ReadonlySet<string>;
  categories: ReadonlySet<string>;
  tags: ReadonlySet<string>;
  order: string;
};

function toggleFilter(selected: ReadonlySet<string>, value: string) {
  const next = new Set(selected);
  if (!value) next.clear();
  else if (next.has(value)) next.delete(value);
  else next.add(value);
  return next;
}

function TransactionLedger({ period, search, setSearch, tagFilter }: {
  period: ReturnType<typeof usePeriod>;
  search: string;
  setSearch: (value: string) => void;
  tagFilter: ReturnType<typeof useTagFilter>;
}) {
  const { params, href, update } = useReportQuery();
  const { live, accounts, cards, archivedAccounts, archivedCards, investments, reportedTransactions, receivableCredits, transactionInstitution } = useFinancialReports();
  const annotations = useReceiptAnnotations(!live);
  const ledgerCategoryOptions = useCategoryOptions(true);
  const typeOptions = live ? kindOptions : kindOptions.filter(option => option.value !== "credit");
  const types = optionValues(params, "tipo", typeOptions);
  const categories = optionValues(params, "categoria", ledgerCategoryOptions);
  const order = optionValue(params.get("ordem"), orderOptions.map(option => option.value), "recent");
  const allCards = [...cards, ...archivedCards];
  const bankOptions = [...new Set([...accounts, ...archivedAccounts, ...allCards, ...investments].map(source => source.bank))]
    .sort((a, b) => a.localeCompare(b, "pt-BR")).map(bank => ({ value: bank, label: bank }));
  const banks = optionValues(params, "banco", bankOptions);
  const cardsForBanks = (selection: ReadonlySet<string>) => allCards.filter(card => !selection.size || selection.has(card.bank));
  const cardIds = optionValues(params, "cartao", cardsForBanks(banks).map(card => ({ value: card.id })));
  const committed = { types, banks, cardIds, categories, tags: tagFilter.selected, order };
  const tagNames = new Map(tagFilter.tags.map(tag => [tag.id, tag.name]));

  function transactionTagNames(transaction: Transaction) {
    return transaction.tagIds?.map(id => tagNames.get(id)) ?? [];
  }

  const candidates = reportedTransactions.flatMap(transaction => {
    const annotation = annotations[transaction.id];
    const origin = transactionInstitution(transaction);
    const receivable = receivableCredits.get(transaction.id);
    const appliedCents = receivable?.appliedCents ?? 0;
    const labels = [
      appliedCents > 0 ? `Reembolso: ${formatMoney(appliedCents)}` : undefined,
      receivable?.surplusCents ? `Excedente: ${formatMoney(receivable.surplusCents)}` : undefined,
    ];
    const tags = [...new Set([...(transaction.tags ?? []), ...(annotation?.tags ?? [])])];
    if (!period.includes(transaction.date)
      || !matchesSearch(search, transaction.name, transactionCategory(transaction), origin?.label, annotation?.classification, ...labels, ...tags, ...transactionTagNames(transaction))) return [];
    return [{ transaction, appliedCents, bank: origin?.bank, annotation: labels.filter(Boolean).join(" · "), classification: annotation?.classification, tags }];
  });

  function matchingRows(filters: LedgerFilters) {
    return candidates.filter(({ transaction, appliedCents, bank }) => {
      const matchesType = !filters.types.size || (filters.types.has("refund") && appliedCents > 0)
        || (filters.types.has(transaction.kind) && (!appliedCents || appliedCents < transaction.amountCents));
      return matchesType && matchesTransactionTags(transaction, filters.tags)
        && (!filters.categories.size || filters.categories.has(transactionCategoryKey(transaction)))
        && (!filters.banks.size || !!bank && filters.banks.has(bank))
        && (!filters.cardIds.size || !!transaction.cardId && filters.cardIds.has(transaction.cardId));
    });
  }

  function applyFilters(filters: LedgerFilters) {
    update({
      tipo: [...filters.types], banco: [...filters.banks], cartao: [...filters.cardIds], categoria: [...filters.categories],
      etiquetas: [...filters.tags].join(",") || undefined, ordem: filters.order === "recent" ? undefined : filters.order,
    });
  }

  function applyFilterChanges(filters: LedgerFilters) {
    const changes: ReportQueryValues = {};
    if (filters.types !== committed.types) changes.tipo = [...filters.types];
    if (filters.banks !== committed.banks) changes.banco = [...filters.banks];
    if (filters.cardIds !== committed.cardIds) changes.cartao = [...filters.cardIds];
    if (filters.categories !== committed.categories) changes.categoria = [...filters.categories];
    if (filters.tags !== committed.tags) changes.etiquetas = [...filters.tags].join(",") || undefined;
    if (filters.order !== committed.order) changes.ordem = filters.order === "recent" ? undefined : filters.order;
    update(changes);
  }

  function toggleCommittedFilter(field: "banks" | "cardIds", value: string) {
    const current = new URLSearchParams(window.location.search);
    const currentBanks = optionValues(current, "banco", bankOptions);
    const currentCards = optionValues(current, "cartao", cardsForBanks(currentBanks).map(card => ({ value: card.id })));
    if (field === "banks") {
      const nextBanks = toggleFilter(currentBanks, value);
      const compatibleCards = cardsForBanks(nextBanks).filter(card => currentCards.has(card.id)).map(card => card.id);
      update({ banco: [...nextBanks], cartao: compatibleCards });
    } else {
      update({ cartao: [...toggleFilter(currentCards, value)] });
    }
  }

  function primaryFilters(filters: LedgerFilters, change: (next: LedgerFilters) => void,
    toggle: (field: "banks" | "cardIds", value: string) => void, labeled = false) {
    const cardOptions = cardsForBanks(filters.banks).map(card => ({ value: card.id, label: cardLabel(card) }));
    return <>
      <ReportMultiSelect label="Tipo" placeholder={labeled ? "Todos" : "Todos os tipos"} clearLabel="Todos os tipos" selectionLabel="Tipos" labeled={labeled}
        selected={filters.types} options={typeOptions} onChange={values => change({ ...filters, types: new Set(values) })} />
      <ReportMultiSelect label="Banco" placeholder={labeled ? "Todos" : "Todos os bancos"} clearLabel="Todos os bancos" selectionLabel="Bancos" labeled={labeled}
        selected={filters.banks} options={bankOptions} onToggle={value => toggle("banks", value)} onChange={values => {
          const nextBanks = new Set(values);
          change({ ...filters, banks: nextBanks, cardIds: new Set(cardsForBanks(nextBanks).filter(card => filters.cardIds.has(card.id)).map(card => card.id)) });
        }} />
      <ReportMultiSelect label="Cartão" placeholder={cardOptions.length ? labeled ? "Todos" : "Todos os cartões" : "Sem cartões"} clearLabel="Todos os cartões"
        selectionLabel="Cartões" selected={filters.cardIds} options={cardOptions} labeled={labeled}
        onToggle={value => toggle("cardIds", value)}
        onChange={values => change({ ...filters, cardIds: new Set(values) })} />
    </>;
  }

  function secondaryFilters(filters: LedgerFilters, change: (next: LedgerFilters) => void, compact = false) {
    return <>
      <ReportMultiSelect label="Categoria" placeholder={compact ? "Todas" : "Todas as categorias"} clearLabel="Todas as categorias" selectionLabel="Categorias"
        selected={filters.categories} options={ledgerCategoryOptions} onChange={values => change({ ...filters, categories: new Set(values) })} labeled />
      <ReportSelect label="Ordenar por" value={filters.order} options={orderOptions} onChange={value => change({ ...filters, order: value })} />
    </>;
  }

  const rows = orderedTransactions(matchingRows(committed), order);
  const totals = transactionTotals(rows.map(row => row.transaction));

  return (
    <div className={styles.ledger}>
      <div className={`report-filters ${styles.primaryFilters}`}>
        <SearchField value={search} onChange={setSearch} compact />
        {primaryFilters(committed, applyFilterChanges, toggleCommittedFilter)}
      </div>
      <LedgerFilterPanel committed={committed} count={filters => matchingRows(filters).length} apply={applyFilters}>
        {(draft, change, updateDraft) => <>
          {primaryFilters(draft, change, (field, value) => updateDraft(current => {
            if (field === "banks") {
              const nextBanks = toggleFilter(current.banks, value);
              return { ...current, banks: nextBanks, cardIds: new Set(cardsForBanks(nextBanks).filter(card => current.cardIds.has(card.id)).map(card => card.id)) };
            }
            return { ...current, cardIds: toggleFilter(current.cardIds, value) };
          }), true)}
          {secondaryFilters(draft, change, true)}
          <TagFilter tags={tagFilter.tags} selected={draft.tags} labeled onChange={values => change({ ...draft, tags: new Set(values) })} />
        </>}
      </LedgerFilterPanel>
      <section id="historico-lancamentos" aria-labelledby="historico-lancamentos-title">
        <ReportMetrics items={[
          { label: "Entradas", value: <span className={styles.incoming}>{formatMoney(totals.incomingCents)}</span> },
          { label: "Saídas", value: <span className={styles.outgoing}>{formatMoney(totals.outgoingCents)}</span> },
          { label: "Total líquido", value: formatMoney(totals.netCents) },
        ]} />
        <div className={styles.panel}>
          <header className={styles.panelHeading}>
            <h2 id="historico-lancamentos-title">Histórico de lançamentos</h2>
          </header>
          <p className="sr-only" role="status">{rows.length} {rows.length === 1 ? "lançamento" : "lançamentos"}</p>
          <details className={styles.secondaryFilters} open={Boolean(categories.size || order !== "recent") || undefined}>
            <summary>Mais filtros</summary>
            <div className="report-filters">
              {secondaryFilters(committed, applyFilterChanges)}
            </div>
          </details>
          <TransactionTable
            label="Lançamentos filtrados"
            list
            rows={rows}
            balanceScope="consolidated"
            getHref={id => href({ lancamento: id })}
            renderCategory={live ? transaction => transaction.kind === "expense" || transaction.kind === "income" ? <CategorySelector transaction={transaction} /> : <CategoryChip categoryKey={transactionCategoryKey(transaction)} label={transactionCategory(transaction)} /> : undefined}
            renderTags={live ? transaction => transaction.tagIds !== undefined ? <TagSelector transaction={transaction} /> : null : undefined}
          />
        </div>
      </section>
    </div>
  );
}

function LedgerFilterPanel({ committed, count, apply, children }: {
  committed: LedgerFilters;
  count: (filters: LedgerFilters) => number;
  apply: (filters: LedgerFilters) => void;
  children: (draft: LedgerFilters, change: (next: LedgerFilters) => void,
    updateDraft: (update: (current: LedgerFilters) => LedgerFilters) => void) => ReactNode;
}) {
  const [draft, setDraft] = useState<LedgerFilters>();
  const ready = useControlReady();
  const panelId = useId();
  const summary = useRef<HTMLButtonElement>(null);
  const active = committed.types.size + committed.banks.size + committed.cardIds.size + committed.categories.size + committed.tags.size
    + Number(committed.order !== "recent");
  const resultCount = draft ? count(draft) : 0;

  function close() {
    setDraft(undefined);
    summary.current?.focus();
  }

  function changeDraft(next: LedgerFilters) {
    setDraft(current => {
      if (!current || !draft) return current;
      return {
        types: next.types !== draft.types ? next.types : current.types,
        banks: next.banks !== draft.banks ? next.banks : current.banks,
        cardIds: next.cardIds !== draft.cardIds ? next.cardIds : current.cardIds,
        categories: next.categories !== draft.categories ? next.categories : current.categories,
        tags: next.tags !== draft.tags ? next.tags : current.tags,
        order: next.order !== draft.order ? next.order : current.order,
      };
    });
  }

  return <Accordion className={styles.mobileFilters} disableGutters elevation={0} disabled={!ready} expanded={!!draft}
    onChange={(_, expanded) => setDraft(expanded ? committed : undefined)} slotProps={{ transition: { unmountOnExit: true } }}>
    <AccordionSummary component="button" ref={summary} id={`${panelId}-summary`} aria-controls={panelId}
      expandIcon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>}>
      Filtros{active > 0 && ` (${active})`}
    </AccordionSummary>
    {draft && <>
      <AccordionDetails className={styles.mobileFilterFields}>{children(draft, changeDraft,
        update => setDraft(current => current ? update(current) : current))}</AccordionDetails>
      <p className={styles.previewCount} role="status">{resultCount.toLocaleString("pt-BR")} {resultCount === 1 ? "lançamento" : "lançamentos"} com estes filtros</p>
      <AccordionActions className={styles.mobileFilterActions} disableSpacing>
        <Button color="secondary" onClick={() => setDraft({ types: new Set(), banks: new Set(), cardIds: new Set(), categories: new Set(), tags: new Set(), order: "recent" })}>Limpar</Button>
        <Button color="secondary" onClick={close}>Fechar</Button>
        <Button color="secondary" variant="contained" onClick={() => { apply(draft); close(); }}>Aplicar filtros</Button>
      </AccordionActions>
    </>}
  </Accordion>;
}

function TransactionDetail({ transaction }: { transaction: Transaction }) {
  const { href } = useReportQuery();
  const { live, tags, transactionInstitution, receivableCredits } = useFinancialReports();
  const annotations = useReceiptAnnotations(!live);
  const origin = transactionInstitution(transaction);
  const impact = bankBalanceImpact(transaction);
  const receivable = receivableCredits.get(transaction.id);

  return (
    <>
      <SectionCard id="detalhe-lancamento" className="report-narrow" title={isIncoming(transaction) ? "Entrada" : "Saída"} description={formatDate(transaction.date)}>
        <ReportMetrics items={[
          { label: "Valor", value: formatSignedMoney(isIncoming(transaction) ? transaction.amountCents : -transaction.amountCents) },
          { label: transaction.accountId ? "Impacto nesta conta" : transaction.investmentId ? "Impacto neste investimento" : "Impacto no saldo em contas", value: impact === 0 ? "Sem efeito" : formatSignedMoney(impact) },
          { label: "Tipo", value: receivable?.appliedCents === transaction.amountCents ? "Reembolso" : transactionKindLabels[transaction.kind] },
          ...(receivable?.appliedCents ? [{ label: "Reembolso", value: formatMoney(receivable.appliedCents) }] : []),
          ...(receivable?.surplusCents ? [{ label: "Excedente", value: formatMoney(receivable.surplusCents) }] : []),
          { label: "Categoria", value: <CategoryChip categoryKey={transactionCategoryKey(transaction)}
            categoryId={transaction.kind === "expense" ? transaction.categoryId : undefined} label={transactionCategory(transaction)} /> },
          ...(origin ? [{ label: "Conta ou cartão", value: <InstitutionLabel bank={origin.bank} detail={origin.detail} /> }] : []),
          ...(transaction.tags?.length ? [{ label: "Etiquetas", value: <span className={styles.tagList}>
            {transaction.tags.map(tag => <TagChip key={tag} id={tag} label={tag} />)}
          </span> }] : []),
        ]} />
        <TransactionReconciliation transaction={transaction} />
        {transaction.manualId && <div className="report-filters">
          <ManualMovementAction transaction={transaction} />
          {transaction.counterpartId && <Link className="report-link report-action" href={href({ lancamento: transaction.counterpartId })}>Ver a outra ponta da transferência</Link>}
        </div>}
      </SectionCard>
      {transaction.kind === "expense" && <CategoryEditor transaction={transaction} />}
      {live && <ReceivableDetail transaction={transaction} />}
      {live && transaction.tagIds !== undefined && (
        <SectionCard id="etiquetas-lancamento" title="Etiquetas">
          <TagEditor entryId={transaction.id} tagIds={transaction.tagIds} tags={tags} />
        </SectionCard>
      )}
      <DemoRefundDetail transaction={transaction} transactionHref={id => href({ lancamento: id })} />
      {!live && (transaction.kind === "income" || transaction.kind === "refund") && (
        <SectionCard id="classificacao-recebimento" title="Classificação e tags">
          <ReceiptEditor id={transaction.id} annotation={annotations[transaction.id]} />
        </SectionCard>
      )}
    </>
  );
}
