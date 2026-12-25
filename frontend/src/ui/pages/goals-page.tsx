"use client";

import { ReportField, ReportInput } from "../../components/details/report-input";

import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";

import { SectionNavigation } from "../../components/details/section-navigation";
import { NativeSelectField } from "../../components/details/native-select-field";
import { useEffect, useRef, useState, useTransition } from "react";
import { SectionCard } from "../../components/cards/section-card";
import { ReportLayout } from "../../components/details/report-layout";
import { useSessionViewKey } from "../../components/layout/session-view-provider";
import { loadGoals, saveAllocation, saveGoal, simulateGoal, type Goal, type GoalData, type ProjectionResult } from "../../components/preview/goal-actions";
import { useFinancialReports } from "../../data/financial-reports";
import { formatAvailableMoney, formatMoney, formatNumericDate, parseAmount } from "../../lib/format";
import { goalLiquidity } from "../../lib/goal-insights";
import { CatalogDialog } from "./catalog-dialog";
import "./catalog.css";

const moneyInput = (cents: number) => `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, "0")}`;

export function GoalsPage() {
  const { live, asOf } = useFinancialReports();
  const [data, setData] = useState<GoalData | null>();
  const [revision, setRevision] = useState(0);
  const [editor, setEditor] = useState<Goal | "new">();
  const [allocation, setAllocation] = useState<Goal>();
  // biome-ignore lint/correctness/useExhaustiveDependencies: Revision reloads after saving.
  useEffect(() => {
    let active = true;
    if (live) loadGoals().then(result => { if (active) setData(result); }).catch(() => { if (active) setData(null); });
    return () => { active = false; };
  }, [live, revision]);
  const saved = () => { setEditor(undefined); setAllocation(undefined); setRevision(value => value + 1); };
  return <ReportLayout title="Metas" description="Organize objetivos e acompanhe os recursos reservados." dashboardMonth={null}>
    <SectionNavigation section="contas" label="Detalhes de contas" />
    <SectionCard id="metas" title="Suas metas" description="Destinações virtuais para contas e investimentos, sem movimentar dinheiro.">
      {!live ? <p>Entre na sua conta para acompanhar metas.</p> : data === undefined ? <p role="status">Carregando metas…</p> : data === null ? <p role="alert">Não foi possível carregar as metas.</p> : <>
        <p className="report-muted">Data de referência: {formatNumericDate(data.asOf)}. Avaliações com mais de 30 dias são sinalizadas.</p>
        <Button variant="outlined" className="report-button report-button-primary" type="button" onClick={() => setEditor("new")}>Nova meta</Button>
        {data.goals.length === 0 && <p>Nenhuma meta cadastrada.</p>}
        {!data.goals.some(goal => goal.emergency) && <p>Reserva de emergência ainda não cadastrada. Crie uma meta e marque como reserva de emergência.</p>}
        {data.goals.map(goal => <article key={goal.id}>
          <h3>{goal.name}{goal.emergency && " · Reserva de emergência"}</h3>
          <p>Objetivo: {formatMoney(goal.targetCents)} · Reservado: {formatAvailableMoney(goal.fundedCents)} · Falta: {formatAvailableMoney(goal.remainingCents)}{goal.targetDate && ` · Prazo: ${formatNumericDate(goal.targetDate)}`}</p>
          {goal.fundedCents === null && <p role="status">Um recurso está indisponível ou não cobre todas as alocações. Revise os valores.</p>}
          {goal.emergency && goal.remainingCents !== null && <p>Reserva, conforme valores cadastrados: {goal.remainingCents > 0 ? `faltam ${formatMoney(goal.remainingCents)} para atingir ${formatMoney(goal.targetCents)}.` : `valor destinado cobre a meta de ${formatMoney(goal.targetCents)}.`} Valor destinado: {formatMoney(goal.fundedCents ?? 0)}.</p>}
          {goal.emergency && goal.allocations.some(item => { const resource = data.resources.find(row => row.id === item.resourceId); return !resource || resource.stale || !resource.valuedOn; }) && <p role="status">A reserva inclui recursos com avaliação antiga ou indisponível. Revise os valores antes de tomar decisões.</p>}
          {goal.allocations.length > 0 && <div><p>Liquidez para a meta: prazo de resgate contado a partir de {formatNumericDate(data.asOf)}{goal.targetDate ? ` até ${formatNumericDate(goal.targetDate)}` : " · informe uma data na meta para comparar"}.</p><ul>{goalLiquidity(goal, data.resources, data.asOf).map(({ allocation: item, resource, status }) => <li key={item.resourceId}>
            {resource?.name ?? "Recurso indisponível"} · {formatMoney(item.amountCents)}: {item.liquidityDays === null ? "liquidez pendente; informe em Destinar recursos" : item.liquidityDays === 0 ? "liquidez imediata" : `liquidez em ${item.liquidityDays} dias`}{status === "unavailable" ? " · avaliação antiga ou recurso indisponível; revise antes de avaliar o prazo" : status === "no_date" ? " · informe a data da meta para comparar" : status === "on_time" ? " · dentro do prazo" : status === "late" ? " · após o prazo" : ""}{resource?.valuedOn && ` · avaliação em ${formatNumericDate(resource.valuedOn)}`}{resource?.overlapPending && " · possível duplicação"}{resource?.excluded && (resource.referenceType === "included" ? ` · incluído em ${resource.referenceName}` : ` · duplicado de ${resource.referenceName}`)}.
          </li>)}</ul></div>}
          <div className="catalog-inline-actions">
            <Button variant="outlined" className="report-button" type="button" onClick={() => setEditor(goal)}>Editar meta</Button>
            <Button variant="outlined" className="report-button" type="button" onClick={() => setAllocation(goal)}>Destinar recursos</Button>
          </div>
        </article>)}
      </>}
    </SectionCard>
    {live && <Simulation asOf={asOf} />}
    {editor && <GoalEditor goal={editor === "new" ? undefined : editor} saved={saved} close={() => setEditor(undefined)} />}
    {allocation && data && <AllocationEditor goal={allocation} data={data} saved={saved} close={() => setAllocation(undefined)} />}
  </ReportLayout>;
}

function GoalEditor({ goal, saved, close }: { goal?: Goal; saved: () => void; close: () => void }) {
  const viewKey = useSessionViewKey();
  const [id] = useState(() => goal?.id ?? crypto.randomUUID());
  const [name, setName] = useState(goal?.name ?? "");
  const [amount, setAmount] = useState(goal ? moneyInput(goal.targetCents) : "");
  const [day, setDay] = useState(goal?.targetDate ?? "");
  const [emergency, setEmergency] = useState(goal?.emergency ?? false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return <CatalogDialog title={goal ? "Editar meta" : "Nova meta"} onClose={close} guardChanges pending={pending}>
    {requestClose => <form className="catalog-dialog-form" onSubmit={event => {
      event.preventDefault();
      const cents = parseAmount(amount);
      if (!cents || cents > 100_000_000_000_000) { setError("Informe um valor válido maior que zero."); return; }
      start(async () => { if (await saveGoal(viewKey, { id, name, targetCents: cents, targetDate: day || null, emergency })) saved(); else setError("Não foi possível salvar. Confira os dados; só pode existir uma reserva de emergência."); });
    }}>
      <ReportField className="report-field"><span>Nome</span><ReportInput required maxLength={100} value={name} onChange={event => setName(event.target.value)} /></ReportField>
      <ReportField className="report-field"><span>Valor desejado em reais</span><ReportInput required inputMode="decimal" value={amount} onChange={event => setAmount(event.target.value)} /></ReportField>
      <ReportField className="report-field"><span>Data desejada (opcional)</span><ReportInput type="date" min="1900-01-01" value={day} onChange={event => setDay(event.target.value)} /></ReportField>
      <FormControlLabel control={<Checkbox color="secondary" checked={emergency} onChange={event => setEmergency(event.target.checked)} />} label="Reserva de emergência" />
      {error && <p role="alert">{error}</p>}
      <div className="catalog-dialog-actions"><Button variant="outlined" className="report-button" disabled={pending} type="submit">Salvar</Button><Button variant="outlined" className="report-button" type="button" disabled={pending} onClick={requestClose}>Cancelar</Button></div>
    </form>}
  </CatalogDialog>;
}

function AllocationEditor({ goal, data, saved, close }: { goal: Goal; data: GoalData; saved: () => void; close: () => void }) {
  const viewKey = useSessionViewKey();
  const options = [...data.resources, ...goal.allocations.filter(item => !data.resources.some(resource => resource.id === item.resourceId)).map(item => ({ id: item.resourceId, name: "Recurso indisponível", amountCents: null, valuedOn: null, stale: false, allocatedCents: item.amountCents, overallocated: true, source: "", eligible: false, excluded: false, referenceName: null, referenceType: null, overlapPending: false }))];
  const [resourceId, setResourceId] = useState(options.find(resource => resource.eligible)?.id ?? options[0]?.id ?? "");
  const selected = options.find(resource => resource.id === resourceId);
  const existing = goal.allocations.find(item => item.resourceId === resourceId);
  const [amount, setAmount] = useState(existing ? moneyInput(existing.amountCents) : "");
  const [liquidity, setLiquidity] = useState(existing?.liquidityDays?.toString() ?? "");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return <CatalogDialog title={`Destinar recursos: ${goal.name}`} onClose={close} guardChanges pending={pending} mobileFullscreen>
    {requestClose => <form className="catalog-dialog-form" onSubmit={event => {
      event.preventDefault();
      const cents = parseAmount(amount);
      const days = liquidity === "" ? null : Number(liquidity);
      if (cents === undefined || !resourceId || (days !== null && (!Number.isInteger(days) || days < 0 || days > 36500))) { setError("Confira o valor e o prazo de liquidez."); return; }
      start(async () => { if (await saveAllocation(viewKey, { goalId: goal.id, resourceId, amountCents: cents, liquidityDays: days })) saved(); else setError("Não foi possível salvar. Confira o saldo disponível e sua sessão."); });
    }}>
      <NativeSelectField label="Conta ou investimento" required value={resourceId} onChange={event => { const id = event.target.value; const row = goal.allocations.find(item => item.resourceId === id); setResourceId(id); setAmount(row ? moneyInput(row.amountCents) : ""); setLiquidity(row?.liquidityDays?.toString() ?? ""); }}><option value="" disabled>Selecione</option>{options.map(resource => <option key={resource.id} value={resource.id}>{resource.name} · {resource.source === "open_finance" ? "Open Finance" : "Manual"}{!resource.eligible ? " · indisponível" : ""}</option>)}</NativeSelectField>
      {selected && <p>Saldo: {formatAvailableMoney(selected.amountCents)} · Total destinado: {formatMoney(selected.allocatedCents)}{selected.valuedOn && ` · avaliação em ${formatNumericDate(selected.valuedOn)}`}{selected.stale && " · avaliação antiga"}</p>}
      {selected?.overlapPending && <p role="status">Possível duplicação. Verifique as escolhas em Patrimônio antes de destinar.</p>}
      {selected?.excluded && <p role="status">{selected.referenceType === "included" ? `Este recurso já está incluído em ${selected.referenceName}.` : `Este recurso foi identificado como duplicado de ${selected.referenceName}.`} Destine pelo recurso principal.</p>}
      {selected && !selected.eligible && !selected.excluded && !selected.overlapPending && <p role="status">Saldo ou conexão indisponível. Você pode informar zero para remover uma destinação existente.</p>}
      <ReportField className="report-field"><span>Valor destinado em reais (zero remove)</span><ReportInput required inputMode="decimal" value={amount} onChange={event => setAmount(event.target.value)} /></ReportField>
      <ReportField className="report-field"><span>Liquidez em dias (opcional; zero para imediata)</span><ReportInput type="number" min="0" max="36500" step="1" value={liquidity} onChange={event => setLiquidity(event.target.value)} /></ReportField>
      {error && <p role="alert">{error}</p>}
      <div className="catalog-dialog-actions"><Button variant="outlined" className="report-button" disabled={pending || !resourceId} type="submit">Salvar</Button><Button variant="outlined" className="report-button" type="button" disabled={pending} onClick={requestClose}>Cancelar</Button></div>
    </form>}
  </CatalogDialog>;
}

function Simulation({ asOf }: { asOf: string }) {
  const viewKey = useSessionViewKey();
  const [target, setTarget] = useState("");
  const [saved, setSaved] = useState("0");
  const [mode, setMode] = useState<"date" | "contribution">("date");
  const [day, setDay] = useState("");
  const [monthly, setMonthly] = useState("");
  const [rate, setRate] = useState("0");
  const [result, setResult] = useState<ProjectionResult | null>();
  const requestVersion = useRef(0);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return <SectionCard id="simulacao" title="Simular uma meta" description="A simulação não altera suas metas nem os valores destinados.">
    <form className="catalog-dialog-form" onChange={() => { requestVersion.current += 1; setResult(undefined); }} onSubmit={event => {
      event.preventDefault();
      const targetCents = parseAmount(target), savedCents = parseAmount(saved), monthlyCents = mode === "contribution" ? parseAmount(monthly) : null;
      const rateBps = rate.trim() ? parseAmount(rate) : 0;
      if (!targetCents || savedCents === undefined || monthlyCents === undefined || rateBps === undefined || rateBps > 10000 || (mode === "date" && (!day || day < asOf))) { setError("Confira os valores, a taxa e a data informada."); return; }
      setError(""); setResult(undefined);
      const version = ++requestVersion.current;
      start(async () => { const value = await simulateGoal(viewKey, { asOf, targetCents, savedCents, monthlyCents, targetDate: mode === "date" ? day : null, monthlyRateBps: rateBps }); if (version !== requestVersion.current) return; if (value) setResult(value); else setError("Não foi possível calcular. Confira os dados e tente novamente."); });
    }}>
      <ReportField className="report-field"><span>Valor desejado em reais</span><ReportInput required inputMode="decimal" value={target} onChange={event => setTarget(event.target.value)} /></ReportField>
      <ReportField className="report-field"><span>Valor já guardado em reais</span><ReportInput required inputMode="decimal" value={saved} onChange={event => setSaved(event.target.value)} /></ReportField>
      <NativeSelectField label="Calcular" value={mode} onChange={event => setMode(event.target.value as typeof mode)}><option value="date">Aporte mensal para uma data</option><option value="contribution">Prazo para um aporte mensal</option></NativeSelectField>
      {mode === "date" ? <ReportField className="report-field"><span>Data desejada</span><ReportInput required type="date" min={asOf} value={day} onChange={event => setDay(event.target.value)} /></ReportField> : <ReportField className="report-field"><span>Aporte mensal em reais</span><ReportInput required inputMode="decimal" value={monthly} onChange={event => setMonthly(event.target.value)} /></ReportField>}
      <ReportField className="report-field"><span>Rendimento mensal estimado em % (opcional)</span><ReportInput inputMode="decimal" value={rate} onChange={event => setRate(event.target.value)} /></ReportField>
      <p className="report-muted">Data inicial: {formatNumericDate(asOf)}. Rendimento e aporte ocorrem mensalmente; valores não são arredondados entre meses. O aporte necessário é arredondado para cima ao centavo.</p>
      {error && <p role="alert">{error}</p>}
      <Button variant="outlined" className="report-button" disabled={pending} type="submit">Calcular</Button>
      {result && <p role="status">{result.status === "complete" ? "O valor já cobre a meta." : result.status === "insufficient_time" ? "Não há um mês completo até a data escolhida." : result.status === "outside_range" ? "A data está além do limite de 100 anos da simulação." : result.status === "unreachable" ? "A meta não é alcançada em até 100 anos com estes valores." : mode === "date" ? `Aporte necessário: ${formatMoney(result.monthlyCents ?? 0)} por mês, durante ${result.months} meses.` : `Prazo estimado: ${result.months} meses, até ${result.reachedOn ? formatNumericDate(result.reachedOn) : "data indisponível"}.`}</p>}
    </form>
  </SectionCard>;
}
