import { expect, test } from "@playwright/test";

test("uses the shared control size and application background for dashboard filters", async ({ browser }) => {
  for (const mobile of [false, true]) {
    const context = await browser.newContext({
      baseURL: "http://127.0.0.1:3105",
      viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 844 },
      hasTouch: mobile,
      isMobile: mobile,
      serviceWorkers: "block",
    });
    const page = await context.newPage();
    await page.goto("/");
    const trigger = page.getByRole("button", { name: /^Filtros/ });
    await expect(trigger).toBeVisible();
    const box = await trigger.boundingBox();
    expect(box?.height).toBe(mobile ? 44 : 36);
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Filtros" });
    await expect(dialog).toBeVisible();
    for (const theme of ["light", "dark"]) {
      await page.evaluate(value => { document.documentElement.dataset.theme = value; }, theme);
      const actual = await dialog.evaluate(element => getComputedStyle(element).backgroundColor);
      const expected = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      expect(actual).toBe(expected);
    }
    await context.close();
  }
});

test("aligns page titles and highlights the full desktop navigation row", async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const positions = [];
    for (const [path, name] of [["/", "Visão geral"], ["/lancamentos", "Lançamentos"], ["/contas", "Contas"]]) {
      await page.goto(path);
      const title = page.getByRole("heading", { level: 1, name, exact: true });
      await expect(title).toBeVisible();
      const box = await title.boundingBox();
      positions.push([box?.x, box?.y]);
    }
    expect(positions).toEqual([positions[0], positions[0], positions[0]]);
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const row = page.locator(".salvalor-nav-row").filter({ has: page.getByRole("link", { name: "Extrato", exact: true }) });
  const arrow = row.getByRole("button", { name: "Expandir Extrato" });
  const selected = page.locator(".salvalor-nav-row").filter({ has: page.getByRole("link", { name: "Visão geral", exact: true }) });
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await row.getByRole("link", { name: "Extrato" }).hover();
    await expect(row).toHaveCSS("background-color", "rgb(41, 51, 66)");
    await expect(arrow).toHaveCSS("color", "rgb(242, 247, 245)");
    await expect(selected).toHaveCSS("background-color", "rgb(35, 58, 54)");
    await arrow.hover();
    await expect(row).toHaveCSS("background-color", "rgb(41, 51, 66)");
  }
  await arrow.click();
  await expect(row.getByRole("button", { name: "Recolher Extrato" })).toHaveAttribute("aria-expanded", "true");
  const subnav = page.locator("#nav-group-statement");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(subnav.getByRole("link", { name: "A receber" })).toBeFocused();
  await expect(subnav.getByRole("link", { name: "A receber" })).toHaveCSS("outline-style", "solid");
  await expect(page).toHaveURL(/\/$/);
});

test("separates the selected section and its navigation links", async ({ page }) => {
  await page.goto("/lancamentos");
  const row = page.locator(".salvalor-nav-row").filter({ has: page.getByRole("link", { name: "Extrato", exact: true }) });
  const subnav = page.locator("#nav-group-statement");
  const current = subnav.getByRole("link", { name: "Lançamentos" });
  await page.mouse.move(500, 100);
  await expect(row).toHaveCSS("background-color", "rgb(35, 58, 54)");
  await expect(current).toHaveCSS("background-color", "rgb(35, 58, 54)");
  const rowBox = await row.boundingBox();
  const currentBox = await current.boundingBox();
  expect(currentBox?.x).toBe(rowBox?.x);
  expect(currentBox?.width).toBe(rowBox?.width);
  expect((currentBox?.y ?? 0) - ((rowBox?.y ?? 0) + (rowBox?.height ?? 0))).toBe(4);
  const next = subnav.getByRole("link", { name: "A receber" });
  await next.hover();
  await expect(next).toHaveCSS("background-color", "rgb(41, 51, 66)");
  const nextBox = await next.boundingBox();
  expect((nextBox?.y ?? 0) - ((currentBox?.y ?? 0) + (currentBox?.height ?? 0))).toBe(4);
  await row.getByRole("button", { name: "Recolher Extrato" }).click();
  await expect(row).toHaveCSS("background-color", "rgb(35, 58, 54)");
});

test("preserves expanded sidebar groups while navigating and shows pending feedback", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Navegação principal" });
  await nav.getByRole("button", { name: "Expandir Extrato" }).click();
  await nav.getByRole("button", { name: "Expandir Gastos" }).click();
  let releaseNavigation = () => {};
  const navigationGate = new Promise<void>(resolve => { releaseNavigation = resolve; });
  await page.route("**/a-receber*", async route => {
    await navigationGate;
    await route.continue();
  });
  const receivables = nav.getByRole("link", { name: "A receber", exact: true });
  await receivables.click({ noWaitAfter: true });
  await expect(receivables.getByRole("status")).toHaveText("Carregando…");
  releaseNavigation();
  await expect(page).toHaveURL(/\/a-receber/);
  await expect(nav.getByRole("button", { name: "Recolher Extrato" })).toHaveAttribute("aria-expanded", "true");
  await expect(nav.getByRole("button", { name: "Recolher Gastos" })).toHaveAttribute("aria-expanded", "true");
  await nav.getByRole("link", { name: "Ritmo de gastos", exact: true }).click();
  await expect(page).toHaveURL(/\/gastos\?aba=ritmo/);
  await expect(nav.getByRole("button", { name: "Recolher Extrato" })).toBeVisible();
  await nav.getByRole("button", { name: "Recolher Extrato" }).click();
  await expect(nav.getByRole("button", { name: "Expandir Extrato" })).toHaveAttribute("aria-expanded", "false");
  await expect(nav.getByRole("button", { name: "Recolher Gastos" })).toBeVisible();
});

test("manages categories and tags within the classification page", async ({ page }) => {
  await page.goto("/gastos");
  for (const tab of ["Por categoria", "Ritmo de gastos"]) {
    const reports = page.getByRole("navigation", { name: "Detalhes de gastos" });
    await reports.getByRole("link", { name: tab, exact: true }).click();
    await expect(reports.getByRole("link", { name: tab, exact: true })).toHaveAttribute("aria-current", "page");
    await expect(reports.getByRole("link")).toHaveText(["Por categoria", "Ritmo de gastos", "Orçamentos"]);
    await expect(page.getByRole("link", { name: /Gerenciar categorias/ })).toHaveCount(0);
  }
  const header = page.getByRole("banner");
  const classifications = header.getByRole("link", { name: "Classificações", exact: true });
  await classifications.click();
  await expect(page).toHaveURL(/\/classificacoes$/);
  await expect(classifications).toHaveAttribute("data-active", "true");
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Classificações");
  await expect(page.getByRole("searchbox", { name: "Buscar categoria" })).toBeVisible();
  await page.getByRole("button", { name: "Regras", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Regras pessoais" })).toBeVisible();
  const catalogs = page.getByRole("navigation", { name: "Catálogos de classificação" });
  await expect(page.getByRole("main").getByRole("navigation")).toHaveCount(1);
  await catalogs.getByRole("link", { name: "Etiquetas", exact: true }).click();
  await expect(page).toHaveURL(/\/classificacoes\?aba=etiquetas$/);
  await expect(page.getByRole("searchbox", { name: "Buscar etiqueta" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Mostra de cinema/ })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Classificações");
  await page.goto("/etiquetas");
  await expect(page).toHaveURL(/\/classificacoes\?aba=etiquetas$/);
  await catalogs.getByRole("link", { name: "Categorias e regras", exact: true }).click();
  await expect(page.getByRole("searchbox", { name: "Buscar categoria" })).toBeVisible();
});

test("opens demo account access from the profile menu", async ({ page }) => {
  await page.goto("/");
  const header = page.getByRole("banner");
  const signIn = header.getByRole("link", { name: "Entrar", exact: true });
  await expect(page.getByText("Dados fictícios", { exact: true })).toBeVisible();
  await expect(signIn).toHaveCount(0);
  await expect(page.getByRole("main").getByRole("link", { name: "Entrar", exact: true })).toHaveCount(0);

  await header.getByRole("link", { name: "Contas", exact: true }).click();
  await page.getByRole("navigation", { name: "Detalhes de contas" }).getByRole("link", { name: "Conexões", exact: true }).click();
  await expect(page).toHaveURL(/\/conexoes$/);
  await header.getByLabel("Minha conta").click();
  await signIn.click();
  await expect(page).toHaveURL(/\/acesso$/);
  await expect(signIn).toHaveCount(0);
  await expect(page.getByText("O login ainda não está habilitado nesta instalação.")).toBeVisible();
  await page.getByRole("link", { name: "Voltar à demonstração", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Visão geral", exact: true })).toBeVisible();
});

test("shows shared navigation and updates spending charts for the selected period", async ({ page }) => {
  const pageErrors: Error[] = [];
  page.on("pageerror", error => pageErrors.push(error));
  await page.goto("/");
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "SalValor, visão geral" })).toHaveAttribute("href", "/");
  const nav = header.getByRole("navigation", { name: "Navegação principal" });
  for (const name of ["Visão geral", "Extrato", "Gastos", "Classificações", "Contas", "Simulador"]) {
    await expect(nav.getByRole("link", { name, exact: true })).toBeVisible();
  }
  await expect(nav.getByRole("link", { name: "Visão geral", exact: true })).toHaveAttribute("aria-current", "page");
  const receivables = nav.getByRole("link", { name: "A receber", exact: true });
  await expect(receivables).toBeHidden();
  await nav.getByRole("button", { name: "Expandir Extrato" }).press("Enter");
  await expect(receivables).toHaveAttribute("href", "/a-receber");
  await expect(receivables).toBeVisible();
  await nav.getByRole("button", { name: "Recolher Extrato" }).click();
  await expect(receivables).toBeHidden();
  await expect(page.getByRole("heading", { name: "Lançamentos recentes" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Reembolsos", exact: true })).toHaveCount(0);

  const categories = page.getByRole("region", { name: "Gastos por categoria" });
  const pace = page.getByRole("slider", { name: "Dia do mês no gráfico de ritmo de gastos" });
  const filters = page.getByRole("button", { name: "Filtros", exact: true });
  await filters.click();
  await expect(page.getByRole("combobox", { name: "Categoria", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Fechar", exact: true }).click();
  await categories.getByText("Todas as categorias", { exact: true }).click();
  await expect(categories.getByText("Sem categoria")).toBeVisible();
  await page.getByRole("combobox", { name: "Período" }).click();
  await page.getByRole("option", { name: /setembro de 2026/i }).click();
  await expect(categories.getByText("Viagem")).toBeVisible();
  await expect(categories.getByText("Sem categoria")).toHaveCount(0);
  await expect(pace).toHaveAttribute("aria-valuetext", /Dia 30 de setembro/);
  await pace.press("Home");
  await pace.press("ArrowRight");
  await expect(pace).toHaveAttribute("aria-valuetext", /Dia 2 de setembro/);
  await page.goto("/?mes=2026-09");
  await expect(page.getByRole("slider", { name: "Dia do mês no gráfico de ritmo de gastos" }))
    .toHaveAttribute("aria-valuetext", /Dia 30 de setembro/);
  await expect(page.getByRole("region", { name: "Ritmo de gastos" }).getByRole("link", { name: /Ver detalhes/ }))
    .toHaveAttribute("href", /dia=30/);
  expect(pageErrors).toEqual([]);
});

for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
  test(`previews and applies dashboard filters at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/?mes=2026-10");
    const trigger = page.getByRole("button", { name: /^Filtros/ });
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Filtros" });
    const count = dialog.getByRole("status");
    const initialCount = await count.textContent();
    await dialog.getByRole("combobox", { name: "Categoria" }).click();
    await page.getByRole("option", { name: "Alimentação", exact: true }).click();
    await page.keyboard.press("Escape");
    await expect(count).not.toHaveText(initialCount ?? "");
    await expect(page).not.toHaveURL(/categoria=/);
    await page.keyboard.press("Escape");
    const discard = page.getByRole("dialog", { name: "Descartar alterações?" });
    await expect(discard).toBeVisible();
    await discard.getByRole("button", { name: "Continuar editando" }).click();
    await expect(dialog.getByRole("combobox", { name: "Categoria" })).toHaveText("Alimentação");
    await dialog.getByRole("button", { name: "Fechar" }).click();
    await discard.getByRole("button", { name: "Descartar alterações" }).click();
    await expect(trigger).toBeFocused();
    await trigger.click();
    await expect(dialog.getByRole("combobox", { name: "Categoria" })).toHaveText("Todas as categorias");
    await dialog.getByRole("combobox", { name: "Categoria" }).click();
    await page.getByRole("option", { name: "Alimentação", exact: true }).click();
    await page.keyboard.press("Escape");
    await dialog.getByRole("button", { name: "Aplicar filtros" }).click();
    await expect(page).toHaveURL(/categoria=/);
    await expect(page).toHaveURL(/mes=2026-10/);
    await trigger.click();
    await expect(dialog.getByRole("combobox", { name: "Categoria" })).toHaveText("Alimentação");
    await dialog.getByRole("button", { name: "Limpar" }).click();
    await expect(dialog.getByRole("combobox", { name: "Categoria" })).toHaveText("Todas as categorias");
    await expect(page).toHaveURL(/categoria=/);
    await dialog.getByRole("button", { name: "Aplicar filtros" }).click();
    await expect(page).not.toHaveURL(/categoria=/);
  });
}

test("keeps section navigation synchronized with the URL", async ({ page }) => {
  const hydrationErrors: string[] = [];
  page.on("console", message => {
    if (message.type() === "error" && /hydrat/i.test(message.text())) hydrationErrors.push(message.text());
  });
  page.on("pageerror", error => {
    if (/hydrat/i.test(error.message)) hydrationErrors.push(error.message);
  });
  const cases = [
    { url: "/lancamentos?mes=2026-09", group: "Extrato", label: "Detalhes do extrato", tabs: ["Lançamentos", "A receber"], active: "Lançamentos" },
    { url: "/gastos?aba=ritmo&mes=2026-09", group: "Gastos", label: "Detalhes de gastos", tabs: ["Por categoria", "Ritmo de gastos", "Orçamentos"], active: "Ritmo de gastos" },
    { url: "/contas?aba=evolucao&banco=Teste", group: "Contas", label: "Detalhes de contas", tabs: ["Contas", "Evolução", "Investimentos", "Cartões", "Conexões", "Patrimônio", "Metas"], active: "Evolução" },
    { url: "/patrimonio", group: "Contas", label: "Detalhes de contas", tabs: ["Contas", "Evolução", "Investimentos", "Cartões", "Conexões", "Patrimônio", "Metas"], active: "Patrimônio" },
    { url: "/metas", group: "Contas", label: "Detalhes de contas", tabs: ["Contas", "Evolução", "Investimentos", "Cartões", "Conexões", "Patrimônio", "Metas"], active: "Metas" },
    { url: "/classificacoes?aba=etiquetas", group: "Classificações", label: "Catálogos de classificação", tabs: ["Categorias e regras", "Etiquetas"], active: "Etiquetas" },
  ];
  for (const item of cases) {
    await page.goto(item.url);
    const sidebar = page.locator(".salvalor-nav-group").filter({ has: page.getByRole("link", { name: item.group, exact: true }) }).locator(".salvalor-subnav");
    const subheader = page.getByRole("navigation", { name: item.label });
    await expect(sidebar.getByRole("link")).toHaveText(item.tabs);
    await expect(subheader.getByRole("link")).toHaveText(item.tabs);
    await expect(sidebar.getByRole("link", { name: item.active, exact: true })).toHaveAttribute("aria-current", "page");
    await expect(subheader.getByRole("link", { name: item.active, exact: true })).toHaveAttribute("aria-current", "page");
  }
  await page.goto("/gastos?aba=ritmo&mes=2026-09&categoria=moradia");
  await page.getByRole("navigation", { name: "Detalhes de gastos" }).getByRole("link", { name: "Por categoria" }).click();
  await expect(page).toHaveURL(/mes=2026-09/);
  await expect(page).toHaveURL(/categoria=moradia/);
  await expect(page.locator(".salvalor-subnav").getByRole("link", { name: "Por categoria" })).toHaveAttribute("aria-current", "page");
  expect(hydrationErrors).toEqual([]);
});

test("hydrates navigation when the browser URL changes before hydration", async ({ page }) => {
  const hydrationErrors: string[] = [];
  page.on("console", message => {
    if (message.type() === "error" && /hydrat/i.test(message.text())) hydrationErrors.push(message.text());
  });
  page.on("pageerror", error => {
    if (/hydrat/i.test(error.message)) hydrationErrors.push(error.message);
  });
  await page.addInitScript(() => {
    if (window.location.pathname === "/acesso") window.history.replaceState(null, "", "/contas?aba=evolucao");
  });
  await page.goto("/acesso");
  const nav = page.getByRole("navigation", { name: "Navegação principal" });
  await expect(nav.getByRole("link", { name: "Evolução", exact: true })).toHaveAttribute("aria-current", "page");
  expect(hydrationErrors).toEqual([]);
});

test("keeps category colors stable and communicates spending and transaction direction", async ({ page }) => {
  await page.goto("/");
  const categories = page.getByRole("region", { name: "Gastos por categoria" });
  const categoryBar = (name: string) => categories.getByRole("listitem")
    .filter({ has: page.getByText(name, { exact: true }) }).locator(".MuiLinearProgress-bar");
  await expect(categoryBar("Moradia")).toHaveCSS("background-color", "rgb(117, 165, 138)");
  await expect(categoryBar("Alimentação")).toHaveCSS("background-color", "rgb(117, 165, 138)");
  await page.getByRole("combobox", { name: "Período" }).click();
  await page.getByRole("option", { name: /setembro de 2026/i }).click();
  await expect(categoryBar("Moradia")).toHaveCSS("background-color", "rgb(117, 165, 138)");
  await page.getByRole("combobox", { name: "Período" }).click();
  await page.getByRole("option", { name: /novembro de 2026/i }).click();

  const chart = page.getByRole("region", { name: "Ritmo de gastos" });
  await expect(chart.locator("path.chart-above")).toHaveCSS("stroke", "rgb(166, 79, 56)");
  await expect(chart.locator("path.chart-below")).toHaveCSS("stroke", "rgb(40, 101, 145)");
  const slider = chart.getByRole("slider");
  await expect(slider).toHaveAttribute("aria-valuetext", /Média de 5 meses completos R\$\s*2\.026,16.*89,34 \(4,4%\) acima da média/);
  await expect(chart.getByText(/89,34 \(4,4%\) acima da média/)).toBeVisible();
  await slider.press("Home");
  await slider.press("ArrowRight");
  await expect(slider).toHaveAttribute("aria-valuetext", /Dia 2 de novembro/);

  await page.getByRole("navigation", { name: "Navegação principal" }).getByRole("link", { name: "Extrato" }).click();
  const transactions = page.getByRole("table", { name: "Lançamentos filtrados" });
  const fuel = transactions.getByRole("row").filter({ has: page.getByRole("link", { name: "Posto", exact: true }) });
  await expect(fuel.getByText("Transporte", { exact: true })).toBeVisible();
  await expect(transactions.getByText(/\+R\$\s*6\.850,00/)).toHaveCSS("color", "rgb(23, 100, 64)");
  await expect(transactions.getByText(/\+R\$\s*500,00/)).toHaveCSS("color", "rgb(23, 100, 64)");
  await expect(transactions.getByText(/-R\$\s*230,00/)).toHaveCSS("color", "rgb(150, 63, 57)");
  await expect(transactions.getByText(/-R\$\s*1\.600,00/)).toHaveCSS("color", "rgb(150, 63, 57)");
});

test.describe("mobile layout", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: "dark" });

  test("stacks the cards and allows touching the line chart", async ({ page }) => {
    await page.goto("/");
    const header = page.getByRole("banner");
    const logo = await header.getByRole("link", { name: "SalValor, visão geral" }).boundingBox();
    const profile = await header.getByLabel("Minha conta").boundingBox();
    expect(profile?.x).toBeGreaterThan((logo?.x ?? 0) + (logo?.width ?? 0));
    expect(profile?.height).toBeGreaterThanOrEqual(44);
    const nav = page.getByRole("navigation", { name: "Navegação principal" });
    await expect(nav.getByRole("link")).toHaveText(["Início", "Extrato", "Gastos", "Contas"]);
    await nav.getByText("Mais", { exact: true }).click();
    await expect(nav.getByRole("link", { name: "Classificações", exact: true })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Simulador", exact: true })).toBeVisible();
    await nav.getByText("Mais", { exact: true }).click();
    const accounts = page.getByRole("region", { name: "Saldo em contas", exact: true });
    const cards = page.getByRole("region", { name: "Limite usado nos cartões" });
    await expect(accounts).toBeVisible();
    await expect(cards).toBeVisible();
    const accountsBox = await accounts.boundingBox();
    const cardsBox = await cards.boundingBox();
    expect(accountsBox?.x).toBe(cardsBox?.x);
    expect(cardsBox?.y).toBeGreaterThan((accountsBox?.y ?? 0) + (accountsBox?.height ?? 0));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

    const plot = page.getByRole("region", { name: "Ritmo de gastos" }).locator(".chart-plot");
    await expect(plot.locator("path.chart-below")).toHaveCSS("stroke", "rgb(121, 188, 242)");
    await plot.tap({ position: { x: 2, y: 24 } });
    await expect(page.getByRole("slider", { name: "Dia do mês no gráfico de ritmo de gastos" }))
      .toHaveAttribute("aria-valuetext", /Dia 1 de novembro/);
  });
});

test("follows the system theme and keeps a manual choice across pages and reloads", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(250, 251, 252)");
  const toggle = page.getByRole("button", { name: "Tema escuro" });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(17, 24, 39)");
  await page.getByRole("navigation", { name: "Navegação principal" }).getByRole("link", { name: "Extrato" }).click();
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await toggle.click();
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(250, 251, 252)");
});
