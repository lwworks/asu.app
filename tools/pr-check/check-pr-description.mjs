// Checks a pull request description against .github/pull_request_template.md and guards protected Intent files.
// Usage (CI): node tools/pr-check/check-pr-description.mjs <event.json> <changed-files.txt>
import { readFileSync } from "node:fs";

export const PROTECTED = ["context/vision.md", "context/requirements.md"];
export const APPROVAL_LABEL = "intent-freigabe";
const SECTIONS = ["Was und warum", "Belege", "Unabhängiges Review", "Rückfragen", "Intent", "Für Lukas"];

// Lines copied unchanged from the template (e.g. "- [ ] `pnpm check` grün") are not content.
const TEMPLATE_LINES = new Set(
  readFileSync(new URL("../../.github/pull_request_template.md", import.meta.url), "utf8")
    .replace(/<!--[\s\S]*?-->/g, "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean),
);

const stripComments = (text) => text.replace(/<!--[\s\S]*?-->/g, "");

function section(body, title) {
  const lines = body.split("\n");
  const start = lines.findIndex((l) => l.startsWith(`## ${title}`));
  if (start === -1) return null;
  const end = lines.findIndex((l, i) => i > start && l.startsWith("## "));
  return lines.slice(start + 1, end === -1 ? undefined : end).join("\n");
}

// Unfilled template lines do not count as content.
const hasContent = (text) =>
  text.split("\n").some((l) => {
    const t = l.trim();
    return t !== "" && t !== "-" && t !== "- [ ]" && t !== "- [x]" && !TEMPLATE_LINES.has(t) && !/^- \[[ x]\] `?verify-[\w.-]+`?:?$/.test(t);
  });

export function checkPullRequest({ body, labels, changedFiles }) {
  const problems = [];
  const text = stripComments(body ?? "");

  const linear = text.match(/^Linear:(.*)$/m);
  if (!linear || !/[A-Z]+-\d+/.test(linear[1])) {
    problems.push("Zeile „Linear: <KEY>“ mit Issue-Key fehlt (ganz oben, wie in der Vorlage).");
  }

  const stage = text.match(/^\*\*Stufe:\*\*(.*)$/m);
  const unfilled = stage && /Klein\s*\|\s*Normal/.test(stage[1]);
  if (!stage || unfilled || !/^\s*(Klein|Normal|Kritisch)\b/.test(stage[1])) {
    problems.push("„**Stufe:**“ muss mit genau einer Stufe beginnen: Klein, Normal oder Kritisch (AGENTS.md, Sorgfalt nach Risiko).");
  }

  for (const title of SECTIONS) {
    const content = section(text, title);
    if (content === null) problems.push(`Abschnitt „## ${title}“ fehlt.`);
    else if (!hasContent(content)) problems.push(`Abschnitt „## ${title}“ ist leer. Steht nichts an, schreib das („keine“, „unverändert“).`);
  }

  const touched = changedFiles.filter((f) => PROTECTED.includes(f));
  if (touched.length && !labels.includes(APPROVAL_LABEL)) {
    problems.push(
      `Geschützte Intent-Dateien geändert (${touched.join(", ")}). Nur mit Freigabe von Lukas: Er setzt das Label „${APPROVAL_LABEL}“. Agents setzen es nie.`,
    );
  }
  return problems;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const event = JSON.parse(readFileSync(process.argv[2], "utf8"));
  const changedFiles = readFileSync(process.argv[3], "utf8").split("\n").filter(Boolean);
  const pr = event.pull_request;
  const problems = checkPullRequest({ body: pr.body, labels: pr.labels.map((l) => l.name), changedFiles });
  if (problems.length) {
    console.log("PR-Beschreibung unvollständig (Vorlage: .github/pull_request_template.md):");
    for (const p of problems) console.log(`- ${p}`);
    process.exit(1);
  }
  console.log("PR-Beschreibung ok.");
}
