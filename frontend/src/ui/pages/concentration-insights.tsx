"use client";

import { ReportField, ReportInput } from "../../components/details/report-input";

import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";

import { useState, useTransition } from "react";
import { SectionCard } from "../../components/cards/section-card";
import { saveConcentration, type ConcentrationPreferences } from "../../components/preview/concentration-actions";
import type { GoalData } from "../../components/preview/goal-actions";
import { formatMoney, formatNumericDate, formatPercent } from "../../lib/format";
import { concentrationAlerts } from "../../lib/concentration-insights";
import { useSessionViewKey } from "../../components/layout/session-view-provider";

export function ConcentrationInsights({ initial, data }: { initial: ConcentrationPreferences | null; data: GoalData | null }) {
  const viewKey = useSessionViewKey();
  const [preferences, setPreferences] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const investments = data?.resources.filter(resource => resource.id.includes("-investment:")) ?? [];
  const counted = investments.filter(resource => !resource.excluded);
  const total = counted.reduce((sum, resource) => sum + BigInt(resource.amountCents ?? 0), BigInt(0));
  const complete = !!data && !data.summary.incomplete && total <= BigInt(Number.MAX_SAFE_INTEGER) && counted.every(resource => resource.eligible && !resource.stale && resource.amountCents !== null && resource.valuedOn);
  return <SectionCard id="concentracao" title="Concentração da carteira" description="Alerta opcional por investimento. Exclusões silenciam alertas, sem alterar o total da carteira.">
    {!preferences ? <p className="report-muted">Não foi possível carregar as preferências.</p> : <>
      <FormControlLabel control={<Checkbox color="secondary" checked={preferences.enabled} onChange={event => setPreferences({ ...preferences, enabled: event.target.checked })} />} label="Ativar alertas de concentração" />
      {preferences.enabled && <>
        <ReportField className="report-field">Alertar a partir de (% da carteira)<ReportInput type="number" min="1" max="100" step="1" value={preferences.threshold} onChange={event => setPreferences({ ...preferences, threshold: Number(event.target.value) })} /></ReportField>
        <p>Não alertar para:</p>
        {investments.map(resource => <FormControlLabel key={resource.id} control={<Checkbox color="secondary" checked={preferences.excluded.includes(resource.id)} onChange={event => setPreferences({ ...preferences, excluded: event.target.checked ? [...preferences.excluded, resource.id] : preferences.excluded.filter(id => id !== resource.id) })} />} label={resource.name} />)}
      </>}
      <Button variant="outlined" className="report-button" type="button" disabled={pending || !Number.isInteger(preferences.threshold) || preferences.threshold < 1 || preferences.threshold > 100} onClick={() => start(async () => {
        if (await saveConcentration(viewKey, preferences)) { setSaved(preferences); setMessage("Preferências salvas."); } else setMessage("Não foi possível salvar as preferências.");
      })}>Salvar preferências</Button>
      {message && <p role="status">{message}</p>}
      {saved?.enabled && (!complete || !data ? <p className="report-muted">Atualize valores antigos e resolva dados indisponíveis ou duplicados para calcular a concentração.</p> : total <= BigInt(0) ? <p className="report-muted">Cadastre investimentos com saldo positivo para calcular a concentração.</p> : <>
        <p className="report-muted">Critério: participação individual a partir de {saved.threshold}% do total de {formatMoney(Number(total))}. Referência em {formatNumericDate(data.asOf)}.</p>
        {concentrationAlerts(counted, total, saved.threshold, saved.excluded).map(resource => <p key={resource.id}><a href={`#investimento-${resource.id.split(":")[1]}`}>{resource.name}</a>: {formatMoney(resource.amountCents)} · {formatPercent(resource.amountCents / Number(total))} · avaliação em {formatNumericDate(resource.valuedOn)}</p>)}
      </>)}
    </>}
  </SectionCard>;
}
