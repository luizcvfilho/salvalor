import { expect, test } from "@playwright/test";

test("installs a private-data-free offline fallback and restores the online view", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  const manifest = await page.locator('link[rel="manifest"]').getAttribute("href");
  expect(manifest).toBeTruthy();
  const response = await context.request.get(manifest as string);
  expect(await response.json()).toMatchObject({
    name: "SalValor", short_name: "SalValor", start_url: "/", display: "standalone",
    icons: [
      { src: "/icons/salvalor-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/salvalor-512.png", sizes: "512x512", type: "image/png" },
    ],
  });
  await expect(page).toHaveTitle("SalValor");
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("href", "/icons/salvalor-180.png");

  await page.goto("/contas");
  const cached = await page.evaluate(async () => {
    const names = await caches.keys();
    return (await Promise.all(names.map(async (name) => (await (await caches.open(name)).keys()).map((request) => new URL(request.url).pathname)))).flat();
  });
  expect(cached).toEqual(["/offline.html"]);

  await context.setOffline(true);
  await expect(page.getByRole("heading", { name: "Não foi possível conectar ao SalValor" })).toBeVisible();
  await expect(page.getByRole("banner")).toBeHidden();
  const writeSucceeded = await page.evaluate(() => fetch("/api/test", { method: "POST" }).then(() => true, () => false));
  expect(writeSucceeded).toBe(false);
  await page.goto("/lancamentos");
  await expect(page.getByRole("heading", { name: "Sem conexão com a internet" })).toBeVisible();
  await context.setOffline(false);
  await page.getByRole("link", { name: "Tentar novamente" }).click();
  await expect(page.getByRole("heading", { name: "Visão geral", exact: true })).toBeVisible();
});

test("hides financial data when the server is unreachable despite an online connection", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.route("**/http-error", (route) => route.fulfill({ status: 503 }));
  expect(await page.evaluate(() => fetch("/http-error").then((response) => response.status))).toBe(503);
  await expect(page.getByRole("banner")).toBeVisible();
  await context.route("**/network-failure", (route) => route.abort("connectionfailed"));
  expect(await page.evaluate(() => navigator.onLine)).toBe(true);
  expect(await page.evaluate(() => fetch("/network-failure").then(() => true, () => false))).toBe(false);
  await expect(page.getByRole("heading", { name: "Não foi possível conectar ao SalValor" })).toBeVisible();
  await expect(page.getByRole("banner")).toBeHidden();
  await page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(page.getByRole("heading", { name: "Visão geral", exact: true })).toBeVisible();
});
