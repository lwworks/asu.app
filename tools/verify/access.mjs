import assert from "node:assert/strict";
import { once } from "node:events";

// Exercise the actual local worker boundary independently from the UI permission checks.
export async function verifyAccess({ origin, page, shot, request }) {
  assert.match(origin, /^http:\/\/localhost:\d+$/);
  const admin = await request.newContext({ storageState: await page.context().storageState() });
  const member = await request.newContext();
  const email = `member-${crypto.randomUUID()}@asu.local`;
  async function api(actor, method, path, data) {
    const response = await actor.fetch(origin + "/api/" + path, {
      method, data, headers: { Origin: origin }, maxRedirects: 0,
    });
    assert.ok(response.ok(), `${method} ${path.split("/")[0]} returned ${response.status()}`);
    return response.json();
  }

  async function personal(isAdmin) {
    await page.goto(origin + "/personal");
    await page.getByText("Verfügbares Personal").waitFor();
    for (const name of ["Personal hinzufügen", "Personal aus Datei importieren"]) {
      assert.equal(await page.getByText(name, { exact: true }).count(), Number(isAdmin), name);
    }
    if (!isAdmin) {
      await page.getByText("Muster", { exact: true }).waitFor({ timeout: 10000 });
      assert.equal(await page.getByText("Open menu", { exact: true }).count(), 0);
    }
    await shot(isAdmin ? "admin" : "member");
  }

  await personal(true);
  const name = "Rollentest " + crypto.randomUUID().slice(0, 8);
  const { orgId } = await api(admin, "POST", "orgs", { name });
  const org = "orgs/" + orgId;
  const { user } = await api(member, "POST", "auth/sign-up/email", {
    email, password: crypto.randomUUID(), name: "Test Member",
  });
  await api(admin, "POST", org + "/invites", { emails: [email], role: "member" });
  const [invite] = await api(member, "GET", "invites/pending");
  await api(member, "POST", "invites/" + invite.code + "/redeem", {});
  const membership = org + "/members/" + user.id;
  const { token } = await api(member, "GET", "sync-token?orgId=" + orgId);
  const socket = connect(origin, orgId, token);
  try {
    await once(socket, "open", { signal: AbortSignal.timeout(5000) });
    const operation = { name: "v1.OperationLocationSet", args: { id: "local", location: "Test" } };
    const rules = { name: "v1.MonitoringRulesSet", args: { retreatPressure: 80 } };
    const radio = { name: "v1.DefaultRadioGroupSet", args: { radioGroup: "Test" } };
    const personnel = { name: "v1.ForceCreated", args: {
      id: "test", name: "Muster", organization: "Test", updatedAt: new Date().toISOString(),
    } };
    const accepted = [];
    async function push(allowed, ...events) {
      const batch = events.map((event, i) => ({
        clientId: "verify", ...event, sessionId: "access",
        parentSeqNum: accepted.length + i, seqNum: accepted.length + i + 1,
      }));
      const reply = await exchange(socket, { _tag: "WSMessage.PushReq", batch });
      assert.equal(reply._tag, allowed ? "WSMessage.PushAck" : "WSMessage.Error");
      if (allowed) accepted.push(...events.map(({ name }) => name));
      else assert.equal(reply.message, "Sync write denied");
    }
    const readRules = async (clientId) => {
      const query = new URLSearchParams({ storeId: orgId, userId: user.id, clientId });
      const response = await member.get(origin + "/_sync/rules?" + query, {
        headers: { Authorization: "Bearer " + token }, maxRedirects: 0,
      });
      assert.equal(response.status(), 200);
      return response.json();
    };
    const first = await readRules("verify");
    assert.equal(first.rules.retreatPressure, 60);
    const start = { name: "v1.OperationCreated", args: {
      id: "offline", slug: "offline", description: "Offline", createdAt: new Date().toISOString(),
      recordKeeper: "Test", monitoringRules: first.rules, rulesReceipt: first.id,
      rulesRevision: first.revision, startedWithCachedRules: true,
    } };
    await push(false, { ...start, args: { ...start.args, rulesReceipt: undefined } });
    await push(false, { ...start, clientId: "other" });
    await push(false, { ...start, args: { ...start.args, startedWithCachedRules: "false" } });
    const adminToken = await api(admin, "GET", "sync-token?orgId=" + orgId);
    const other = connect(origin, orgId, adminToken.token);
    try {
      await once(other, "open", { signal: AbortSignal.timeout(5000) });
      const denied = await exchange(other, { _tag: "WSMessage.PushReq", batch: [
        { ...start, clientId: "verify", sessionId: "access", parentSeqNum: 0, seqNum: 1 },
      ] });
      assert.equal(denied.message, "Sync write denied");
    } finally {
      other.close(1000);
    }
    await push(false, operation, { ...start, args: {
      ...start.args, monitoringRules: { ...first.rules, retreatPressure: 0 },
    } });
    await push(false, operation, rules);
    await push(false, radio);
    await push(false, personnel);
    await push(true, operation);
    await api(admin, "PATCH", membership, { role: "admin" });
    await push(true, rules, radio, personnel);
    await api(admin, "PATCH", membership, { role: "member" });
    await push(false, rules);
    const latest = await readRules("verify");
    assert.equal(latest.rules.retreatPressure, 80);
    assert.ok(latest.revision > first.revision);
    // A genuine start queued before the edit must still upload afterwards.
    await push(true, start);
    const history = await exchange(socket, { _tag: "WSMessage.PullReq" });
    assert.deepEqual(history.batch.map(({ eventEncoded }) => eventEncoded.name), accepted);

    await page.context().clearCookies();
    await page.context().addCookies((await member.storageState()).cookies);
    await personal(false);

    // A settings form can stay open while its owner is demoted. Use the real
    // persisted client so a rejected edit cannot silently stall operation sync.
    await api(admin, "PATCH", membership, { role: "admin" });
    await page.goto(origin + "/einstellungen/einsaetze");
    const radioInput = page.getByLabel("Standard-Rufgruppe");
    await radioInput.waitFor();
    assert.equal(await radioInput.inputValue(), "Test");
    await api(admin, "PATCH", membership, { role: "member" });
    await radioInput.fill("Rejected");
    await radioInput.press("Enter");
    await page.waitForFunction(() => document.getElementById("default-radio-group")?.value === "Test", null, { timeout: 8000 });
    await page.locator('a[href="/einsaetze"]').first().click();
    await page.getByRole("textbox", { name: "Bezeichnung" }).fill("Rollentest");
    await page.getByRole("textbox", { name: "Einsatzort" }).fill("Feuerwehrhaus");
    await page.getByRole("button", { name: "Einsatz starten" }).click();
    await page.waitForURL(/\/einsatz\/.+\/ueberwachung$/, { timeout: 15000 });
    const checkSync = async () => {
      const log = await exchange(socket, { _tag: "WSMessage.PullReq" });
      assert.equal(log.batch.filter(({ eventEncoded }) => eventEncoded.name === radio.name).length, 1);
      return log.batch.some(({ eventEncoded }) => eventEncoded.name === "v1.OperationCreated"
        && eventEncoded.args.description === "Rollentest" && eventEncoded.args.radioGroup === "Test");
    };
    for (let attempt = 0; attempt < 20 && !await checkSync(); attempt++) await page.waitForTimeout(250);
    assert.ok(await checkSync(), "Operation stalled after role change");
    await page.reload();
    await page.getByText("Rollentest", { exact: true }).first().waitFor({ timeout: 10000 });
    assert.ok(await checkSync());

    // Switch accounts on the same device. The new user pulls the shared log
    // but opens a separate persistent queue and worker for this organization.
    await page.context().clearCookies();
    await page.context().addCookies((await admin.storageState()).cookies);
    await page.goto(origin + "/einstellungen/einsaetze");
    const switcher = page.getByRole("button", { name: /Organisation wechseln/ });
    await switcher.waitFor();
    if (!(await switcher.innerText()).includes(name)) {
      await switcher.click();
      await page.getByRole("menuitem", { name }).click();
    }
    await page.waitForFunction(() => document.getElementById("default-radio-group")?.value === "Test", null, { timeout: 10000 });
    const stores = await page.evaluate(async (id) => {
      const root = await navigator.storage.getDirectory();
      let count = 0;
      for await (const key of root.keys()) if (key.startsWith("livestore-" + id + "_")) count++;
      return count;
    }, orgId);
    assert.equal(stores, 2, "Expected independent stores for the two accounts");
    await api(admin, "DELETE", membership);
    await push(false, operation);
  } finally {
    socket.close(1000);
    await api(admin, "DELETE", org);
    await member.dispose();
    await admin.dispose();
  }
}

function connect(origin, orgId, token) {
  assert.match(origin, /^http:\/\/localhost:\d+$/);
  const url = new URL("/_sync/websocket", origin.replace("http:", "ws:"));
  url.searchParams.set("storeId", orgId);
  url.searchParams.set("payload", encodeURIComponent(JSON.stringify({ authToken: token })));
  return new WebSocket(url);
}

// Wait for the worker's broadcast before forcing a full navigation. An optimistic
// input or alert can render while the write is still travelling to the local leader.
export async function observeRules(origin, page) {
  assert.match(origin, /^http:\/\/localhost:\d+$/);
  const get = async (path) => {
    const response = await page.request.get(origin + "/api/" + path, { maxRedirects: 0 });
    assert.ok(response.ok());
    return response.json();
  };
  const org = (await get("orgs")).find(({ name }) => name === "FF Musterstadt");
  const { token } = await get("sync-token?orgId=" + org.orgId);
  const socket = connect(origin, org.orgId, token);
  const events = [];
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message._tag === "WSMessage.PullRes") {
      for (const { eventEncoded } of message.batch) events.push(eventEncoded);
    }
  };
  await once(socket, "open", { signal: AbortSignal.timeout(5000) });
  return {
    close: () => socket.close(1000),
    hasStart: description => events.some(event =>
      event.name === "v1.OperationCreated" && event.args.description === description),
    async waitFor(name, matches = () => true) {
      for (let attempt = 0; attempt < 100; attempt++) {
        if (events.some((event) => event.name === name && matches(event.args))) return;
        await page.waitForTimeout(100);
      }
      throw new Error("Missing sync confirmation for " + name);
    },
  };
}

async function exchange(socket, message) {
  const requestId = crypto.randomUUID();
  const signal = AbortSignal.timeout(5000);
  socket.send(JSON.stringify({ ...message, requestId }));
  for (;;) {
    const [frame] = await once(socket, "message", { signal });
    const reply = JSON.parse(frame.data);
    if (reply.requestId === requestId || reply.requestId.requestId === requestId) return reply;
  }
}
