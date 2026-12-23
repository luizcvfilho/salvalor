"use client";

import { GoalsSummary } from "../../components/details/goals-summary";
import { NetWorthSummary } from "../../components/details/net-worth-summary";

import Box from "@mui/material/Box";
import LinearProgress from "@mui/material/LinearProgress";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import { useState } from "react";
import { MetricCard } from "../../components/cards/metric-card";
import { SectionCard } from "../../components/cards/section-card";
import { LineChart } from "../../components/charts/line-chart";
import { RecentTransactions } from "../../components/dashboard/recent-transactions";
import { SpendingCategories } from "../../components/dashboard/spending-categories";
import { ReportMultiSelect, ReportSelect } from "../../components/details/report-filters";
import { FinancialFooter, PageHeading } from "../../components/details/report-layout";
import { useReportQuery } from "../../components/details/report-query";
import { TagFilter, useTagFilter } from "../../components/details/tag-filter";
import { useCategoryOptions } from "../../components/details/transaction-filters";
import { accountBalances, cardLabel } from "../../data/financial-data";
import { useFinancialReports } from "../../data/financial-reports";
import { categoryBreakdown, categoryKeyForLabel, daysInMonth, matchesTransactionTags, previousMonths, spendingByMonth, summarizeBalances, summarizeCards, transactionCategoryKey, transactionTotals } from "../../lib/finance";
import { formatAvailableMoney, formatDate, formatMoney, formatMonthName, formatPercent, formatShortMonth, formatSignedMoney } from "../../lib/format";
import { optionValue, optionValues, reportHref, type ReportQueryValues } from "../../lib/report-links";
import "./dashboard-page.css";

const twoColumns = "repeat(2, minmax(0, 1fr))";

export function DashboardPage() {
  const { params, update } = useReportQuery();
  const tagFilter = useTagFilter(params);
  const categoryOptions = useCategoryOptions();
  const selectedCategories = optionValues(params, "categoria", categoryOptions);
  const gross = params.get("valor") === "bruto";
  const hideTracked = params.get("acompanhamento") === "ocultar";
  const {
    accounts, asOf, cards: cardList, positions, planningMonths, planningMonthOptions, plannedInstallments, currentMonth, reportedTransactions, receivableGroups, spending, paceChartPoints, comparisonMonths, estimatedSpendingCoverage,
    balanceHistory, balanceChartPoint, failedConnections, failedInvestments, live, manualLedgerAvailable, connectionCount,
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
  const consolidatedBalance = positions.length && positions.every(position => position.balanceCents !== null)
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
    <main className="balsave-shell dashboard-layout">
      <PageHeading title="Visão geral" description="Acompanhe suas contas, seus gastos e a evolução do saldo."
        controls={<div className="report-filters report-heading-filters">
          <ReportSelect label="Período" variant="period" value={month} options={planningMonthOptions}
            onChange={value => {
              setSelectedBalanceMonth(undefined);
              setPaceIndex(value === currentMonth ? currentDay - 1 : daysInMonth(value) - 1);
              update({ mes: value === currentMonth ? undefined : value });
            }} />
          <TagFilter tags={tagFilter.tags} selected={tagFilter.selected} update={update} />
          <ReportMultiSelect label="Categoria" placeholder="Todas as categorias" selectionLabel="Categorias"
            selected={selectedCategories} options={categoryOptions} onChange={values => update({ categoria: values })} />
          <ReportSelect label="Valor dos gastos" value={gross ? "bruto" : "liquido"} options={[
            { value: "liquido", label: "Líquido" }, { value: "bruto", label: "Bruto" },
          ]} onChange={value => update({ valor: value === "bruto" ? value : undefined })} />
          <ReportSelect label="Despesas com reembolso" value={hideTracked ? "ocultar" : "mostrar"} options={[
            { value: "mostrar", label: "Mostrar todas" }, { value: "ocultar", label: "Ocultar despesas com reembolso" },
          ]} onChange={value => update({ acompanhamento: value === "ocultar" ? value : undefined })} />
        </div>} />

      <p className="report-muted">Categoria e etiquetas filtram os lançamentos e gastos. Valor e reembolsos aplicam-se aos gastos; os saldos mostram as posições consolidadas.</p>

      {failedConnections > 0 && (
        <p className="report-muted" role="status">Algumas conexões estão indisponíveis. Os totais podem estar incompletos.</p>
      )}
      {!!failedInvestments && <p className="report-muted" role="status">Alguns investimentos estão indisponíveis. O saldo consolidado pode estar incompleto.</p>}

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
          <p className="dashboard-balance-amount">{formatAvailableMoney(displayedBalance)}</p>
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
          value={formatAvailableMoney(cardList.length ? cards.usedCents : null)}
          detail={cardList.length && cards.limitCents !== null ? `de ${formatMoney(cards.limitCents)}` : undefined}
          indicator={cardUsage !== null && (
            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <LinearProgress
                aria-label="Proporção do limite total dos cartões usada"
                aria-valuetext={formatPercent(cardUsage)}
                value={Math.max(0, Math.min(cardUsage, 1)) * 100}
                sx={{ flex: 1 }}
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
                  / {formatAvailableMoney(card.limitCents)}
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
      <GoalsSummary />
      <FinancialFooter live={live} manualLedgerAvailable={manualLedgerAvailable} connectionCount={connectionCount} />
    </main>
  );
}
