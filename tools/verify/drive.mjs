// Journeys for the ASÜ.APP verification harness. Run via `tools/verify/bin/verify drive <journey> [device=mobile]`.
// Manual: .claude/skills/verify-asu/SKILL.md, feature map in .claude/skills/verify-asu/features/.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { observeRules, verifyAccess } from "./access.mjs";

const cache = process.env.VERIFY_CACHE ?? `${process.env.HOME}/.cache/verify-asu`;
const { chromium, devices, request } = createRequire(`${cache}/`)("playwright");

const URL = process.env.VERIFY_URL;
const DIR = process.env.VERIFY_DIR;
const AUTH_LOG = process.env.VERIFY_AUTH_LOG;
const EMAIL = process.env.DEMO_EMAIL;
const PASSWORD = process.env.DEMO_PASSWORD;

const [journey, ...rest] = process.argv.slice(2);
const device = rest.includes("device=mobile") ? "mobile" : "desktop";
const path = rest.find((a) => a.startsWith("path="))?.slice(5) ?? "/einsaetze";

// Hosts of the production system. Any request to them is a safety violation: verification runs
// against the local stack only (no real accounts, no real emails, no production data).
const PRODUCTION = [/(^|\.)xn--as-yka\.app$/, /(^|\.)asü\.app$/, /(^|\.)resend\.com$/];
const LOCAL = new Set(["localhost", "127.0.0.1"]);

const journeys = { warmup, page: pageJourney, login, otp, access, offline, monitoring, alerts, rules, blocked };
if (!journeys[journey]) {
  console.error(`usage: verify drive <${Object.keys(journeys).join("|")}> [device=mobile] [path=/route]`);
  process.exit(2);
}

const prefix = `${journey}-${device}`;
const violations = [];
const blockedExternal = [];
const consoleErrors = [];
let step = 0;

const browser = await chromium.launch();
const context = await browser.newContext(
  device === "mobile" ? { ...devices["Pixel 7"], locale: "de-DE" } : { viewport: { width: 1440, height: 900 }, locale: "de-DE" },
);
await context.route("**/*", (route) => {
  const host = new globalThis.URL(route.request().url()).hostname;
  if (LOCAL.has(host)) return route.continue();
  if (PRODUCTION.some((re) => re.test(host))) violations.push(route.request().url());
  else blockedExternal.push(route.request().url());
  return route.abort("blockedbyclient");
});
// WebSockets bypass context.route; apply the same rule to them.
await context.routeWebSocket(/.*/, (ws) => {
  const host = new globalThis.URL(ws.url()).hostname;
  if (LOCAL.has(host)) return ws.connectToServer();
  if (PRODUCTION.some((re) => re.test(host))) violations.push(ws.url());
  else blockedExternal.push(ws.url());
  ws.close();
});
const page = await context.newPage();
page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));

async function shot(name) {
  step += 1;
  const file = join(DIR, `${prefix}-${String(step).padStart(2, "0")}-${name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  console.log(`evidence: ${file}`);
}

let result = "PASS";
let error = null;
try {
  await journeys[journey]();
} catch (e) {
  result = "FAIL";
  error = e.message.split("\n")[0];
  await shot("failure").catch(() => {});
}
if (violations.length) {
  result = "FAIL";
  error = `SAFETY VIOLATION: request to production ${violations[0]}`;
}
await browser.close();

const report = { journey, device, result, error, violations, blockedExternal, consoleErrors };
writeFileSync(join(DIR, `${prefix}-result.json`), JSON.stringify(report, null, 2));
console.log(`result: ${result}${error ? ` (${error})` : ""}`);
process.exit(result === "PASS" ? 0 : 1);

// ---- Journeys -------------------------------------------------------------------------------

async function access() {
  await signIn();
  await verifyAccess({ origin: URL, page, shot, request });
}

// Keep Vite assets reachable while disconnecting rule reads and holding sync writes.
async function offline() {
  let disconnected = true;
  await context.route(URL + "/_sync/rules?**", route =>
    disconnected ? route.abort("internetdisconnected") : route.fallback()
  );
  await signIn();
  const start = page.getByRole("button", { name: "Einsatz starten" });
  const squad = page.getByRole("button", { name: "Mit Trupp starten" });
  await page.getByText(/Vor dem ersten Einsatz/).waitFor({ timeout: 8000 });
  if (await start.isEnabled() || await squad.isEnabled()) throw new Error("Unverified start available");
  await shot("first-sync-required");
  disconnected = false;
  await page.getByRole("button", { name: "Erneut versuchen" }).click();
  await page.locator("#with-squad:enabled").waitFor({ timeout: 8000 });
  const observer = await observeRules(URL, page);
  try {
    disconnected = true;
    await context.route(URL + "/api/sync-token?**", route =>
      disconnected ? route.abort("internetdisconnected") : route.fallback()
    );
    await page.reload();
    const warning = page.getByText(/Überwachungsregeln sind möglicherweise veraltet/);
    await warning.waitFor({ timeout: 15000 });
    await shot("cached");
    const description = "Offline " + Date.now();
    await page.getByRole("textbox", { name: "Bezeichnung" }).fill(description);
    await squad.click({ timeout: 8000 });
    await page.waitForURL(/\/einsatz\/.+\/ueberwachung$/, { timeout: 10000 });
    await warning.waitFor();
    await page.getByText("Im Einsatz").first().waitFor({ timeout: 8000 });
    await shot("offline-start");
    // LiveStore cancels beforeunload while the local leader has pending edits.
    // Playwright's forced navigation would otherwise skip the browser's prompt.
    await page.waitForFunction(() =>
      window.dispatchEvent(new Event("beforeunload", { cancelable: true })), null, { timeout: 15000 });
    if (observer.hasStart(description)) throw new Error("Offline write reached server early");
    disconnected = false;
    const url = page.url();
    await page.goto(URL + "/einsaetze");
    await page.locator("#with-squad:enabled").waitFor({ timeout: 15000 });
    await page.getByText(description, { exact: true }).first().waitFor({ timeout: 10000 });
    await observer.waitFor("v1.OperationCreated", args =>
      args.description === description && args.startedWithCachedRules && !!args.rulesReceipt);
    await observer.waitFor("v1.SquadStarted");
    await page.goto(url);
    await warning.waitFor({ timeout: 15000 });
    await shot("after-reconnect");
    await page.goto(URL + "/einsaetze");
    await page.locator("#with-squad:enabled").waitFor({ timeout: 15000 });
    if (await warning.count()) throw new Error("Connected form still stale");
  } finally {
    observer.close();
  }
}

async function signIn() {
  await page.goto(`${URL}/anmelden`);
  await page.getByRole("textbox", { name: "E-Mail" }).fill(EMAIL);
  await page.getByRole("textbox", { name: "Passwort", exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  await page.waitForURL(/\/einsaetze$/, { timeout: 30_000 });
  await page.getByRole("button", { name: "Einsatz starten" }).waitFor({ timeout: 30_000 });
  // The floating "Erste Schritte" checklist (admins, fresh org) can cover the form. Close it like a
  // user would. On phones its close button sits outside the viewport (no mobile layout, see
  // features/einsatz-ueberwachung.md), so this is best effort and journeys that need the form fail there.
  await page.getByRole("button", { name: "Erste Schritte ausblenden" }).click({ timeout: 3_000 }).catch(() => {});
}

// Used by `verify launch` before it reports ready: the first page load makes Vite optimize the
// LiveStore dependencies and reload, so sign in until the app is usable.
async function warmup() {
  for (let attempt = 1; ; attempt++) {
    try {
      await signIn();
      return;
    } catch (e) {
      if (attempt === 4) throw e;
      console.log(`warmup: attempt ${attempt} not usable yet, retrying`);
    }
  }
}

// Signed in as the demo admin, open one route and screenshot it (before/after evidence for small
// changes). `path=` is any app route, e.g. path=/einstellungen/profil.
async function pageJourney() {
  await signIn();
  if (path !== "/einsaetze") await page.goto(`${URL}${path}`);
  // The sync WebSocket keeps the network busy, so "networkidle" never comes; give the route a moment.
  await page.waitForTimeout(1_500);
  await shot(path.replace(/\W+/g, "-").replace(/^-|-$/g, "") || "root");
}

// Password sign-in lands on the operations page with the seeded organization.
async function login() {
  await signIn();
  await page.getByRole("button", { name: /FF Musterstadt/ }).first().waitFor();
  await shot("einsaetze");
}

// Sign-in with an emailed code. The local auth worker has no mail key, so the code only appears
// in its log: this proves the mail was not sent and lets the journey read it.
async function otp() {
  await page.goto(`${URL}/anmelden`);
  await page.getByRole("tab", { name: "E-Mail-Code" }).click();
  await page.getByRole("textbox", { name: "E-Mail" }).fill(EMAIL);
  const before = readFileSync(AUTH_LOG, "utf8").length;
  await page.getByRole("button", { name: "Code senden" }).click();
  let code = null;
  for (let i = 0; i < 40 && !code; i++) {
    await page.waitForTimeout(250);
    const log = readFileSync(AUTH_LOG, "utf8").slice(before);
    if (log.includes(`[email:dev] to=${EMAIL}`)) code = log.match(/\b(\d{6})\b/)?.[1] ?? null;
  }
  if (!code) throw new Error("no OTP code in the local auth log");
  await shot("code-requested");
  await page.locator("#otp-code").fill(code);
  await page.waitForURL(/\/einsaetze$/, { timeout: 30_000 });
  await shot("einsaetze");
}

// Core monitoring flow: operation, squad with a free-text member, start, missing-Sicherheitstrupp
// alert, a pressure reading, the Einsatzverlauf and the PDF protocol.
async function monitoring() {
  const opUrl = await operationWithSquad("Übung Verify");
  await page.getByRole("button", { name: "Einsatz starten" }).click();
  await page.getByText("Im Einsatz").first().waitFor({ timeout: 10_000 });
  await expectAlert(/Kein Sicherheitstrupp in Bereitstellung/);
  await shot("started");

  await page.getByRole("textbox", { name: "Meldung" }).fill("Lage unverändert");
  await page.getByRole("spinbutton", { name: "Druck", exact: true }).fill("280");
  await page.getByRole("spinbutton", { name: "Druck", exact: true }).press("Enter");
  await page.getByText("Lage unverändert").first().waitFor({ timeout: 10_000 });
  await shot("pressure-recorded");

  // Switch tabs like a user. A full reload right after a commit is a different scenario.
  await page.getByRole("link", { name: "Einsatz", exact: true }).click();
  await page.waitForURL(opUrl);
  for (const entry of ["Einsatz angelegt", "Einsatz gestartet", "Lage unverändert"]) {
    await page.getByText(entry).first().waitFor({ timeout: 10_000 });
  }
  await shot("einsatzverlauf");

  const download = page.waitForEvent("download", { timeout: 20_000 });
  await page.getByRole("button", { name: /PDF/ }).first().click();
  const file = await download;
  const pdf = join(DIR, `${prefix}-${file.suggestedFilename()}`);
  await file.saveAs(pdf);
  if (!readFileSync(pdf).subarray(0, 5).toString().startsWith("%PDF")) throw new Error("download is not a PDF");
  console.log(`evidence: ${pdf}`);
}

// A squad entered after it went in: start time 12 minutes ago, no reading since. ASU-R03 requires
// the Druckabfrage alert, and the prediction must account for 12 minutes of consumption
// (ASU-R02: 10 bar/min from 300 bar, so at most 180 bar).
async function alerts() {
  await operationWithSquad("Übung Alarme");
  const start = new Date(Date.now() - 12 * 60_000);
  const hhmm = `${String(start.getHours()).padStart(2, "0")}:${String(start.getMinutes()).padStart(2, "0")}`;
  await page.getByRole("textbox", { name: "Startzeit" }).fill(hhmm);
  await page.getByRole("button", { name: "Einsatz starten" }).click();
  await page.getByText("Im Einsatz").first().waitFor({ timeout: 10_000 });
  await shot("started-12-min-ago");
  const restdruck = Number(await page.getByText("Restdruck", { exact: true }).locator("xpath=preceding-sibling::*[1]").innerText());
  console.log(`restdruck: ${restdruck} bar`);
  if (!(restdruck <= 180)) throw new Error(`Restdruck ${restdruck} bar after 12 min, expected <= 180 bar`);
  await expectAlert(/Druck/);
  await shot("alerts");
}

// Organization rules (ASU-R01) reach the alerts: with a Rückzugsdruck above the Startdruck, a freshly
// started squad must retreat at once (ASU-R04). A reset affects only the next operation.
async function rules() {
  await signIn();
  const observer = await observeRules(URL, page);
  try {
    await verifyRuleSnapshots(observer);
  } finally {
    observer.close();
  }
}

async function verifyRuleSnapshots(observer) {
  await page.goto(`${URL}/einstellungen/einsaetze`);
  const retreat = page.getByLabel("Rückzugsdruck (bar)");
  // A value JavaScript cannot hold exactly is refused at input.
  await retreat.fill("9007199254740993");
  await retreat.press("Enter");
  await page.getByRole("alert").filter({ hasText: "Zahl zu groß." }).waitFor({ timeout: 5_000 });
  await retreat.fill("310");
  await retreat.press("Enter");
  await observer.waitFor("v1.MonitoringRulesSet", (args) => args.retreatPressure === 310);
  await shot("retreat-310");

  await page.goto(`${URL}/einsaetze`);
  await operationWithSquad("Übung Regeln", { signedIn: true });
  await page.getByRole("button", { name: "Einsatz starten" }).click();
  await page.getByText("Im Einsatz").first().waitFor({ timeout: 10_000 });
  await expectAlert(/muss den Rückzug antreten/);
  await observer.waitFor("v1.SquadStarted");
  await shot("retreat-alert");
  const opUrl = page.url();

  await page.goto(`${URL}/einstellungen/einsaetze`);
  await page.getByLabel("Rückzugsdruck (bar)").fill("");
  await page.getByLabel("Rückzugsdruck (bar)").press("Enter");
  await page.waitForFunction(() => document.getElementById("monitoring-rule-retreatPressure")?.value === "60", null, { timeout: 10_000 });
  await observer.waitFor("v1.MonitoringRulesSet", (args) => args.retreatPressure === null);
  await shot("retreat-default");

  await page.goto(opUrl);
  await page.getByText("Im Einsatz").first().waitFor({ timeout: 10_000 });
  await expectAlert(/muss den Rückzug antreten/);
  await shot("existing-operation-keeps-alert");

  await page.goto(`${URL}/einsaetze`);
  await operationWithSquad("Übung Standard", { signedIn: true });
  await page.getByRole("button", { name: "Einsatz starten" }).click();
  await page.getByText("Im Einsatz").first().waitFor({ timeout: 10_000 });
  await expectAlert(/Kein Sicherheitstrupp/);
  if (await page.getByRole("alert").filter({ hasText: /Rückzug/ }).count()) throw new Error("New operation reused the old Rückzugsdruck");
  await observer.waitFor("v1.OperationCreated", (args) => args.monitoringRules?.retreatPressure === 60);
  await shot("new-operation-default");
}

async function operationWithSquad(name, { signedIn = false } = {}) {
  if (!signedIn) await signIn();
  else await page.getByRole("textbox", { name: "Bezeichnung" }).waitFor({ timeout: 15_000 });
  await page.getByRole("textbox", { name: "Bezeichnung" }).fill(name);
  await page.getByRole("textbox", { name: "Einsatzort" }).fill("Feuerwehrhaus");
  await page.getByRole("button", { name: "Einsatz starten" }).click();
  await page.waitForURL(/\/einsatz\/.+\/ueberwachung$/, { timeout: 15_000 });
  const opUrl = page.url().replace(/\/ueberwachung$/, "");
  await page.getByRole("button", { name: "Trupp hinzufügen" }).click();
  await page.getByRole("button", { name: "Trupp 1" }).waitFor();
  await pickCombobox("Truppmitglied auswählen...", "Max Muster");
  await pickCombobox("Organisation auswählen...", "FF Nachbarort");
  await page.getByRole("spinbutton", { name: "Startdruck" }).fill("300");
  await page.getByRole("checkbox", { name: "Truppführer/in" }).check();
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await page.getByText("Max Muster").first().waitFor();
  await shot("squad-ready");
  return opUrl;
}

// Proves the safety guard: navigating to the production app is refused by the harness.
async function blocked() {
  const response = await page.goto("https://www.xn--as-yka.app/einsaetze").catch((e) => e);
  if (!(response instanceof Error)) throw new Error("production request was not blocked");
  if (!violations.length) throw new Error("guard did not record the production request");
  console.log(`blocked: ${violations[0]}`);
  violations.length = 0; // expected here; the journey passes because the guard held
}

async function pickCombobox(placeholder, value) {
  await page.getByRole("combobox").filter({ hasText: placeholder }).first().click();
  await page.getByPlaceholder("Suchen...").fill(value);
  await page.getByRole("button", { name: value }).click();
}

async function expectAlert(text) {
  await page.getByRole("alert").filter({ hasText: text }).first().waitFor({ timeout: 15_000 });
}
