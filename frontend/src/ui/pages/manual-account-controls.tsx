"use client";

import { ReportField, ReportInput } from "../../components/details/report-input";

import Button from "@mui/material/Button";

import { NativeSelectField } from "../../components/details/native-select-field";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useReportQuery } from "../../components/details/report-query";
import { removeManualAccount, saveManualAccount, setManualAccountArchived } from "../../components/preview/manual-actions";
import type { ReportAccount, ReportCard } from "../../data/financial-data";
import { useFinancialReports } from "../../data/financial-reports";
import { CatalogDialog } from "./catalog-dialog";
import { decimalInput, ManualDialog } from "./manual-dialog";
import styles from "./manual-ledger.module.css";

type Method = "bank" | "credit_card";
type AccountRecord = ReportAccount | ReportCard;
const accountLabels = {
  bank: { add: "Adicionar conta", form: "Nova conta manual", edit: "Editar conta", archive: "Arquivar conta", restore: "Reativar conta",
    remove: "Remover conta", created: "Conta adicionada.", saved: "Conta salva.", archived: "Conta arquivada.", restored: "Conta reativada.", removed: "Conta removida." },
  credit_card: { add: "Adicionar cartão", form: "Novo cartão manual", edit: "Editar cartão", archive: "Arquivar cartão", restore: "Reativar cartão",
    remove: "Remover cartão", created: "Cartão adicionado.", saved: "Cartão salvo.", archived: "Cartão arquivado.", restored: "Cartão reativado.", removed: "Cartão removido." },
} as const;

export function AccountOrigin({ manual }: { manual?: boolean }) {
  const { live } = useFinancialReports();
  return live ? <span className={styles.origin}>{manual ? "Manual" : "Open Finance"}</span> : null;
}

export function AddManualAccount({ kind }: { kind: Method }) {
  const { manualLedgerAvailable } = useFinancialReports();
  const [step, setStep] = useState<"choose" | "form">();
  const [id, setId] = useState("");
  if (!manualLedgerAvailable) return null;

  const labels = accountLabels[kind];
  const close = () => setStep(undefined);
  return <>
    <Button variant="outlined" className={`report-button ${styles.primary}`} type="button" onClick={() => setStep("choose")}>{labels.add}</Button>
    {step === "choose" && <CatalogDialog title={labels.add} onClose={close}>
      <div className={styles.choices}>
        <Button variant="outlined" type="button" className={`report-button ${styles.choice}`} onClick={() => { setId(crypto.randomUUID()); setStep("form"); }}>
          <span>Cadastrar manualmente</span><small>Registre suas movimentações pelo SalValor.</small>
        </Button>
        <Button component={Link} variant="outlined" className={`report-button ${styles.choice}`} href="/conexoes">
          <span>Conectar via Open Finance</span><small>Importe as movimentações da instituição.</small>
        </Button>
        <Button variant="outlined" type="button" className="report-button" onClick={close}>Cancelar</Button>
      </div>
    </CatalogDialog>}
    {step === "form" && <AccountForm id={id} kind={kind} onClose={close} />}
  </>;
}

export function ManageManualAccount({ record, kind }: { record: AccountRecord; kind: Method }) {
  const { href } = useReportQuery();
  const router = useRouter();
  const { cards, archivedCards } = useFinancialReports();
  const [dialog, setDialog] = useState<"edit" | "archive" | "remove">();
  if (!record.manual) return null;

  const labels = accountLabels[kind];
  const archived = record.manual.archived;
  const archiveLabel = archived ? labels.restore : labels.archive;
  const usedForPayment = kind === "bank" && [...cards, ...archivedCards].some(card => card.manual?.paymentAccountId === record.id);
  const close = () => setDialog(undefined);
  return <>
    <div className="report-filters">
      {!archived && <Button variant="outlined" type="button" className="report-button" onClick={() => setDialog("edit")}>{labels.edit}</Button>}
      <Button variant="outlined" type="button" className="report-button" onClick={() => setDialog("archive")}>{archiveLabel}</Button>
      <Button variant="outlined" type="button" className={`report-button ${styles.danger}`} onClick={() => setDialog("remove")}>{labels.remove}</Button>
    </div>
    {dialog === "edit" && <AccountForm id={record.id} kind={kind} record={record} onClose={close} />}
    {dialog === "archive" && <ManualDialog title={archiveLabel} action={setManualAccountArchived} submitLabel={archiveLabel}
      onClose={close} successMessage={archived ? labels.restored : labels.archived}>
      <input type="hidden" name="id" value={record.id} />
      <input type="hidden" name="archived" value={String(!archived)} />
      <p>{archived ? "O item voltará a aparecer entre os ativos e poderá receber lançamentos." : "O item sairá da lista de ativos. O histórico continuará disponível."}</p>
    </ManualDialog>}
    {dialog === "remove" && <ManualDialog title={labels.remove} action={removeManualAccount} submitLabel={labels.remove} destructive
      onClose={close} successMessage={labels.removed} onSaved={() => {
        const key = kind === "bank" ? "conta" : "cartao";
        if (new URLSearchParams(window.location.search).get(key) === record.id) router.replace(href({ [key]: undefined }), { scroll: false });
      }}>
      <input type="hidden" name="id" value={record.id} />
      <p>“{record.name}” e seus lançamentos serão apagados permanentemente.</p>
      <p>Transferências e pagamentos vinculados saem dos dois extratos. Os saldos afetados serão recalculados, e os cadastros arquivados que voltarem a ter saldo serão reativados.</p>
      {usedForPayment && <p>Os cartões vinculados ficarão sem uma conta de pagamento definida.</p>}
    </ManualDialog>}
  </>;
}

function AccountForm({ id, kind, record, onClose }: {
  id: string;
  kind: Method;
  record?: AccountRecord;
  onClose: () => void;
}) {
  const { accounts, asOf } = useFinancialReports();
  const manual = record?.manual;
  const card = record && "limitCents" in record ? record : undefined;
  const forCard = kind === "credit_card";
  const labels = accountLabels[kind];
  return <ManualDialog title={record ? labels.edit : labels.form} action={saveManualAccount} onClose={onClose}
    successMessage={record ? labels.saved : labels.created}>
    <input type="hidden" name="id" value={id} />
    <input type="hidden" name="kind" value={kind} />
    <input type="hidden" name="create" value={String(!record)} />
    <div className={styles.fields}>
      <ReportField className="report-field">{forCard ? "Nome do cartão" : "Nome da conta"}
        <ReportInput name="name" required maxLength={80} defaultValue={record?.name} />
      </ReportField>
      <ReportField className="report-field">Instituição (opcional)<ReportInput name="institution" maxLength={80} defaultValue={manual?.institution} /></ReportField>
      <ReportField className="report-field">{forCard ? "Valor já em aberto (R$)" : "Saldo inicial (R$)"}
        <ReportInput name="opening" inputMode="decimal" maxLength={17} defaultValue={decimalInput(manual?.openingCents ?? 0)} required />
      </ReportField>
      <ReportField className="report-field">Data de referência
        <ReportInput name="openingOn" type="date" min="1900-01-01" max={asOf} defaultValue={manual?.openingOn ?? asOf} required />
      </ReportField>
      {forCard && <>
        <ReportField className="report-field">Dia de fechamento<ReportInput name="closingDay" type="number" min={1} max={31} defaultValue={manual?.closingDay ?? undefined} required /></ReportField>
        <ReportField className="report-field">Dia de vencimento<ReportInput name="dueDay" type="number" min={1} max={31} defaultValue={manual?.dueDay ?? undefined} required /></ReportField>
        <ReportField className="report-field">Limite (R$, opcional)<ReportInput name="limit" inputMode="decimal" maxLength={16} defaultValue={decimalInput(card?.limitCents)} /></ReportField>
        <ReportField className="report-field">Últimos quatro dígitos (opcional)<ReportInput name="lastFour" inputMode="numeric" maxLength={4} pattern="[0-9]{4}" defaultValue={card?.lastFour} /></ReportField>
        <NativeSelectField label="Conta de pagamento (opcional)" className={`report-field ${styles.full}`} name="paymentAccountId" defaultValue={manual?.paymentAccountId ?? ""}>
            <option value="">Selecionar depois</option>
            {accounts.filter(account => account.manual).map(account => <option key={account.id} value={account.id}>{account.name}</option>)}
          </NativeSelectField>
      </>}
    </div>
  </ManualDialog>;
}
