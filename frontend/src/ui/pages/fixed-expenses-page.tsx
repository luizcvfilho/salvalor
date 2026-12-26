"use client";

import Accordion from "@mui/material/Accordion";
import AccordionDetails from "@mui/material/AccordionDetails";
import AccordionSummary from "@mui/material/AccordionSummary";
import Autocomplete from "@mui/material/Autocomplete";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import { useEffect, useState, useTransition } from "react";
import { SectionCard } from "../../components/cards/section-card";
import { ReportField, ReportInput } from "../../components/details/report-input";
import { ReportLayout } from "../../components/details/report-layout";
import { ReportMetrics } from "../../components/details/report-metrics";
import { SectionNavigation } from "../../components/details/section-navigation";
import { useSessionViewKey } from "../../components/layout/session-view-provider";
import { type FixedExpense, deleteFixedExpense, loadFixedExpenses, saveFixedExpense, saveFixedMatch } from "../../components/preview/fixed-expense-actions";
import { useFinancialReports } from "../../data/financial-reports";
import type { Transaction } from "../../lib/finance";
import { formatMoney, formatNumericDate } from "../../lib/format";
import { CatalogDialog } from "./catalog-dialog";
import "./catalog.css";
import styles from "./fixed-expenses-page.module.css";

function eligible(transaction: Transaction) {
  return transaction.kind === "expense" && transaction.receivableEligible && (transaction.accountId || transaction.cardId);
}

function sameName(a: string, b: string) {
  return a.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR") === b.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
}

export function FixedExpensesPage() {
  const { currentMonth, reportedTransactions, live } = useFinancialReports();
  const [month, setMonth] = useState(currentMonth);
  const [data, setData] = useState<Awaited<ReturnType<typeof loadFixedExpenses>>>();
  const [revision, setRevision] = useState(0);
  const [editor, setEditor] = useState<FixedExpense | "new">();
  const [removing, setRemoving] = useState<FixedExpense>();
  const [deleting, setDeleting] = useState<FixedExpense>();
  const [showArchived, setShowArchived] = useState(false);
  const [removeError, setRemoveError] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const viewKey = useSessionViewKey();
  // biome-ignore lint/correctness/useExhaustiveDependencies: Revision reloads after a mutation.
  useEffect(() => {
    let active = true;
    setData(undefined);
    if (live) loadFixedExpenses(month).then(result => { if (active) setData(result); }).catch(() => { if (active) setData(null); });
    return () => { active = false; };
  }, [month, live, revision]);
  const transactions = reportedTransactions.filter(eligible);
  const monthTransactions = transactions.filter(entry => entry.date.slice(0, 7) === month);
  const activeExpenses = data?.expenses.filter(expense => !expense.archived) ?? [];
  const expectedTotal = activeExpenses.reduce((total, expense) => total + expense.amountCents, 0);
  const linkedTotal = activeExpenses.filter(expense => expense.entryId).reduce((total, expense) => total + expense.amountCents, 0);
  const visibleExpenses = data?.expenses.filter(expense => showArchived || !expense.archived) ?? [];
  const refresh = () => { setEditor(undefined); setRemoving(undefined); setDeleting(undefined); setError(""); setRevision(value => value + 1); };
  function changeMatch(expense: FixedExpense, entryId: string | null) {
    setError("");
    startTransition(async () => {
      const status = await saveFixedMatch(viewKey, { expenseId: expense.id, month, entryId, previousEntryId: expense.entryId });
      if (status === 200) refresh();
      else setError(status === 409 ? "O vínculo mudou ou o lançamento já está vinculado. Atualize e confira." : "Não foi possível salvar o vínculo. Confira sua sessão e os lançamentos.");
    });
  }
  return <ReportLayout title="Despesas fixas" description="Acompanhe despesas previstas e confirme seus lançamentos." dashboardMonth={null}>
    <SectionNavigation section="extrato" label="Detalhes do extrato" />
    <SectionCard id="despesas-fixas" title="Acompanhamento mensal" description="Sugestões usam o nome da referência, sem distinguir maiúsculas e espaços repetidos. Valores e datas podem diferir; a confirmação é sempre manual.">
      <div className="report-filters">
        <ReportField className="report-field"><span>Mês</span><ReportInput type="month" min="1900-01" max="9999-12" value={month} onChange={event => { if (/^\d{4}-(0[1-9]|1[0-2])$/.test(event.target.value)) setMonth(event.target.value); }} /></ReportField>
        <Button variant="outlined" className="report-button" disabled={!live || !data || !transactions.length} onClick={() => setEditor("new")}>Nova despesa fixa</Button>
      </div>
      {!live && <p>Entre na sua conta para acompanhar despesas fixas.</p>}
      {live && data === undefined && <p role="status">Carregando despesas fixas…</p>}
      {live && data === null && <p role="alert">Não foi possível carregar as despesas fixas. <Button onClick={() => setRevision(value => value + 1)}>Tentar novamente</Button></p>}
      {error && <p role="alert">{error}</p>}
    </SectionCard>
    {data && <div className={styles.ledger}>
      <ReportMetrics items={[
        { label: "Total previsto", value: formatMoney(expectedTotal) },
        { label: "Previsto vinculado", value: formatMoney(linkedTotal) },
        { label: "Previsto pendente", value: formatMoney(expectedTotal - linkedTotal) },
      ]} />
      <SectionCard id="despesas-previstas" title="Despesas previstas" description="Valores previstos de despesas ativas. Abra uma despesa para revisar seu vínculo.">
        {data.expenses.some(expense => expense.archived) && <Button variant="outlined" className="report-button" aria-pressed={showArchived} onClick={() => setShowArchived(value => !value)}>{showArchived ? "Ocultar arquivadas" : "Mostrar arquivadas"}</Button>}
        {visibleExpenses.length === 0 ? <p className="report-muted">Nenhuma despesa fixa ativa neste mês.</p> :
          [...visibleExpenses].sort((a, b) => a.dueDay - b.dueDay || a.name.localeCompare(b.name, "pt-BR"))
            .map(expense => <ExpenseRow key={`${expense.id}-${month}-${expense.entryId ?? "none"}`} expense={expense} month={month} transactions={monthTransactions} allTransactions={transactions} allocated={data.allocated} pending={pending} onEdit={() => setEditor(expense)} onRemove={() => { setRemoveError(""); setRemoving(expense); }} onDelete={() => { setRemoveError(""); setDeleting(expense); }} onMatch={entryId => changeMatch(expense, entryId)} />)}
      </SectionCard>
    </div>}
    {removing && <CatalogDialog title="Arquivar despesa fixa" onClose={() => setRemoving(undefined)} pending={pending}>
      <p>“{removing.name}” será arquivada a partir de {month}. O histórico e os vínculos serão preservados. Alterações já programadas para meses posteriores continuam valendo.</p>
      {removeError && <p role="alert">{removeError}</p>}
      <div className="catalog-dialog-actions">
        <Button variant="outlined" className="report-button catalog-delete" disabled={pending} onClick={() => startTransition(async () => {
          const status = await saveFixedExpense(viewKey, { id: removing.id, month, name: removing.name, referenceId: removing.referenceId, amountCents: removing.amountCents, dueDay: removing.dueDay, archived: true });
          if (status === 200) refresh(); else setRemoveError("Não foi possível arquivar a despesa. Atualize a página e tente novamente.");
        })}>Confirmar arquivamento</Button>
        <Button variant="outlined" className="report-button" disabled={pending} onClick={() => setRemoving(undefined)}>Cancelar</Button>
      </div>
    </CatalogDialog>}
    {deleting && <CatalogDialog title="Excluir despesa definitivamente" onClose={() => setDeleting(undefined)} pending={pending}>
      <p>A despesa “{deleting.name}”, todas as suas versões, seus vínculos e o histórico serão excluídos de todos os meses. Esta ação não pode ser desfeita. Os lançamentos não serão alterados.</p>
      {removeError && <p role="alert">{removeError}</p>}
      <div className="catalog-dialog-actions">
        <Button variant="outlined" className="report-button catalog-delete" disabled={pending} onClick={() => startTransition(async () => {
          const status = await deleteFixedExpense(viewKey, deleting.id);
          if (status === 200) refresh(); else setRemoveError("Não foi possível excluir a despesa. Atualize a página e tente novamente.");
        })}>Excluir</Button>
        <Button variant="outlined" className="report-button" disabled={pending} onClick={() => setDeleting(undefined)}>Cancelar</Button>
      </div>
    </CatalogDialog>}
    {editor && <ExpenseEditor key={editor === "new" ? "new" : editor.id} expense={editor === "new" ? undefined : editor} month={month} transactions={transactions} onClose={() => setEditor(undefined)} onSaved={refresh} />}
  </ReportLayout>;
}

function ExpenseRow({ expense, month, transactions, allTransactions, allocated, pending, onEdit, onRemove, onDelete, onMatch }: {
  expense: FixedExpense; month: string; transactions: Transaction[]; allTransactions: Transaction[]; allocated: string[]; pending: boolean; onEdit: () => void; onRemove: () => void; onDelete: () => void; onMatch: (entryId: string | null) => void;
}) {
  const [selected, setSelected] = useState(expense.entryId ?? "");
  const match = allTransactions.find(entry => entry.id === expense.entryId);
  const suggestions = transactions.filter(entry => sameName(entry.name, expense.referenceName) && (!allocated.includes(entry.id) || entry.id === expense.entryId));
  const days = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();
  const due = Math.min(expense.dueDay, days);
  const options = [...transactions].sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name, "pt-BR"))
    .map(entry => ({
      id: entry.id,
      label: `${sameName(entry.name, expense.referenceName) ? "Sugestão · " : ""}${entry.name} · ${formatNumericDate(entry.date)} · ${formatMoney(entry.amountCents)}${allocated.includes(entry.id) && entry.id !== expense.entryId ? " · já vinculado" : ""}`,
      disabled: allocated.includes(entry.id) && entry.id !== expense.entryId,
    }));
  if (expense.entryId && !options.some(option => option.id === expense.entryId)) {
    options.unshift({ id: expense.entryId, label: "Vínculo indisponível", disabled: false });
  }
  return <Accordion className={styles.expense} disableGutters elevation={0}>
    <AccordionSummary expandIcon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>}>
      <span className={styles.summary}>
        <span className={styles.date}>Dia {String(due).padStart(2, "0")}</span>
        <span className={styles.name}><strong>{expense.name}</strong><span>{expense.archived ? "Arquivada" : expense.entryId ? "Vinculada" : suggestions.length > 1 ? `${suggestions.length} sugestões` : suggestions.length === 1 ? "1 sugestão" : "Pendente"}</span></span>
        <strong className={styles.amount}>{formatMoney(expense.amountCents)}</strong>
      </span>
    </AccordionSummary>
    <AccordionDetails className={styles.details}>
    {due !== expense.dueDay && <p>Dia {expense.dueDay} ajustado para o último dia do mês.</p>}
    <p>{expense.entryId ? match ? `Vinculado: ${match.name} · ${formatNumericDate(match.date)} · ${formatMoney(match.amountCents)} · diferença ${formatMoney(match.amountCents - expense.amountCents)} · ${Number(match.date.slice(8)) - due} dia(s) da data prevista` : "Lançamento vinculado indisponível ou não carregado. O vínculo foi preservado." : suggestions.length > 1 ? `Pendente · ${suggestions.length} sugestões possíveis` : suggestions.length === 1 ? "Pendente · 1 sugestão" : "Pendente · nenhuma sugestão"}</p>
    {match && match.date.slice(0, 7) !== month && <p role="status">A data do lançamento mudou para outro mês. Confira e corrija o vínculo.</p>}
    {!allTransactions.some(entry => entry.id === expense.referenceId) && <p>Referência indisponível ou não carregada; a descrição salva continua sendo usada nas sugestões.</p>}
    {!expense.archived && <Autocomplete
      disablePortal
      options={options}
      value={options.find(option => option.id === selected) ?? null}
      isOptionEqualToValue={(option, value) => option.id === value.id}
      getOptionDisabled={option => option.disabled}
      onChange={(_, option) => setSelected(option?.id ?? "")}
      disabled={pending}
      noOptionsText="Nenhum lançamento encontrado"
      clearText="Limpar"
      openText="Abrir"
      closeText="Fechar"
      renderInput={params => <TextField {...params} label={`Lançamento de ${expense.name}`} placeholder="Buscar lançamento" />}
    />}
    <div className="report-filters">
      {!expense.archived && <Button variant="outlined" className="report-button" disabled={pending || selected === (expense.entryId ?? "")} onClick={() => onMatch(selected || null)}>Salvar vínculo</Button>}
      <Button variant="outlined" className="report-button" disabled={pending} onClick={onEdit}>Editar</Button>
      {!expense.archived && <Button variant="outlined" className="report-button catalog-delete" disabled={pending} onClick={onRemove}>Arquivar</Button>}
      <Button variant="outlined" className="report-button catalog-delete" disabled={pending} onClick={onDelete}>Excluir</Button>
    </div>
    {expense.history.length > 0 && <details><summary>Histórico de vínculos</summary><ul>{expense.history.map(item => <li key={item.id}>{item.action === "linked" ? "Vinculado" : "Desvinculado"}: {allTransactions.find(entry => entry.id === item.entryId)?.name ?? "Lançamento indisponível"} · {new Date(item.changedAt).toLocaleString("pt-BR")}</li>)}</ul></details>}
    </AccordionDetails>
  </Accordion>;
}

function ExpenseEditor({ expense, month, transactions, onClose, onSaved }: { expense?: FixedExpense; month: string; transactions: Transaction[]; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(expense?.name ?? "");
  const [referenceId, setReferenceId] = useState(expense?.referenceId ?? transactions[0]?.id ?? "");
  const [amount, setAmount] = useState(expense ? `${Math.floor(expense.amountCents / 100)},${String(expense.amountCents % 100).padStart(2, "0")}` : "");
  const [day, setDay] = useState(String(expense?.dueDay ?? 1));
  const [archived, setArchived] = useState(expense?.archived ?? false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const viewKey = useSessionViewKey();
  const references = [...transactions].sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name, "pt-BR"))
    .map(t => ({ id: t.id, label: `${t.name} · ${formatNumericDate(t.date)} · ${formatMoney(t.amountCents)}` }));
  if (expense && !references.some(t => t.id === expense.referenceId)) {
    references.unshift({ id: expense.referenceId, label: `Referência indisponível · ${expense.referenceName}` });
  }
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = /^(\d{1,12})(?:[,.](\d{1,2}))?$/.exec(amount.trim());
    if (!parsed) { setError("Informe um valor válido com até duas casas decimais."); return; }
    const cents = Number(parsed[1]) * 100 + Number((parsed[2] ?? "").padEnd(2, "0"));
    startTransition(async () => {
      const status = await saveFixedExpense(viewKey, { id: expense?.id, month, name, referenceId, amountCents: cents, dueDay: Number(day), archived });
      if (status === 200) onSaved(); else setError("Não foi possível salvar. Confira os dados, a sessão e o lançamento de referência.");
    });
  }
  return <CatalogDialog title={expense ? "Editar despesa fixa" : "Nova despesa fixa"} onClose={onClose} guardChanges pending={pending}>{requestClose => <form className="catalog-dialog-form" style={{ display: "grid", gap: "12px" }} onSubmit={submit}>
    <p>As alterações valem a partir do mês selecionado ({month}).</p>
    <ReportField className="report-field"><span>Nome</span><ReportInput required maxLength={80} value={name} onChange={e => setName(e.target.value)} /></ReportField>
    <Autocomplete
      disablePortal
      options={references}
      value={references.find(reference => reference.id === referenceId) ?? null}
      isOptionEqualToValue={(option, value) => option.id === value.id}
      onChange={(_, reference) => setReferenceId(reference?.id ?? "")}
      disabled={pending}
      noOptionsText="Nenhum lançamento encontrado"
      clearText="Limpar"
      openText="Abrir"
      closeText="Fechar"
      renderInput={params => <TextField {...params} label="Lançamento de referência" placeholder="Buscar lançamento" />}
    />
    <ReportField className="report-field"><span>Valor previsto em reais</span><ReportInput required inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></ReportField>
    <ReportField className="report-field"><span>Dia previsto</span><ReportInput required type="number" min="1" max="31" value={day} onChange={e => setDay(e.target.value)} /></ReportField>
    {expense && <label><input type="checkbox" checked={archived} onChange={e => setArchived(e.target.checked)} /> Arquivar a partir deste mês</label>}
    {error && <p role="alert">{error}</p>}
    <div className="catalog-dialog-actions"><Button variant="outlined" type="submit" className="report-button" disabled={pending || !referenceId}>Salvar</Button><Button variant="outlined" type="button" className="report-button" disabled={pending} onClick={requestClose}>Cancelar</Button></div>
  </form>}</CatalogDialog>;
}
