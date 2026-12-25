"use client";

import { ReportField, ReportInput } from "../../components/details/report-input";

import Button from "@mui/material/Button";

import { SectionNavigation } from "../../components/details/section-navigation";
import { NativeSelectField } from "../../components/details/native-select-field";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BreakdownList } from "../../components/cards/breakdown-list";
import { SectionCard } from "../../components/cards/section-card";
import { LineChart } from "../../components/charts/line-chart";
import { ReportLayout } from "../../components/details/report-layout";
import { ReportMetrics } from "../../components/details/report-metrics";
import { InvestmentDetail } from "../../components/details/investment-detail";
import { removeInvestmentAsset, saveInvestmentAsset, saveInvestmentMovement, saveInvestmentValuation } from "../../components/preview/investment-actions";
import { useFinancialReports } from "../../data/financial-reports";
import { formatAvailableMoney, formatMoney, formatNumericDate, formatPercent, formatSignedMoney } from "../../lib/format";
import { ManualDialog, decimalInput } from "./manual-dialog";
import styles from "./manual-ledger.module.css";
import { ConcentrationInsights } from "./concentration-insights";
import type { ConcentrationPreferences } from "../../components/preview/concentration-actions";
import type { GoalData } from "../../components/preview/goal-actions";

type Movement = { id: string; kind: "contribution" | "redemption"; quantity: string; amountCents: number; occurredOn: string; accountId: string | null };
type Valuation = { id: string; price: string; pricedOn: string; estimated: boolean };
export type ManualInvestment = { id: string; name: string; category: string; quantity: string; balanceCents: number | null; price: string | null; priceOn: string | null; estimated: boolean | null; stale: boolean; movements: Movement[]; valuations: Valuation[] };
export type PortfolioPerformance = {
  startDate: string | null; endDate: string | null; valuationDate: string | null;
  initialCents: number | null; finalCents: number | null; netFlowCents: number | null; gainCents: number | null;
  returnRate: string | null; unavailableReason: string | null; warnings: string[];
  estimated?: boolean;
  points: { date: string; valueCents: number }[];
  manualPerformance?: PortfolioPerformance;
  providerPerformance?: PortfolioPerformance;
};
type PerformanceScope = "all" | "manual" | "provider";
const performanceReasons: Record<string, string> = {
  insufficient_history: "Ainda não há histórico suficiente para calcular a rentabilidade.",
  missing_valuation: "Faltam avaliações da carteira para o período.",
  invalid_period: "O período selecionado não permite calcular a rentabilidade.",
  non_positive_base: "O valor investido no período não permite calcular a rentabilidade.",
  nonpositive_base: "O valor investido no período não permite calcular a rentabilidade.",
  negative_valuation: "O valor da carteira no período não permite calcular a rentabilidade.",
  incomplete_flows: "Faltam informações sobre movimentações da carteira no período.",
  connection_failure: "Não foi possível carregar os dados de uma ou mais conexões.",
  no_investments: "Nenhum investimento disponível para o filtro selecionado.",
  report_unavailable: "Não foi possível carregar os cálculos deste filtro. Atualize a página.",
};
type Dialog = { type: "asset"; asset?: ManualInvestment } | { type: "movement"; asset: ManualInvestment; movement?: Movement } | { type: "valuation"; asset: ManualInvestment; valuation?: Valuation } | { type: "remove"; asset: ManualInvestment };

function PerformanceDetails({ performance, scope }: { performance: PortfolioPerformance; scope: PerformanceScope }) {
  const chartLabel = scope === "manual" ? "investimentos manuais" : scope === "provider" ? "investimentos do Open Finance" : "carteira";
  return <>
    {performance.startDate && performance.endDate && <p className="report-muted">Período: {formatNumericDate(performance.startDate)} a {formatNumericDate(performance.endDate)}{performance.valuationDate ? ` · Avaliação em ${formatNumericDate(performance.valuationDate)}` : ""}</p>}
    <p className="report-muted">Dietz Modificado: movimentações consideradas no fim do dia.</p>
    <ReportMetrics items={[
      { label: "Valor inicial", value: formatAvailableMoney(performance.initialCents) },
      { label: "Valor final", value: formatAvailableMoney(performance.finalCents) },
      { label: performance.estimated ? "Aportes líquidos estimados" : "Aportes líquidos", value: performance.netFlowCents === null ? "Indisponível" : formatSignedMoney(performance.netFlowCents) },
      { label: performance.estimated ? "Resultado estimado" : "Resultado", value: performance.gainCents === null ? "Indisponível" : formatSignedMoney(performance.gainCents) },
      { label: performance.estimated ? "Rentabilidade estimada" : "Rentabilidade", value: performance.returnRate === null ? "Indisponível" : formatPercent(Number(performance.returnRate)) },
    ]} />
    {performance.unavailableReason && <p className="report-muted">{performanceReasons[performance.unavailableReason] ?? "Não foi possível calcular a rentabilidade deste período."}</p>}
    {performance.warnings.map(warning => <p className="report-muted" key={warning}>{warning}</p>)}
    {performance.points.length > 1 && <LineChart points={performance.points.map(point => ({ axisLabel: formatNumericDate(point.date), label: formatNumericDate(point.date), values: [point.valueCents] }))}
      series={[{ label: `Valor de ${chartLabel}`, style: "actual" }]} axisIndices={[0, performance.points.length - 1]} initialIndex={performance.points.length - 1} axisLabel={`Evolução de ${chartLabel}`} />}
  </>;
}

export function InvestmentsPage({ assets, unavailable, performance, performanceUnavailable, concentration, goalData }: { assets: ManualInvestment[]; unavailable: boolean; performance?: PortfolioPerformance; performanceUnavailable: boolean; concentration: ConcentrationPreferences | null; goalData: GoalData | null }) {
  const router = useRouter();
  const { investments, manualLedgerAvailable, failedInvestments, failedConnections, connectionCount, live } = useFinancialReports();
  const [dialog, setDialog] = useState<Dialog>();
  const [performanceScope, setPerformanceScope] = useState<PerformanceScope>("all");
  const external = investments.filter(item => !item.manualInvestment && !assets.some(asset => asset.id === item.id));
  const providerValueAvailable = live && connectionCount > 0 && !failedConnections && !failedInvestments
    && external.length > 0 && external.every(item => item.balanceCents !== null);
  const fallback: PortfolioPerformance = { startDate: null, endDate: null, valuationDate: null, initialCents: null,
    finalCents: performanceScope === "provider" && providerValueAvailable ? external.reduce((sum, item) => sum + (item.balanceCents ?? 0), 0) : null,
    netFlowCents: null, gainCents: null, returnRate: null, unavailableReason: "report_unavailable", estimated: performanceScope === "provider",
    warnings: performanceScope === "provider" && providerValueAvailable ? ["O valor final usa os últimos valores disponíveis; as datas de referência podem variar entre investimentos."] : [], points: [] };
  const selectedPerformance = performanceScope === "manual" ? performance?.manualPerformance ?? fallback : performanceScope === "provider" ? performance?.providerPerformance ?? fallback : performance;
  const all = [...assets.map(asset => ({ id: asset.id, category: asset.category, value: asset.balanceCents })),
    ...external.map(item => ({ id: item.id, category: "Open Finance", value: item.balanceCents }))];
  const complete = !unavailable && !failedInvestments && all.every(item => item.value !== null);
  const total = all.reduce((sum, item) => sum + (item.value ?? 0), 0);
  const categories = [...new Set(all.map(item => item.category))].map(category => ({ category,
    value: all.filter(item => item.category === category).reduce((sum, item) => sum + (item.value ?? 0), 0) }));
  return <ReportLayout title="Investimentos" description="Acompanhe seus ativos manuais e do Open Finance." dashboardMonth={null}
    controls={manualLedgerAvailable && <Button variant="outlined" className={`report-button ${styles.primary}`} type="button" onClick={() => setDialog({ type: "asset" })}>Adicionar investimento</Button>}>
    <SectionNavigation section="contas" label="Detalhes de contas" />
    {unavailable && <p className="report-muted" role="alert">Não foi possível carregar os investimentos manuais. Atualize a página.</p>}
    <SectionCard id="carteira" title="Carteira" description="Valores de referência podem estar desatualizados ou incluir estimativas.">
      <ReportMetrics items={[{ label: "Valor acompanhado", value: complete ? formatMoney(total) : "Indisponível" }]} />
      {!complete && <p className="report-muted">O total e a alocação dependem dos valores indisponíveis.</p>}
      {!all.length && !unavailable && <p className="report-muted">Nenhum investimento disponível. Adicione um ativo manual ou conecte uma instituição.</p>}
      {complete && total > 0 && <BreakdownList rows={categories.map(({ category, value }) => ({ key: category, label: category, value: `${formatMoney(value)} · ${formatPercent(value / total)}` }))} />}
    </SectionCard>
    <ConcentrationInsights initial={concentration} data={goalData} />
    <SectionCard id="rentabilidade" title="Evolução e rentabilidade" description="Resultado da carteira ajustado por aportes e resgates.">
      {performanceUnavailable && <p className="report-muted" role="alert">Não foi possível carregar a rentabilidade. Atualize a página.</p>}
      {!performance && !performanceUnavailable && <p className="report-muted">Entre na sua conta para acompanhar a rentabilidade.</p>}
      {performance && <>
        <NativeSelectField label="Investimentos no cálculo" value={performanceScope} onChange={event => setPerformanceScope(event.target.value as PerformanceScope)}>
            <option value="all">Todos: manuais e Open Finance</option>
            <option value="manual">Somente manuais</option>
            <option value="provider">Somente Open Finance</option>
          </NativeSelectField>
        {selectedPerformance ? <PerformanceDetails performance={selectedPerformance} scope={performanceScope} /> : <p className="report-muted">Não foi possível carregar os dados para este filtro.</p>}
      </>}
    </SectionCard>
    {assets.map(asset => <SectionCard key={asset.id} id={`investimento-${asset.id}`} title={asset.name} description={`${asset.category} · Manual`}>
      <ReportMetrics items={[{ label: "Valor de referência", value: formatAvailableMoney(asset.balanceCents) }, { label: "Quantidade", value: asset.quantity.replace(".", ",") }]} />
      <p className="report-muted">{asset.priceOn ? `Preço de ${formatNumericDate(asset.priceOn)}${asset.estimated ? " · estimativa" : " · valor observado"}${asset.stale ? " · desatualizado" : ""}` : "Preço de referência indisponível."}</p>
      <div className="report-filters">
        <Button variant="outlined" type="button" className="report-button" onClick={() => setDialog({ type: "asset", asset })}>Editar ativo</Button>
        <Button variant="outlined" type="button" className="report-button" onClick={() => setDialog({ type: "movement", asset })}>Registrar movimentação</Button>
        <Button variant="outlined" type="button" className="report-button" onClick={() => setDialog({ type: "valuation", asset })}>Registrar preço</Button>
        <Button variant="outlined" type="button" className={`report-button ${styles.danger}`} onClick={() => setDialog({ type: "remove", asset })}>Remover ativo</Button>
      </div>
      {asset.movements.length > 0 && <><h3>Movimentações</h3><BreakdownList rows={asset.movements.map(movement => ({ key: movement.id,
        label: <button type="button" className="report-link report-action" onClick={() => setDialog({ type: "movement", asset, movement })}>{movement.kind === "contribution" ? "Aporte" : "Resgate"} · {formatNumericDate(movement.occurredOn)} · {movement.quantity.replace(".", ",")} unidades</button>, value: formatMoney(movement.amountCents) }))} /></>}
      {asset.valuations.length > 0 && <><h3>Preços de referência</h3><BreakdownList rows={asset.valuations.map(valuation => ({ key: valuation.id,
        label: <button type="button" className="report-link report-action" onClick={() => setDialog({ type: "valuation", asset, valuation })}>{formatNumericDate(valuation.pricedOn)} · {valuation.estimated ? "Estimativa" : "Observado"}</button>, value: `R$ ${valuation.price.replace(".", ",")}` }))} /></>}
    </SectionCard>)}
    {external.map(investment => <InvestmentDetail key={investment.id} investment={investment} portfolio />)}
    {dialog?.type === "remove" && <ManualDialog title="Remover ativo" action={removeInvestmentAsset} submitLabel="Remover ativo" destructive
      onClose={() => setDialog(undefined)} onSaved={() => router.refresh()} successMessage="Ativo removido.">
      <input type="hidden" name="id" value={dialog.asset.id} />
      <p>“{dialog.asset.name}”, suas movimentações e seus preços serão apagados permanentemente.</p>
      <p>Os lançamentos vinculados também serão apagados dos extratos, e os saldos das contas serão recalculados. Contas arquivadas que voltarem a ter saldo serão reativadas.</p>
    </ManualDialog>}
    {dialog && dialog.type !== "remove" && <InvestmentForm dialog={dialog} onClose={() => setDialog(undefined)} />}
  </ReportLayout>;
}

function InvestmentForm({ dialog, onClose }: { dialog: Exclude<Dialog, { type: "remove" }>; onClose: () => void }) {
  const router = useRouter();
  const { accounts, asOf } = useFinancialReports();
  const editing = dialog.type === "asset" ? dialog.asset : dialog.type === "movement" ? dialog.movement : dialog.valuation;
  const [id] = useState(() => editing?.id ?? crypto.randomUUID());
  const action = dialog.type === "asset" ? saveInvestmentAsset : dialog.type === "movement" ? saveInvestmentMovement : saveInvestmentValuation;
  const title = dialog.type === "asset" ? editing ? "Editar ativo" : "Novo investimento manual" : dialog.type === "movement" ? editing ? "Editar movimentação" : "Nova movimentação" : editing ? "Editar preço" : "Novo preço de referência";
  return <ManualDialog title={title} action={action} onClose={onClose} onSaved={() => router.refresh()} successMessage="Investimento salvo.">
    <input type="hidden" name="id" value={id} /><input type="hidden" name="create" value={String(!editing)} />
    {dialog.type !== "asset" && <input type="hidden" name="assetId" value={dialog.asset.id} />}
    <div className={styles.fields}>
      {dialog.type === "asset" && <>
        <ReportField className="report-field">Nome do ativo<ReportInput name="name" required maxLength={100} defaultValue={dialog.asset?.name} /></ReportField>
        <ReportField className="report-field">Categoria<ReportInput name="category" required maxLength={80} defaultValue={dialog.asset?.category} /></ReportField>
      </>}
      {dialog.type === "movement" && <>
        <NativeSelectField label="Tipo" name="kind" defaultValue={dialog.movement?.kind ?? "contribution"}><option value="contribution">Aporte</option><option value="redemption">Resgate</option></NativeSelectField>
        <ReportField className="report-field">Quantidade<ReportInput name="quantity" inputMode="decimal" required defaultValue={dialog.movement?.quantity.replace(".", ",")} /></ReportField>
        <ReportField className="report-field">Valor total (R$)<ReportInput name="amount" inputMode="decimal" required defaultValue={decimalInput(dialog.movement?.amountCents)} /></ReportField>
        <ReportField className="report-field">Data<ReportInput name="occurredOn" type="date" max={asOf} required defaultValue={dialog.movement?.occurredOn ?? asOf} /></ReportField>
        <NativeSelectField label="Conta manual vinculada (opcional)" className={`report-field ${styles.full}`} name="accountId" defaultValue={dialog.movement?.accountId ?? ""}><option value="">Sem conta vinculada</option>{accounts.filter(account => account.manual).map(account => <option key={account.id} value={account.id}>{account.name}</option>)}</NativeSelectField>
      </>}
      {dialog.type === "valuation" && <>
        <ReportField className="report-field">Preço por unidade (R$)<ReportInput name="price" inputMode="decimal" required defaultValue={dialog.valuation?.price.replace(".", ",")} /></ReportField>
        <ReportField className="report-field">Data do preço<ReportInput name="pricedOn" type="date" max={asOf} required defaultValue={dialog.valuation?.pricedOn ?? asOf} /></ReportField>
        <NativeSelectField label="Tipo de valor" name="estimated" defaultValue={String(dialog.valuation?.estimated ?? false)}><option value="false">Observado</option><option value="true">Estimativa</option></NativeSelectField>
      </>}
    </div>
  </ManualDialog>;
}
