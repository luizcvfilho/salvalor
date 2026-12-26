"use client";

import { GoalsSummary } from "../../components/details/goals-summary";
import { NetWorthSummary } from "../../components/details/net-worth-summary";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import LinearProgress from "@mui/material/LinearProgress";
import Popover from "@mui/material/Popover";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import Link from "next/link";
import { useId, useRef, useState } from "react";
import { MetricCard } from "../../components/cards/metric-card";
import { SectionCard } from "../../components/cards/section-card";
import { LineChart } from "../../components/charts/line-chart";
import { RecentTransactions } from "../../components/dashboard/recent-transactions";
import { SpendingCategories } from "../../components/dashboard/spending-categories";
import { ReportMultiSelect, ReportPeriodSelect, ReportSelect } from "../../components/details/report-filters";
import { FinancialFooter, PageHeading } from "../../components/details/report-layout";
import { useReportQuery } from "../../components/details/report-query";
import { useTagFilter } from "../../components/details/tag-filter";
import { useCategoryOptions } from "../../components/details/transaction-filters";
import { accountBalances, cardLabel } from "../../data/financial-data";
import { InvestmentOverlapNotice } from "../../components/details/investment-overlap-notice";
import { useFinancialReports } from "../../data/financial-reports";
import { categoryBreakdown, categoryKeyForLabel, daysInMonth, matchesTransactionTags, previousMonths, spendingByMonth, summarizeBalances, summarizeCards, transactionCategoryKey, transactionTotals } from "../../lib/finance";
import { formatAvailableMoney, formatDate, formatMoney, formatMonthName, formatPercent, formatShortMonth, formatSignedMoney } from "../../lib/format";
import { optionValue, optionValues, reportHref, type ReportQueryValues } from "../../lib/report-links";
import "./dashboard-page.css";

const twoColumns = "repeat(2, minmax(0, 1fr))";

type DashboardFilters = { tags: Set<string>; categories: Set<string>; gross: boolean; hideTracked: boolean };

function toggleSelection(values: Set<string>, value: string) {
  if (!value) return new Set<string>();
  const next = new Set(values);
  if (next.has(value)) next.delete(value);
  else next.add(value);
  return next;
}

function sameFilters(first: DashboardFilters, second: DashboardFilters) {
  const sameSet = (a: Set<string>, b: Set<string>) => a.size === b.size && [...a].every(value => b.has(value));
  return sameSet(first.tags, second.tags) && sameSet(first.categories, second.categories)
    && first.gross === second.gross && first.hideTracked === second.hideTracked;
}

export function DashboardPage() {
  const { params, update } = useReportQuery();
  const tagFilter = useTagFilter(params);
  const categoryOptions = useCategoryOptions();
  const selectedCategories = optionValues(params, "categoria", categoryOptions);
  const gross = params.get("valor") === "bruto";
  const hideTracked = params.get("acompanhamento") === "ocultar";
  const mobile = useMediaQuery("(max-width: 760px)");
  const filterTitleId = useId();
  const discardTitleId = useId();
  const [filterAnchor, setFilterAnchor] = useState<HTMLElement | null>(null);
  const [draft, setDraft] = useState<DashboardFilters | null>(null);
  const [initialFilters, setInitialFilters] = useState<DashboardFilters | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const filterTrigger = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const {
    accounts, asOf, cards: cardList, investments, positions, planningMonths, planningMonthOptions, plannedInstallments, currentMonth, reportedTransactions, receivableGroups, spending, paceChartPoints, comparisonMonths, estimatedSpendingCoverage,
    balanceHistory, balanceChartPoint, failedConnections, failedInvestments, live,
  } = useFinancialReports();
  const currentDay = Number(asOf.slice(8));
  const balances = summarizeBalances(accountBalances(accounts));
  const cards = summarizeCards(cardList);
  const monthlySpending = tagFilter.selected.size || selectedCategories.size || gross || hideTracked
    ? spendingByMonth(reportedTransactions, asOf, tagFilter.selected, receivableGroups, live, gross ? "gross" : "net", hideTracked, selectedCategories) : spending;
  const evolution = balanceHistory();
  const month = optionValue(params.get("mes"), planningMonths, currentMonth);
  const pacePoints = paceChartPoints(month, tagFilter.selected, selectedCategories, gross, hideTracked);
  const comparisonCount = comparisonMonths(month).length;
  const categoryPeriod = categoryBreakdown(monthlySpending, month);
  const monthTransactions = reportedTransactions.filter(transaction => transaction.date.startsWith(month)
    && matchesTransactionTags(transaction, tagFilter.selected)
    && (!selectedCategories.size || selectedCategories.has(transactionCategoryKey(transaction))));
  const previewCount = draft ? reportedTransactions.filter(transaction => transaction.date.startsWith(month)
    && matchesTransactionTags(transaction, draft.tags)
    && (!draft.categories.size || draft.categories.has(transactionCategoryKey(transaction)))).length : 0;
  const closeFilters = () => { setConfirmDiscard(false); setFilterAnchor(null); setDraft(null); setInitialFilters(null); };
  const requestCloseFilters = () => {
    if (draft && initialFilters && !sameFilters(draft, initialFilters)) {
      previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setConfirmDiscard(true);
    }
    else closeFilters();
  };
  const filterContent = draft && <>
    <div className="dashboard-filter-options">
      {tagFilter.tags.length > 0 && <ReportMultiSelect label="Filtrar por etiquetas" placeholder="Todas as etiquetas" selectionLabel="Etiquetas"
        clearLabel="Limpar etiquetas" labeled selected={draft.tags} options={tagFilter.tags.map(tag => ({ value: tag.id, label: tag.name }))}
        onChange={values => setDraft(current => current && { ...current, tags: new Set(values) })}
        onToggle={value => setDraft(current => current && { ...current, tags: toggleSelection(current.tags, value) })} />}
      <ReportMultiSelect label="Categoria" placeholder="Todas as categorias" selectionLabel="Categorias" labeled
        selected={draft.categories} options={categoryOptions} onChange={values => setDraft(current => current && { ...current, categories: new Set(values) })}
        onToggle={value => setDraft(current => current && { ...current, categories: toggleSelection(current.categories, value) })} />
      <ReportSelect label="Valor dos gastos" value={draft.gross ? "bruto" : "liquido"} options={[
        { value: "liquido", label: "Líquido" }, { value: "bruto", label: "Bruto" },
      ]} onChange={value => setDraft(current => current && { ...current, gross: value === "bruto" })} />
      <ReportSelect label="Despesas com reembolso" value={draft.hideTracked ? "ocultar" : "mostrar"} options={[
        { value: "mostrar", label: "Mostrar todas" }, { value: "ocultar", label: "Ocultar despesas com reembolso" },
      ]} onChange={value => setDraft(current => current && { ...current, hideTracked: value === "ocultar" })} />
      <p className="report-muted dashboard-filter-note">Categoria e etiquetas filtram os lançamentos e gastos. Valor e reembolsos aplicam-se aos gastos; os saldos mostram as posições consolidadas.</p>
      <p className="dashboard-filter-count" role="status">{previewCount.toLocaleString("pt-BR")} {previewCount === 1 ? "lançamento" : "lançamentos"} no período com categoria e etiquetas selecionadas</p>
    </div>
    <DialogActions className="dashboard-filter-actions">
      <Button color="secondary" onClick={() => setDraft({ tags: new Set(), categories: new Set(), gross: false, hideTracked: false })}>Limpar</Button>
      <Button color="secondary" onClick={requestCloseFilters}>Fechar</Button>
      <Button color="secondary" variant="contained" onClick={() => {
        update({ etiquetas: [...draft.tags].join(",") || undefined, categoria: [...draft.categories], valor: draft.gross ? "bruto" : undefined,
          acompanhamento: draft.hideTracked ? "ocultar" : undefined });
        closeFilters();
      }}>Aplicar filtros</Button>
    </DialogActions>
  </>;
  const consolidatedBalance = positions.length && !investments.some(position => position.possibleIncludedAccountIds?.length) && positions.every(position => position.balanceCents !== null)
    ? summarizeBalances(accountBalances(positions)).totalCents : null;
  const currentPoint = consolidatedBalance !== null && !evolution.partial && month >= currentMonth
    ? { month: currentMonth, cents: consolidatedBalance, hasUnmatchedTransfers: false } : undefined;
  const history = evolution.points.filter(point => point.month <= month);
  if (currentPoint) history.push(currentPoint);
  const balanceSeries = history.slice(-6);
  const balancePoints = balanceSeries.map(point => point === currentPoint ? {
    axisLabel: formatShortMonth(currentMonth),
    label: `Saldo em ${formatDate(asOf)}`,
    values: [point.cents],
  } : balanceChartPoint(point));
  const lastBalance = balanceSeries.at(-1);
  const previousBalance = balanceSeries.at(-2);
  const displayedBalance = month >= currentMonth ? consolidatedBalance : lastBalance?.month === month ? lastBalance.cents : null;
  const variation = displayedBalance !== null && lastBalance && previousBalance && previousBalance.cents > 0
    && previousMonths(lastBalance.month, 1)[0] === previousBalance.month
    && (month < currentMonth || currentPoint)
    ? (displayedBalance - previousBalance.cents) / previousBalance.cents : null;
  const plannedCents = tagFilter.selected.size ? 0
    : plannedInstallments.reduce((sum, plan) => sum + (plan.date.startsWith(month)
      && (!selectedCategories.size || selectedCategories.has(plan.categoryKey ?? categoryKeyForLabel(plan.category))) ? plan.amountCents : 0), 0);
  const [paceIndex, setPaceIndex] = useState(month === currentMonth ? currentDay - 1 : daysInMonth(month) - 1);
  const [selectedBalanceMonth, setSelectedBalanceMonth] = useState<string>();
  const selectedBalanceIndex = balanceSeries.findIndex(point => point.month === selectedBalanceMonth);
  const balanceIndex = selectedBalanceIndex >= 0 ? selectedBalanceIndex : balanceSeries.length - 1;
  const selectedChartMonth = balanceSeries[balanceIndex]?.month;

  function details(path: string, values: ReportQueryValues = {}) {
    return reportHref(path, {
      painelMes: month === currentMonth ? undefined : month,
      etiquetas: path === "/gastos" || path === "/lancamentos" ? tagFilter.query : undefined,
      categoria: path === "/gastos" || path === "/lancamentos" ? [...selectedCategories] : undefined,
      valor: path === "/gastos" && gross ? "bruto" : undefined,
      acompanhamento: path === "/gastos" && hideTracked ? "ocultar" : undefined,
      ...values,
    });
  }

  const monthlyTotals = transactionTotals(monthTransactions);
  const ledgerValues = { mes: month >= currentMonth ? undefined : month };
  const monthlyDescription = month <= currentMonth
    ? `1 a ${month === currentMonth ? currentDay : daysInMonth(month)} de ${formatMonthName(month)}`
    : formatMonthName(month);

  const cardUsage = cards.usedCents !== null && cards.limitCents !== null && cards.limitCents > 0
    ? cards.usedCents / cards.limitCents : null;

  return (
    <main className="salvalor-shell dashboard-layout">
      <PageHeading title="Visão geral" description="Acompanhe suas contas, seus gastos e a evolução do saldo."
        controls={<div className="report-filters report-heading-filters">
          <ReportPeriodSelect value={month} options={planningMonthOptions}
            onChange={value => {
              setSelectedBalanceMonth(undefined);
              setPaceIndex(value === currentMonth ? currentDay - 1 : daysInMonth(value) - 1);
              update({ mes: value === currentMonth ? undefined : value });
            }} />
          <Button ref={filterTrigger} type="button" variant="outlined" className="dashboard-filter-trigger" aria-haspopup="dialog" aria-expanded={!!draft}
            sx={{ borderColor: "var(--control-line)", borderRadius: "var(--radius-button)", bgcolor: "var(--background)", color: "var(--ink)", px: 1.75, py: 0 }}
            onClick={event => {
              const filters = { tags: new Set(tagFilter.selected), categories: new Set(selectedCategories), gross, hideTracked };
              setFilterAnchor(event.currentTarget); setInitialFilters(filters); setDraft(filters);
            }}>
            Filtros{(tagFilter.selected.size > 0 || selectedCategories.size > 0 || gross || hideTracked) && " · ativos"}
          </Button>
          {mobile ? <Dialog fullScreen open={!!draft} onClose={requestCloseFilters} aria-labelledby={filterTitleId}
            slotProps={{ paper: { sx: { bgcolor: "var(--background)", color: "var(--text-primary)" } } }}>
            <DialogTitle id={filterTitleId}>Filtros</DialogTitle><DialogContent>{filterContent}</DialogContent>
          </Dialog> : <Popover open={!!draft} anchorEl={filterAnchor} onClose={requestCloseFilters}
            anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}
            slotProps={{ paper: { className: "dashboard-filter-popover", role: "dialog", "aria-labelledby": filterTitleId,
              sx: { bgcolor: "var(--background)", color: "var(--text-primary)" } } }}>
            <h2 id={filterTitleId} className="dashboard-filter-title">Filtros</h2>{filterContent}
          </Popover>}
          <Dialog open={confirmDiscard} disableRestoreFocus onClose={() => setConfirmDiscard(false)} aria-labelledby={discardTitleId}
            slotProps={{ transition: { onExited: () => (draft ? previousFocus.current : filterTrigger.current)?.focus() } }}>
            <DialogTitle id={discardTitleId}>Descartar alterações?</DialogTitle>
            <DialogContent>As alterações nos filtros ainda não foram aplicadas.</DialogContent>
            <DialogActions sx={{ flexWrap: "wrap", gap: 1 }}>
              <Button color="secondary" onClick={() => setConfirmDiscard(false)}>Continuar editando</Button>
              <Button color="secondary" variant="contained" onClick={closeFilters}>Descartar alterações</Button>
            </DialogActions>
          </Dialog>
        </div>} />

      {failedConnections > 0 && (
        <p className="report-muted" role="status">Algumas conexões estão indisponíveis. Os totais podem estar incompletos.</p>
      )}
      {!!failedInvestments && <p className="report-muted" role="status">Alguns investimentos estão indisponíveis. O saldo consolidado pode estar incompleto.</p>}
      <InvestmentOverlapNotice />

      <NetWorthSummary />
      <div className="dashboard-overview">
        <SectionCard
          id="evolucao"
          className="dashboard-balance"
          title={month < currentMonth && evolution.partial ? "Saldo das contas com histórico" : "Saldo consolidado"}
          href={details("/contas", { aba: "evolucao", ponto: selectedChartMonth === currentMonth ? undefined : selectedChartMonth })}
          linkLabel="Ver contas"
          description="Contas e investimentos acompanhados"
        >
          <p className="financial-card-primary-value">{formatAvailableMoney(displayedBalance)}</p>
          {variation !== null && (
            <p className="dashboard-balance-change">
              <span data-loss={variation < 0 || undefined}><span aria-hidden="true">{variation < 0 ? "↘" : "↗"}</span> {variation > 0 ? "+" : ""}{formatPercent(variation)}</span>
              em relação ao mês anterior
            </p>
          )}
          {balancePoints.length > 1 ? <LineChart
            points={balancePoints}
            series={[{ label: evolution.partial ? "Saldo das contas com histórico" : "Saldo consolidado", style: "actual" }]}
            axisIndices={balancePoints.map((_, index) => index)}
            initialIndex={balancePoints.length - 1}
            selectedIndex={balanceIndex}
            onSelect={index => setSelectedBalanceMonth(balanceSeries[index].month)}
            axisLabel="Mês no gráfico de evolução do saldo"
            periodButtons
          /> : <p className="report-muted">{evolution.emptyMessage}</p>}
          {evolution.description && <p className="dashboard-balance-note">{evolution.description}</p>}
        </SectionCard>

        <SectionCard id="resumo-mes" className="dashboard-summary" title="Resumo do mês" description={`${monthlyDescription} · Movimentações do extrato`} highlighted>
          <dl className="dashboard-monthly">
            <div><dt><span aria-hidden="true">↙</span>Entradas</dt><dd>{formatSignedMoney(monthlyTotals.incomingCents)}</dd></div>
            <div><dt><span aria-hidden="true">↗</span>Saídas</dt><dd>{formatSignedMoney(-monthlyTotals.outgoingCents)}</dd></div>
            <div><dt><span aria-hidden="true"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12h4l2.5-6L14 18l2.5-6H21" /></svg></span>Saldo do mês</dt><dd>{formatMoney(monthlyTotals.netCents)}</dd></div>
          </dl>
          <Link className="report-link financial-panel-link dashboard-summary-link" href={details("/lancamentos", ledgerValues)}>
            Explorar extrato <span aria-hidden="true">→</span>
          </Link>
        </SectionCard>
        <RecentTransactions
          month={month}
          transactions={monthTransactions}
          getHref={id => details("/lancamentos", { ...ledgerValues, lancamento: id })}
        />
        <SpendingCategories
          period={categoryPeriod}
          getHref={category => details("/gastos", { mes: month, categoria: category ?? [...selectedCategories] })}
          installmentsHref={details("/gastos", { mes: month, compra: "parcelada" })}
          plannedCents={plannedCents}
          gross={gross}
          plannedHref={`${details("/gastos", { mes: month, compra: "parcelada" })}#parcelas-previstas`}
        />
      </div>

      <div className="dashboard-secondary">
        <SectionCard id="investimentos" title="Investimentos" href={details("/investimentos")} linkLabel="Ver investimentos" description="Posições acompanhadas">
          {investments.length ? <ul className="dashboard-investments">
            {investments.slice(0, 4).map(investment => <li key={investment.id}><span>{investment.name}</span><strong>{formatAvailableMoney(investment.balanceCents)}</strong></li>)}
          </ul> : <p className="report-muted">Nenhum investimento disponível.</p>}
        </SectionCard>
        <GoalsSummary />
      </div>

      <Box sx={{ display: "grid", gap: "inherit", gridTemplateColumns: { sm: twoColumns } }}>
        <MetricCard
          id="contas"
          title="Saldo em contas"
          href={details("/contas")}
          value={accounts.length && accounts.every(account => account.balanceCents !== null)
            ? formatMoney(balances.totalCents) : "Indisponível"}
          highlighted
          rows={balances.banks.map(({ bank, balanceCents }) => ({
            key: bank,
            label: <Link className="report-link report-action" href={details("/contas", { banco: bank })}>{bank}</Link>,
            value: formatAvailableMoney(accounts.some(account => account.bank === bank && account.balanceCents === null)
              ? null : balanceCents),
          }))}
        />
        <MetricCard
          id="cartoes"
          title="Limite usado nos cartões"
          href={details("/cartoes")}
          alignedRows
          value={formatAvailableMoney(cardList.length ? cards.usedCents : null)}
          detail={cardList.length && cards.limitCents !== null ? `de ${formatMoney(cards.limitCents)}` : undefined}
          indicator={cardUsage !== null && (
            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <LinearProgress
                aria-label="Proporção do limite total dos cartões usada"
                aria-valuetext={formatPercent(cardUsage)}
                value={Math.max(0, Math.min(cardUsage, 1)) * 100}
                sx={{ flex: 1, bgcolor: "var(--line)", "& .MuiLinearProgress-bar": { bgcolor: "var(--green)" } }}
              />
              <Typography variant="body2" color="var(--text-secondary)" sx={{ fontVariantNumeric: "tabular-nums" }}>
                {formatPercent(cardUsage)}
              </Typography>
            </Stack>
          )}
          rows={cardList.map(card => ({
            key: card.id,
            label: (
              <Link className="report-link report-action" href={details("/cartoes", { cartao: card.id })}>
                {cardLabel(card)}
              </Link>
            ),
            value: (
              <>
                {formatAvailableMoney(card.usedCents)}{" "}
                <Typography component="span" variant="inherit" color="var(--text-secondary)" sx={{ fontWeight: 400 }}>
                  de {formatAvailableMoney(card.limitCents)}
                </Typography>
              </>
            ),
          }))}
        />
      </Box>

      <SectionCard
        id="ritmo"
        title="Ritmo de gastos"
        href={month <= currentMonth ? details("/gastos", { aba: "ritmo", ritmoMes: month, dia: String(Math.min(paceIndex + 1, pacePoints.length)) }) : undefined}
        description={`Gasto ${gross ? "bruto" : "líquido"} acumulado por dia do mês`}
      >
        {month > currentMonth ? <p className="report-muted">Ainda não há gastos registrados neste mês.</p> : <>
        {comparisonCount < 6 && <p className="report-muted">{comparisonCount ? "Histórico insuficiente para uma média de 6 meses." : "Histórico insuficiente para calcular a média."}</p>}
        {estimatedSpendingCoverage && comparisonCount > 0 && <p className="report-muted">Comparação baseada nos meses com lançamentos disponíveis. A cobertura do histórico não foi confirmada.</p>}
        <LineChart
          key={month}
          points={pacePoints}
          series={[
            { label: formatMonthName(month), style: "actual" },
            { label: formatMonthName(previousMonths(month, 1)[0]), style: "previous" },
            { label: `Média de ${comparisonCount} ${comparisonCount === 1 ? "mês" : "meses"} ${estimatedSpendingCoverage ? (comparisonCount === 1 ? "disponível" : "disponíveis") : (comparisonCount === 1 ? "completo" : "completos")}`, style: "reference" },
          ]}
          axisIndices={[0, 6, 13, 20, pacePoints.length - 1]}
          initialIndex={month === currentMonth ? currentDay - 1 : pacePoints.length - 1}
          onSelect={setPaceIndex}
          axisLabel="Dia do mês no gráfico de ritmo de gastos"
          zeroBased
          compareToReference={comparisonCount > 0}
        /></>}
      </SectionCard>
      <FinancialFooter live={live} />
    </main>
  );
}
