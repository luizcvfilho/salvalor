"use client";

import { useColorScheme } from "@mui/material/styles";
import Link, { useLinkStatus } from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { getSectionTabs, type Section } from "../../lib/section-tabs";
import { useControlReady } from "../details/use-control-ready";
import { Brand } from "./brand";
import { SignOutForm } from "./sign-out-form";

const sections = [
  { href: "/", label: "Visão geral", mobile: "Início", routes: ["/"], icon: "home" },
  { href: "/lancamentos", label: "Extrato", mobile: "Extrato", routes: ["/lancamentos", "/a-receber"], icon: "statement", tabs: "extrato" },
  { href: "/gastos", label: "Gastos", mobile: "Gastos", routes: ["/gastos", "/orcamentos"], icon: "spending", tabs: "gastos" },
  { href: "/classificacoes", label: "Classificações", mobile: "Classificações", routes: ["/classificacoes", "/categorias", "/etiquetas"], icon: "classifications", tabs: "classificacoes" },
  { href: "/contas", label: "Contas", mobile: "Contas", routes: ["/contas", "/cartoes", "/conexoes", "/investimentos", "/patrimonio", "/metas"], icon: "accounts", tabs: "contas" },
  { href: "/simulador", label: "Simulador", mobile: "Simular", routes: ["/simulador"], icon: "calculator" },
  { href: "/assistente", label: "Assistente", mobile: "Assistente", routes: ["/assistente"], icon: "assistant" },
] as const;

const mobilePrimaryRoutes = ["/", "/lancamentos", "/gastos", "/contas"];
const subrouteLabels: Record<string, string> = {
  "/a-receber": "A receber", "/orcamentos": "Orçamentos", "/categorias": "Categorias", "/etiquetas": "Etiquetas",
  "/cartoes": "Cartões", "/conexoes": "Conexões", "/investimentos": "Investimentos", "/patrimonio": "Patrimônio", "/metas": "Metas",
};

function Icon({ name }: { name: string }) {
  const paths: Record<string, React.ReactNode> = {
    home: <><path d="M3 10.5 12 3l9 7.5V21H3z" /><path d="M9 21v-7h6v7" /></>,
    statement: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6m-6 4h6m-6 4h4" /></>,
    spending: <><path d="M12 3v9h9A9 9 0 1 1 12 3Z" /><path d="M15 3.55A8 8 0 0 1 20.45 9H15z" /></>,
    classifications: <path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5" />,
    accounts: <path d="m3 9 9-5 9 5v2H3zm0 11h18M6 11v6m4-6v6m4-6v6m4-6v6" />,
    assistant: <><path d="M4 5h16v11H9l-5 4V5Z" /><path d="M8 10h8m-8 3h5" /></>,
    calculator: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M8 7h8m-8 5h1m6 0h1m-8 4h1m6 0h1" /></>,
    more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
    chevron: <path d="m6 9 6 6 6-6" />,
    profile: <><circle cx="12" cy="8" r="3.2" /><path d="M5.5 20v-1.7a6.5 5 0 0 1 13 0V20" /></>,
    moon: <path d="M20.8 14A8.9 8.9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z" />,
    sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" /></>,
  };
  return <svg className="salvalor-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

export function Header({ signedIn, showNavigation, showHomeSignIn }: {
  signedIn: boolean;
  showNavigation: boolean;
  showHomeSignIn: boolean;
}) {
  const currentPathname = usePathname();
  const params = useSearchParams();
  const ready = useControlReady();
  const pathname = ready ? currentPathname : "";
  const search = ready ? params.toString() : "";
  const { mode, systemMode, setMode } = useColorScheme();
  const dark = ready && (mode === "system" ? systemMode : mode) === "dark";
  const links = (mobile: boolean) => sections.filter(section => !mobile || mobilePrimaryRoutes.includes(section.href))
    .map(section => <NavigationGroup key={section.href} section={section} pathname={pathname} search={search} mobile={mobile} />);
  return <>
    <header className="salvalor-header">
      <div className="salvalor-shell salvalor-header-inner">
        <Link href="/" className="salvalor-brand" aria-label="SalValor, visão geral">
          <span className="salvalor-brand-full"><Brand /></span><span className="salvalor-brand-compact"><Brand compact /></span>
        </Link>
        {showNavigation && <nav className="salvalor-desktop-nav" aria-label="Navegação principal">{links(false)}</nav>}
        <div className="salvalor-header-tools">
          <button className="salvalor-theme-toggle" type="button" aria-label="Tema escuro" aria-pressed={dark} disabled={!ready}
            onClick={() => setMode(dark ? "light" : "dark")}>
            <span className="salvalor-theme-moon"><Icon name="moon" /></span>
            <span className="salvalor-theme-sun"><Icon name="sun" /></span>
          </button>
          {(signedIn || (ready && showHomeSignIn && pathname !== "/acesso")) && <details className="salvalor-profile" key={pathname}
            onBlur={event => {
              if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
            }}
            onKeyDown={event => {
              if (event.key === "Escape" && event.currentTarget.open) {
                event.currentTarget.querySelector("summary")?.focus();
                event.currentTarget.open = false;
              }
            }}>
            <summary className="salvalor-avatar" aria-label="Minha conta"><Icon name="profile" /></summary>
            <div className="salvalor-profile-links">
              {!signedIn && <Link href="/acesso">Entrar</Link>}
              {signedIn && <SignOutForm />}
            </div>
          </details>}
        </div>
      </div>
    </header>
    {showNavigation && <nav className="salvalor-mobile-nav" aria-label="Navegação principal">
      {links(true)}
      <details className="salvalor-more" key={pathname} onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
      }} onKeyDown={event => {
        if (event.key === "Escape" && event.currentTarget.open) {
          event.currentTarget.querySelector("summary")?.focus();
          event.currentTarget.open = false;
        }
      }}>
        <summary><span className="salvalor-nav-icon-wrap"><Icon name="more" /></span>Mais</summary>
        <div className="salvalor-more-menu">
          {sections.flatMap(section => section.routes.filter(route => !mobilePrimaryRoutes.includes(route)).map(route =>
            <Link key={route} href={route} aria-current={pathname === route ? "page" : undefined}>{subrouteLabels[route] ?? section.label}</Link>))}
        </div>
      </details>
    </nav>}
  </>;
}

function NavigationGroup({ section, pathname, search, mobile }: {
  section: typeof sections[number]; pathname: string; search: string; mobile: boolean;
}) {
  const active = section.routes.some(route => route === "/" ? pathname === route : pathname === route || pathname.startsWith(`${route}/`));
  const tabs = "tabs" in section ? getSectionTabs(section.tabs as Section, pathname, search) : [];
  const [open, setOpen] = useState(active);
  useEffect(() => {
    if (active) setOpen(true);
  }, [active]);
  const id = `nav-group-${section.icon}`;
  return <div className="salvalor-nav-group">
    <div className="salvalor-nav-row">
      <Link href={section.href} aria-current={(mobile || !tabs.length) && pathname === section.href ? "page" : undefined} data-active={active || undefined}>
        <span className="salvalor-nav-icon-wrap"><Icon name={section.icon} /></span>
        <span>{mobile ? section.mobile : section.label}</span>
        <NavigationPending />
      </Link>
      {!mobile && section.routes.length > 1 && <button type="button" className="salvalor-nav-expand" aria-expanded={open} aria-controls={id}
        aria-label={`${open ? "Recolher" : "Expandir"} ${section.label}`} onClick={() => setOpen(!open)}><Icon name="chevron" /></button>}
    </div>
    {!mobile && section.routes.length > 1 && <div id={id} className="salvalor-subnav" hidden={!open}>
      {tabs.map(tab => <Link key={tab.label} href={tab.href} aria-current={tab.active ? "page" : undefined}>{tab.label}<NavigationPending /></Link>)}
    </div>}
  </div>;
}

function NavigationPending() {
  const { pending } = useLinkStatus();
  return pending ? <span className="salvalor-nav-pending" role="status">
    <span className="salvalor-nav-spinner" aria-hidden="true" /><span className="sr-only">Carregando…</span>
  </span> : null;
}
