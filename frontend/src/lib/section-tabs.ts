import { reportHref } from "./report-links";

export const sectionTabs = {
  extrato: [
    { label: "Lançamentos", path: "/lancamentos" },
    { label: "A receber", path: "/a-receber" },
    { label: "Despesas fixas", path: "/despesas-fixas" },
  ],
  gastos: [
    { label: "Por categoria", path: "/gastos" },
    { label: "Ritmo de gastos", path: "/gastos", tab: "ritmo" },
    { label: "Orçamentos", path: "/orcamentos" },
  ],
  classificacoes: [
    { label: "Categorias e regras", path: "/classificacoes" },
    { label: "Etiquetas", path: "/classificacoes", tab: "etiquetas" },
  ],
  contas: [
    { label: "Contas", path: "/contas" },
    { label: "Evolução", path: "/contas", tab: "evolucao" },
    { label: "Investimentos", path: "/investimentos" },
    { label: "Cartões", path: "/cartoes" },
    { label: "Conexões", path: "/conexoes" },
    { label: "Patrimônio", path: "/patrimonio" },
    { label: "Metas", path: "/metas" },
  ],
} satisfies Record<string, readonly SectionTab[]>;

export type Section = keyof typeof sectionTabs;
type SectionTab = { label: string; path: string; tab?: string };

export function getSectionTabs(section: Section, pathname: string, search: string) {
  const current = new URLSearchParams(search);
  const tabs: readonly SectionTab[] = sectionTabs[section];
  const isSectionPath = tabs.some(tab => tab.path === pathname);
  return tabs.map(tab => {
    const samePage = pathname === tab.path;
    const query = new URLSearchParams();
    if (samePage || (section === "extrato" && isSectionPath)) {
      current.forEach((value, key) => { query.append(key, value); });
    } else if (section === "contas" && isSectionPath && current.has("painelMes")) {
      query.set("painelMes", current.get("painelMes") ?? "");
    }
    query.delete("aba");
    if (section === "extrato") {
      query.delete("lancamento");
      query.delete("origem");
    }
    if (section === "contas") query.delete("investimento");
    if (section === "extrato" && !samePage) query.delete("status");
    if (tab.tab) query.set("aba", tab.tab);
    const currentTab = current.get("aba");
    const statementReceivables = section === "extrato" && pathname === "/lancamentos"
      && (currentTab === "a-receber" || currentTab === "reembolsos");
    const active = statementReceivables ? tab.path === "/a-receber"
      : samePage && (tab.tab ? currentTab === tab.tab : !tabs.some(other => other.path === pathname && other.tab === currentTab));
    return { label: tab.label, href: reportHref(tab.path, query), active };
  });
}
