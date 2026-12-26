"use client";

import Button from "@mui/material/Button";

import { NativeSelectField } from "./native-select-field";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { ReportInvestment } from "../../data/financial-data";
import { useFinancialReports } from "../../data/financial-reports";
import { formatAvailableMoney, formatNumericDate } from "../../lib/format";
import { SectionCard } from "../cards/section-card";
import { useSessionViewKey } from "../layout/session-view-provider";
import { saveInvestmentPosition } from "../preview/actions";
import { ReportMetrics } from "./report-metrics";

export function InvestmentDetail({ investment, portfolio = false }: { investment: ReportInvestment; portfolio?: boolean }) {
  const { accounts, live } = useFinancialReports();
  const viewKey = useSessionViewKey();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState<string>();
  const [status, setStatus] = useState<"saved" | "error">();
  const needsReview = Boolean(investment.possibleIncludedAccountIds?.length);
  const savedAccount = needsReview ? "pending" : investment.includedInAccountId ?? "";
  const accountId = draft ?? savedAccount;

  return (
    <SectionCard id={portfolio ? `investimento-${investment.id}` : "detalhe-investimento"} className="report-narrow" title={portfolio ? investment.name : "Saldo do investimento"}
      description={`${investment.bank} · Open Finance${investment.balanceCents === null ? " · valor indisponível" : ` · Posição em ${formatNumericDate(investment.asOf)}`}`}>
      <ReportMetrics items={[{ label: "Saldo", value: formatAvailableMoney(investment.balanceCents) }]} />
      {needsReview && <p className="report-muted" role="status">Este investimento pode já estar incluído no saldo de uma conta com aplicação automática. Confira os valores e as datas antes de confirmar.</p>}
      {needsReview && accounts.filter(account => investment.possibleIncludedAccountIds?.includes(account.id)).map(account => <p className="report-muted" key={account.id}>
        {account.bank} · {account.name}: {formatAvailableMoney(account.balanceCents)}{account.asOf ? ` · saldo em ${formatNumericDate(account.asOf)}` : " · data indisponível"}
      </p>)}
      {needsReview && investment.possibleIncludedAccountIds?.some(id => !accounts.some(account => account.id === id)) && <p className="report-muted">Uma conta vinculada anteriormente está indisponível. Verifique a conexão antes de escolher outra composição.</p>}
      {live && <form className="report-filters report-heading-filters" action={() => startTransition(async () => {
        if (accountId === "pending") return;
        const saved = await saveInvestmentPosition(viewKey, { investmentId: investment.id, accountId: accountId || null });
        setStatus(saved ? "saved" : "error");
        if (saved) {
          router.refresh();
          setDraft(undefined);
        }
      })}>
        <NativeSelectField label="Este investimento já está incluído no saldo de uma conta?" value={accountId} disabled={pending} onChange={event => {
            setDraft(event.target.value);
            setStatus(undefined);
          }}>
            {needsReview && <option value="pending" disabled>Selecione uma opção</option>}
            <option value="">Posição separada</option>
            {accounts.map(account => <option value={account.id} key={account.id}>Incluído em {account.bank} · {account.name}{investment.possibleIncludedAccountIds?.includes(account.id) ? " · possível duplicação" : ""}</option>)}
          </NativeSelectField>
        <Button variant="outlined" className="report-button" type="submit" disabled={pending || accountId === savedAccount}>Salvar composição</Button>
      </form>}
      {status === "saved" && <p className="report-muted" role="status">Composição salva.</p>}
      {status === "error" && <p className="report-muted" role="alert">Não foi possível salvar a composição. Tente novamente.</p>}
    </SectionCard>
  );
}
