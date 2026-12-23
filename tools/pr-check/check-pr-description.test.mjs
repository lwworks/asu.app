import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { checkPullRequest } from "./check-pr-description.mjs";

const template = readFileSync(new URL("../../.github/pull_request_template.md", import.meta.url), "utf8");
const filled = template
  .replace(/^(## Was und warum)\n/m, "$1\n\nDer Kunde sieht jetzt X.\n")
  .replace(/^(## Für Lukas)\n/m, "$1\n\nBitte Y ansehen.\n")
  .replace(/^Linear: ([A-Z]+)-$/m, "Linear: $1-1")
  .replace("Klein | Normal | Kritisch", "Normal")
  .replace(/^- \[ \] (`verify-[\w.-]+`):$/m, "- [x] $1: page PASS (Desktop und Mobil)")
  .replace("## Unabhängiges Review\n", "## Unabhängiges Review\n\nSubagent mit frischem Kontext: keine Befunde.\n")
  .replace(/^(## Rückfragen.*)\n/m, "$1\n\nkeine\n")
  .replace("## Intent\n", "## Intent\n\nunverändert\n");
const run = (body, { labels = [], changedFiles = ["src/index.ts"] } = {}) => checkPullRequest({ body, labels, changedFiles });

describe("checkPullRequest", () => {
  it("ausgefüllte Vorlage ist ok", () => assert.deepEqual(run(filled), []));
  it("unausgefüllte Vorlage nennt jede Lücke", () => {
    const problems = run(template);
    assert.ok(problems.some((p) => p.includes("Linear")));
    assert.ok(problems.some((p) => p.includes("Stufe")));
    for (const s of ["Was und warum", "Unabhängiges Review", "Rückfragen", "Intent", "Für Lukas"]) assert.ok(problems.some((p) => p.includes(`„## ${s}“ ist leer`)), s);
  });
  it("fehlender Abschnitt wird gemeldet", () => {
    const without = filled.replace(/## Unabhängiges Review[\s\S]*?(?=## Rückfragen)/, "");
    assert.deepEqual(run(without), ["Abschnitt „## Unabhängiges Review“ fehlt."]);
  });
  it("Stufe mit Begründung ist ok", () => assert.deepEqual(run(filled.replace("**Stufe:** Normal", "**Stufe:** Kritisch, weil Preise betroffen sind")), []));
  it("geschützte Intent-Datei ohne Label schlägt fehl, mit Label nicht", () => {
    const changedFiles = ["context/requirements.md"];
    assert.equal(run(filled, { changedFiles }).length, 1);
    assert.deepEqual(run(filled, { changedFiles, labels: ["intent-freigabe"] }), []);
  });
  it("unveränderte Vorlagenzeilen zählen nicht als Belege", () => {
    const onlyTemplate = filled.replace(/^- \[x\] `verify-[\w.-]+`:.*$/m, "");
    assert.ok(run(onlyTemplate).some((p) => p.includes("„## Belege“ ist leer")));
  });
  it("spec.md ist nicht geschützt", () => assert.deepEqual(run(filled, { changedFiles: ["context/spec.md"] }), []));
});
