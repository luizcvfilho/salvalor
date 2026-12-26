"use client";

import { useEffect, useState } from "react";
import { useFinancialReports } from "../../data/financial-reports";
import { formatAvailableMoney, formatMoney, formatNumericDate } from "../../lib/format";
import { SectionCard } from "../cards/section-card";
import { loadGoals, type GoalData } from "../preview/goal-actions";
import styles from "./goals-summary.module.css";

export function GoalsSummary() {
  const { live } = useFinancialReports();
  const [data, setData] = useState<GoalData | null>();
  useEffect(() => {
    let active = true;
    if (live) loadGoals().then(value => { if (active) setData(value); }).catch(() => { if (active) setData(null); });
    return () => { active = false; };
  }, [live]);
  return <SectionCard id="metas" title="Metas financeiras" href="/metas" linkLabel="Ver metas" description="Valores destinados na data atual">
    {!live ? <p>Entre para acompanhar suas metas.</p> : data === undefined ? <p role="status">Carregando metas…</p> : data === null ? <p role="status">Não foi possível carregar as metas.</p> : <>
      <dl className={styles.balances}>
        <div><dt>Saldo total para metas</dt><dd>{formatAvailableMoney(data.summary.totalCents)}</dd></div>
        <div><dt>Disponível para planejar</dt><dd className={styles.available}>{formatAvailableMoney(data.summary.availableCents)}</dd></div>
      </dl>
      {data.summary.stale && <p role="status">Avaliações com mais de 30 dias: {data.resources.filter(resource => resource.stale && !resource.excluded).map(resource => `${resource.name} (${resource.valuedOn ? formatNumericDate(resource.valuedOn) : "sem data"})`).join(", ")}.</p>}
      {data.summary.incomplete && <p role="status">Saldo incompleto ou disponível para planejar indisponível. Confira conexões, avaliações, destinações e possíveis duplicações em Patrimônio.</p>}
      {data.goals.length === 0 ? <p>Nenhuma meta cadastrada.</p> : <ul className={styles.goals}>{data.goals.map(goal => <li key={goal.id}>
        <span>{goal.name}</span>
        <span className={styles.goalAmount}>{formatAvailableMoney(goal.fundedCents)} de {formatMoney(goal.targetCents)}{goal.allocations.some(item => data.resources.find(resource => resource.id === item.resourceId)?.stale) && " · avaliação antiga"}</span>
      </li>)}</ul>}
    </>}
  </SectionCard>;
}
