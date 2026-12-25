"use client";

import { ReportField, ReportInput } from "../../components/details/report-input";

import Button from "@mui/material/Button";

import { SectionNavigation } from "../../components/details/section-navigation";
import { NativeSelectField } from "../../components/details/native-select-field";
import { ReportPeriodSelect } from "../../components/details/report-filters";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { SectionCard } from "../../components/cards/section-card";
import { ReportLayout } from "../../components/details/report-layout";
import { useSessionViewKey } from "../../components/layout/session-view-provider";
import { type Budget, loadBudgets, removeBudget, saveBudget } from "../../components/preview/budget-actions";
import { useFinancialReports } from "../../data/financial-reports";
import type { LocalCategory } from "../../data/financial-data";
import { formatMoney, formatMonth } from "../../lib/format";
import { budgetRows } from "../../lib/budgets";
import { CatalogDialog } from "./catalog-dialog";
import "./catalog.css";
import styles from "./budgets-page.module.css";

export function BudgetsPage() {
  const { currentMonth, asOf, categories = [], spending, live, planningMonthOptions } = useFinancialReports();
  const [month, setMonth] = useState(currentMonth);
  const [customMonth, setCustomMonth] = useState(false);
  const [budgets, setBudgets] = useState<Budget[]>();
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const [editor, setEditor] = useState<Budget | "new">();
  // biome-ignore lint/correctness/useExhaustiveDependencies: Revision requests a fresh read after saving or retrying.
  useEffect(() => {
    let active = true;
    setBudgets(undefined);
    setError(false);
    if (!live) { setBudgets([]); return; }
    loadBudgets(month).then(result => {
      if (!active) return;
      if (result.ok) setBudgets(result.budgets); else setError(true);
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [month, live, revision]);
  const period = spending.get(month);
  const { rows, unbudgeted } = budgetRows(budgets ?? [], categories, period);
  const unbudgetedTotal = unbudgeted.reduce((sum, [, cents]) => sum + cents, 0);
  return <ReportLayout title="Orçamentos" description="Planeje seus gastos por categoria e acompanhe o mês." dashboardMonth={null}>
    <SectionNavigation section="gastos" label="Detalhes de gastos" />
    <SectionCard id="orcamentos" title="Planejamento mensal" description="Os gastos são líquidos: reembolsos vinculados reduzem o valor da compra.">
      <div className={styles.toolbar}>
        <ReportPeriodSelect labeled label="Mês" value={month} options={[
          ...(planningMonthOptions.some(option => option.value === month) ? [] : [{ value: month, label: formatMonth(month) }]),
          ...planningMonthOptions, { value: "outro", label: "Outro mês" },
        ]} onChange={value => {
          if (value === "outro") setCustomMonth(true);
          else { setMonth(value); setCustomMonth(false); }
        }} />
        {customMonth && <ReportField className="report-field"><span>Outro mês</span><ReportInput type="month" min="1900-01" max="9999-12" value={month} onChange={event => { if (/^\d{4}-(0[1-9]|1[0-2])$/.test(event.target.value)) setMonth(event.target.value); }} /></ReportField>}
        <Button variant="outlined" className="report-button report-button-primary" type="button" disabled={!live || !budgets || categories.every(category => category.archived || budgets.some(budget => budget.categoryId === category.id))} onClick={() => setEditor("new")}>Novo orçamento</Button>
      </div>
      {!live && <p className="report-muted">Entre na sua conta para criar orçamentos.</p>}
      {error && <p role="alert" className="report-muted">Não foi possível carregar os orçamentos. <Button variant="outlined" className="report-button" type="button" onClick={() => setRevision(value => value + 1)}>Tentar novamente</Button></p>}
      {!error && !budgets && <p role="status" className="report-muted">Carregando orçamentos…</p>}
      {budgets && budgets.length === 0 && <p className="report-muted">Nenhum orçamento criado para este mês.</p>}
      {!!budgets?.length && <ul className={styles.list}>{rows.map(({ budget, category, spentCents: spent, remainingCents: remaining }) => {
        return <li key={budget.categoryId} className={styles.row}>
          <div><strong>{category?.name ?? "Categoria indisponível"}</strong>{category?.archived && <span className={styles.detail}> · Arquivada</span>}
            <span className={styles.detail}>{category ? `Gasto ${formatMoney(spent)} de ${formatMoney(budget.limitCents)}` : `Limite ${formatMoney(budget.limitCents)} · gasto indisponível`}</span>
            {category && <span className={remaining < 0 ? styles.over : styles.detail}>{remaining < 0 ? `Limite excedido em ${formatMoney(-remaining)}` : `Restam ${formatMoney(remaining)}`}</span>}</div>
          <Button variant="outlined" className="report-button" type="button" onClick={() => setEditor(budget)} aria-label={`Editar orçamento de ${category?.name ?? "categoria indisponível"}`}>Editar</Button>
        </li>;
      })}</ul>}
      {month >= currentMonth && <p className="report-muted">Gastos registrados até {asOf.split("-").reverse().join("/")}.</p>}
    </SectionCard>
    {budgets && rows.some(row => !row.category) && <p className="report-muted" role="status">Algumas categorias estão indisponíveis. Os gastos sem orçamento podem estar incompletos.</p>}
    {budgets && <SectionCard id="sem-orcamento" title="Gastos sem orçamento" description="Categorias sem limite definido não consomem os limites das demais.">
      {unbudgeted.length ? <><p>Total: <strong>{formatMoney(unbudgetedTotal)}</strong></p><ul className={styles.list}>{unbudgeted.map(([key, cents]) => <li key={key} className={styles.row}><span>{period?.categoryLabels.get(key) ?? "Sem categoria"}</span><strong>{formatMoney(cents)}</strong></li>)}</ul></> : <p className="report-muted">Nenhum gasto sem orçamento neste mês.</p>}
      <Link href="/gastos" className="report-link report-action">Ver gastos por categoria</Link>
    </SectionCard>}
    {editor && <BudgetEditor key={`${month}-${editor === "new" ? "new" : editor.categoryId}`} month={month} budget={editor === "new" ? undefined : editor} categories={categories} existing={budgets ?? []} onClose={() => setEditor(undefined)} onSaved={() => { setEditor(undefined); setRevision(value => value + 1); }} />}
  </ReportLayout>;
}

function BudgetEditor({ month, budget, categories, existing, onClose, onSaved }: { month: string; budget?: Budget; categories: LocalCategory[]; existing: Budget[]; onClose: () => void; onSaved: () => void }) {
  const viewKey = useSessionViewKey();
  const available = categories.filter(category => category.id === budget?.categoryId || (!category.archived && !existing.some(item => item.categoryId === category.id))).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const [categoryId, setCategoryId] = useState(budget?.categoryId ?? available[0]?.id ?? "");
  const [amount, setAmount] = useState(budget ? `${Math.floor(budget.limitCents / 100)},${String(budget.limitCents % 100).padStart(2, "0")}` : "");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const match = /^(\d{1,12})(?:[,.](\d{1,2}))?$/.exec(amount.trim());
    if (!match) { setError("Informe um valor válido, com até duas casas decimais."); return; }
    const cents = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
    startTransition(async () => {
      const result = await saveBudget(viewKey, { categoryId, month, limitCents: cents });
      if (result.ok) onSaved(); else setError(result.message);
    });
  }
  return <CatalogDialog title={confirmRemoval ? "Remover orçamento" : budget ? "Editar orçamento" : "Novo orçamento"} onClose={onClose} guardChanges pending={pending}>
    {requestClose => confirmRemoval && budget ? <div>
      <p>O limite deste mês será removido. Os lançamentos permanecem registrados e aparecerão em gastos sem orçamento.</p>
      {error && <p role="alert" className="report-muted">{error}</p>}
      <div className="catalog-dialog-actions"><Button variant="outlined" type="button" className="report-button catalog-delete" disabled={pending} onClick={() => startTransition(async () => {
        const result = await removeBudget(viewKey, { categoryId: budget.categoryId, month });
        if (result.ok) onSaved(); else setError(result.message);
      })}>{pending ? "Removendo…" : "Confirmar remoção"}</Button><Button variant="outlined" type="button" className="report-button" disabled={pending} onClick={() => { setConfirmRemoval(false); setError(""); }}>Voltar</Button></div>
    </div> : <form className="catalog-dialog-form" onSubmit={submit}>
      <NativeSelectField label="Categoria" value={categoryId} disabled={pending || !!budget} onChange={event => setCategoryId(event.target.value)}>{available.map(category => <option key={category.id} value={category.id}>{category.name}{category.archived ? " (arquivada)" : ""}</option>)}</NativeSelectField>
      <ReportField className="report-field"><span>Limite mensal em reais</span><ReportInput type="text" inputMode="decimal" placeholder="0,00" value={amount} required disabled={pending} onChange={event => setAmount(event.target.value)} /></ReportField>
      {error && <p role="alert" className="report-muted">{error}</p>}
      <div className="catalog-dialog-actions"><Button variant="outlined" type="submit" className="report-button" disabled={pending || !categoryId}>{pending ? "Salvando…" : "Salvar"}</Button><Button variant="outlined" type="button" className="report-button" disabled={pending} onClick={requestClose}>Cancelar</Button>{budget && <Button variant="outlined" type="button" className="report-button catalog-delete" disabled={pending} onClick={() => { setError(""); setConfirmRemoval(true); }}>Remover orçamento</Button>}</div>
    </form>}
  </CatalogDialog>;
}
