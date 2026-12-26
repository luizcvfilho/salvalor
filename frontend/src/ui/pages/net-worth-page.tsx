"use client";

import { ReportField, ReportInput } from "../../components/details/report-input";

import Button from "@mui/material/Button";

import { SectionNavigation } from "../../components/details/section-navigation";
import { NativeSelectField } from "../../components/details/native-select-field";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { SectionCard } from "../../components/cards/section-card";
import { ReportLayout } from "../../components/details/report-layout";
import { useSessionViewKey } from "../../components/layout/session-view-provider";
import { loadNetWorth, removeNetWorth, saveCardDebt, saveNetWorth, saveOverlap, type NetWorthComponent, type NetWorthData, type NetWorthValuation } from "../../components/preview/net-worth-actions";
import { useFinancialReports } from "../../data/financial-reports";
import { formatAvailableMoney, formatMoney, formatNumericDate } from "../../lib/format";
import { CatalogDialog } from "./catalog-dialog";
import "./catalog.css";

export function NetWorthPage() {
  const { asOf, live } = useFinancialReports();
  const [day, setDay] = useState(asOf);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<NetWorthData | null>();
  const [editor, setEditor] = useState<NetWorthValuation | "new">();
  const [cardEditor, setCardEditor] = useState<NetWorthComponent>();
  const viewKey = useSessionViewKey();
  const [decisionError, setDecisionError] = useState("");
  const [pending, start] = useTransition();
  // biome-ignore lint/correctness/useExhaustiveDependencies: Revision reloads after a mutation.
  useEffect(() => {
    let active = true;
    setData(undefined);
    if (live) loadNetWorth(day).then(result => { if (active) setData(result); }).catch(() => { if (active) setData(null); });
    return () => { active = false; };
  }, [day, live, revision]);
  const items = data?.valuations.filter((value, index, all) => all.findIndex(item => item.id === value.id) === index) ?? [];
  return <ReportLayout title="Patrimônio" description="Acompanhe bens, investimentos e dívidas por data." dashboardMonth={null}>
    <SectionNavigation section="contas" label="Detalhes de contas" />
    <p><Link className="report-link" href="/metas">Ver metas financeiras</Link></p>
    <SectionCard id="patrimonio" title="Patrimônio líquido" description="Ativos menos dívidas, na data escolhida.">
      <ReportField className="report-field"><span>Data de referência</span><ReportInput type="date" min="1900-01-01" max={asOf} value={day} onChange={event => { if (event.target.value) setDay(event.target.value); }} /></ReportField>
      {!live ? <p className="report-muted">Entre na sua conta para acompanhar seu patrimônio.</p> : data === undefined ? <p role="status">Carregando patrimônio…</p> : data === null ? <p role="alert">Não foi possível carregar o patrimônio.</p> : <>
        <p className="financial-card-primary-value">{formatAvailableMoney(data.report.netWorthCents)}</p>
        {data.report.components.some(component => component.estimated && component.available && !component.excluded) && <p className="report-muted">O patrimônio inclui estimativa de cartão baseada no saldo ou no limite utilizado informado pela Pluggy. O limite utilizado pode diferir da dívida real.</p>}
        {!data.report.complete && <p role="status" className="report-muted">Total indisponível: há valores, histórico ou identificação de recursos sobrepostos pendentes. Os valores abaixo são parciais.</p>}
        {data.report.capturedOn && <p className="report-muted">Dados Open Finance capturados em {formatNumericDate(data.report.capturedOn)}.</p>}
        {data.report.components.some(component => component.id === "provider:overlap" || component.id === "provider:investment-overlap")
          ? <p className="report-muted">Os subtotais foram ocultados porque podem incluir recursos duplicados.</p>
          : <p>Ativos conhecidos: {formatMoney(data.report.assetsCents)} · Dívidas conhecidas: {formatMoney(data.report.liabilitiesCents)}</p>}
        <ul>{data.report.components.map(component => <li key={component.id}>{component.name} · {component.kind === "asset" ? "Ativo" : "Dívida"} · {formatAvailableMoney(component.amountCents)} · {component.source === "open_finance" ? "Open Finance" : "Manual"}{component.estimated && " · estimativa"}{component.valuedOn ? ` · ${formatNumericDate(component.valuedOn)}` : " · sem data"}{component.stale ? " · avaliação com mais de 30 dias" : ""}{component.duplicateOf ? " · mesmo recurso, não somado" : component.excluded ? " · incluído em outra conta" : ""}{component.id.startsWith("provider-card:") && day === asOf && <> {" "}<Button variant="outlined" className="report-button" type="button" aria-label={`Informar dívida de ${component.name}`} onClick={() => setCardEditor(component)}>Informar dívida</Button></>}</li>)}</ul>
        {data.report.overlapCandidates.length > 0 && <div>
          <h3>Verificar possíveis duplicações</h3>
          <p className="report-muted">Compare cada par. Se for o mesmo recurso, o registro manual não será somado. A escolha vale a partir de hoje.</p>
          {day !== asOf && <p className="report-muted">Para alterar uma escolha, selecione a data atual.</p>}
          {decisionError && <p role="alert">{decisionError}</p>}
          <ul>{data.report.overlapCandidates.map(candidate => <li key={`${candidate.manualId}:${candidate.providerId}`}>
            <p>{candidate.manualName} (manual) · {candidate.providerName} (Open Finance) — {candidate.decision === "distinct" ? "Distintos" : candidate.decision === "duplicate" ? "Mesmo recurso" : "Aguardando confirmação"}</p>
            <div className="catalog-inline-actions">{([ ["distinct", "São distintos"], ["duplicate", "Mesmo recurso"], ["unknown", "Não sei"] ] as const).map(([decision, label]) => <Button variant="outlined" key={decision} className="report-button" type="button" aria-label={`${label}: ${candidate.manualName} e ${candidate.providerName}`} disabled={pending || day !== asOf || candidate.decision === decision} onClick={() => {
              setDecisionError("");
              start(async () => { if (await saveOverlap(viewKey, candidate.manualId, candidate.providerId, decision)) setRevision(value => value + 1); else setDecisionError("Não foi possível salvar. Verifique as conexões e outras escolhas para este recurso."); });
            }}>{label}</Button>)}</div>
          </li>)}</ul>
        </div>}
      </>}
    </SectionCard>
    {data && <SectionCard id="historico" title="Evolução do patrimônio" description="Valores no fim de cada mês, com as informações disponíveis naquela data.">
      {data.history.length ? <ul>{data.history.map(point => <li key={point.asOf}>{formatNumericDate(point.asOf)}: {formatAvailableMoney(point.netWorthCents)}{!point.complete && " · dados incompletos"}{point.capturedOn && ` · Open Finance capturado em ${formatNumericDate(point.capturedOn)}`}</li>)}</ul> : <p className="report-muted">Ainda não há histórico disponível.</p>}
    </SectionCard>}
    <SectionCard id="bens-dividas" title="Outros bens e dívidas" description="Cadastre valores que ainda não aparecem em contas ou investimentos. Evite cadastrar o mesmo recurso duas vezes.">
      <Button variant="outlined" className="report-button report-button-primary" type="button" disabled={!live || !data} onClick={() => setEditor("new")}>Adicionar bem ou dívida</Button>
      {items.length > 0 && <ul>{items.map(item => <li key={item.id}><strong>{item.name}</strong> · {item.kind === "asset" ? "Bem" : "Dívida"} · {formatMoney(item.amountCents)} em {formatNumericDate(item.valuedOn)} {" "}<Button variant="outlined" className="report-button" type="button" onClick={() => setEditor(item)}>Editar ou atualizar</Button></li>)}</ul>}
    </SectionCard>
    {editor && <ItemEditor initial={editor === "new" ? undefined : editor} asOf={asOf} close={() => setEditor(undefined)} saved={() => { setEditor(undefined); setRevision(value => value + 1); }} />}
    {cardEditor && <CardDebtEditor card={cardEditor} asOf={asOf} close={() => setCardEditor(undefined)} saved={() => { setCardEditor(undefined); setRevision(value => value + 1); }} />}
  </ReportLayout>;
}

function CardDebtEditor({ card, asOf, close, saved }: { card: NetWorthComponent; asOf: string; close: () => void; saved: () => void }) {
  const viewKey = useSessionViewKey();
  const [day, setDay] = useState(asOf);
  const [amount, setAmount] = useState(card.source === "manual_card_debt" && card.amountCents !== null ? `${Math.floor(card.amountCents / 100)},${String(card.amountCents % 100).padStart(2, "0")}` : "");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const cardId = card.id.replace("provider-card:", "");
  return <CatalogDialog title="Dívida do cartão" onClose={close} guardChanges pending={pending}>
    {(requestClose, requestAction) => <form className="catalog-dialog-form" onSubmit={event => {
      event.preventDefault();
      const match = /^(\d{1,12})(?:[,.](\d{1,2}))?$/.exec(amount.trim());
      if (!match) { setError("Informe um valor válido com até duas casas decimais."); return; }
      const cents = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
      start(async () => { if (await saveCardDebt(viewKey, cardId, day, cents)) saved(); else setError("Não foi possível salvar a dívida. Verifique a conexão e os dados."); });
    }}>
      <p>{card.name}. Informe a dívida total na data escolhida. O valor informado substituirá a estimativa até você voltar a usá-la.</p>
      <ReportField className="report-field"><span>Dívida em reais</span><ReportInput required inputMode="decimal" value={amount} onChange={event => setAmount(event.target.value)} /></ReportField>
      <ReportField className="report-field"><span>Data da dívida</span><ReportInput required type="date" min="1900-01-01" max={asOf} value={day} onChange={event => setDay(event.target.value)} /></ReportField>
      {error && <p role="alert">{error}</p>}
      <div className="catalog-dialog-actions"><Button variant="outlined" className="report-button" disabled={pending} type="submit">{pending ? "Salvando…" : "Salvar"}</Button><Button variant="outlined" className="report-button" type="button" disabled={pending} onClick={requestClose}>Cancelar</Button><Button variant="outlined" className="report-button" type="button" disabled={pending} onClick={() => requestAction(() => start(async () => { if (await saveCardDebt(viewKey, cardId, asOf, null)) saved(); else setError("Não foi possível restaurar a estimativa."); }))}>Usar estimativa Open Finance</Button></div>
    </form>}
  </CatalogDialog>;
}

function ItemEditor({ initial, asOf, close, saved }: { initial?: NetWorthValuation; asOf: string; close: () => void; saved: () => void }) {
  const viewKey = useSessionViewKey();
  const [id] = useState(() => initial?.id ?? crypto.randomUUID());
  const [name, setName] = useState(initial?.name ?? "");
  const [kind, setKind] = useState<"asset" | "liability">(initial?.kind ?? "asset");
  const [day, setDay] = useState(asOf);
  const [amount, setAmount] = useState(initial ? `${Math.floor(initial.amountCents / 100)},${String(initial.amountCents % 100).padStart(2, "0")}` : "");
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  return <CatalogDialog title={confirm ? "Remover registro" : initial ? "Atualizar valor" : "Novo bem ou dívida"} onClose={close} guardChanges pending={pending}>
    {requestClose => confirm ? <><p>O registro e todas as suas avaliações serão removidos do histórico.</p><div className="catalog-dialog-actions"><Button variant="outlined" className="report-button catalog-delete" disabled={pending} type="button" onClick={() => start(async () => { if (await removeNetWorth(viewKey, id)) saved(); else setError("Não foi possível remover o registro."); })}>Confirmar remoção</Button><Button variant="outlined" className="report-button" type="button" onClick={() => setConfirm(false)}>Voltar</Button></div>{error && <p role="alert">{error}</p>}</> : <form className="catalog-dialog-form" onSubmit={event => {
      event.preventDefault();
      const match = /^(\d{1,12})(?:[,.](\d{1,2}))?$/.exec(amount.trim());
      if (!match) { setError("Informe um valor válido com até duas casas decimais."); return; }
      const cents = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
      start(async () => { if (await saveNetWorth(viewKey, { id, name, kind, valuedOn: day, amountCents: cents })) saved(); else setError("Não foi possível salvar. Confira os dados e sua sessão."); });
    }}>
      <ReportField className="report-field"><span>Nome</span><ReportInput required maxLength={100} value={name} onChange={event => setName(event.target.value)} /></ReportField>
      <NativeSelectField label="Tipo" disabled={!!initial} value={kind} onChange={event => setKind(event.target.value as typeof kind)}><option value="asset">Bem</option><option value="liability">Dívida</option></NativeSelectField>
      <ReportField className="report-field"><span>Valor em reais</span><ReportInput required inputMode="decimal" value={amount} onChange={event => setAmount(event.target.value)} /></ReportField>
      <ReportField className="report-field"><span>Data da avaliação</span><ReportInput required type="date" min="1900-01-01" max={asOf} value={day} onChange={event => setDay(event.target.value)} /></ReportField>
      {error && <p role="alert">{error}</p>}
      <div className="catalog-dialog-actions"><Button variant="outlined" className="report-button" disabled={pending} type="submit">{pending ? "Salvando…" : "Salvar"}</Button><Button variant="outlined" className="report-button" type="button" disabled={pending} onClick={requestClose}>Cancelar</Button>{initial && <Button variant="outlined" className="report-button catalog-delete" type="button" disabled={pending} onClick={() => setConfirm(true)}>Remover</Button>}</div>
    </form>}
  </CatalogDialog>;
}
