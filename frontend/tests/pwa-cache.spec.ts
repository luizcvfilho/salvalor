import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

test("offline page changes require a new service worker cache version", () => {
  const page = readFileSync("public/offline.html");
  const worker = readFileSync("public/service-worker.js", "utf8");
  const hash = createHash("sha256").update(page).digest("hex");
  expect(worker).toContain(`salvalor-offline-${hash}`);
});
