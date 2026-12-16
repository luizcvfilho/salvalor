import { useFinancialReports } from "../../data/financial-reports";
import { transactionCategory, transactionCategoryKey, transactionKindLabels } from "../../lib/finance";

export function useCategoryOptions(ledger = false) {
  const { expenseCategories, reportedTransactions } = useFinancialReports();
  return [...new Map([
    ...expenseCategories.map(({ value, label }) => [value, label] as const),
    ...reportedTransactions.filter(transaction => ledger || transaction.kind === "expense" || transaction.kind === "income")
      .map(transaction => [transactionCategoryKey(transaction), transactionCategory(transaction)] as const),
  ]).entries()].map(([value, label]) => ({ value, label }))
    .sort((first, second) => first.label.localeCompare(second.label, "pt-BR"));
}

export const kindOptions = Object.entries(transactionKindLabels).map(([value, label]) => ({ value, label }));

export const orderOptions = [
  { value: "recent", label: "Mais recentes" },
  { value: "oldest", label: "Mais antigos" },
  { value: "highest", label: "Maior valor" },
  { value: "lowest", label: "Menor valor" },
];
