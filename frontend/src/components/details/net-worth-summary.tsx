"use client";

import { useEffect, useState } from "react";
import { useFinancialReports } from "../../data/financial-reports";
import { formatAvailableMoney } from "../../lib/format";
import { SectionCard } from "../cards/section-card";
import { loadNetWorth, type NetWorthData } from "../preview/net-worth-actions";

export function NetWorthSummary() {
  const { asOf, live } = useFinancialReports();
  const [data, setData] = useState<NetWorthData | null>();
  useEffect(() => {
    let active = true;
    if (live) loadNetWorth(asOf).then(value => { if (active) setData(value); }).catch(() => { if (active) setData(null); });
    return () => { active = false; };
  }, [asOf, live]);
  return <SectionCard id="patrimonio" title="Patrimônio líquido" href="/patrimonio" linkLabel="Ver patrimônio" description="Ativos menos dívidas">
    <p className={live && data ? "financial-card-primary-value" : "report-muted"}>
      {!live ? "Entre para acompanhar" : data === undefined ? "Carregando…" : formatAvailableMoney(data?.report.netWorthCents ?? null)}
    </p>
    {live && data && !data.report.complete && <p className="report-muted">Existem dados indisponíveis ou possíveis registros sobrepostos.</p>}
    {live && data?.report.components.some(component => component.estimated && component.available && !component.excluded) && <p className="report-muted">Inclui estimativa de cartão. Confira a dívida nos detalhes.</p>}
    {live && data === null && <p role="status" className="report-muted">Não foi possível carregar o patrimônio.</p>}
  </SectionCard>;
}
