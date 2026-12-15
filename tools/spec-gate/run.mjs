// CI wrapper for gate.mjs. PR text comes in through env vars only (spec 014 AC7).
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { checkPr } from "./gate.mjs";

const { PR_TITLE = "", PR_BODY = "", PR_AUTHOR = "", BASE_SHA, HEAD_SHA, GITHUB_STEP_SUMMARY } = process.env;
if (!BASE_SHA || !HEAD_SHA) {
  console.error("::error::BASE_SHA and HEAD_SHA must be set.");
  process.exit(1);
}

const changedFiles = execFileSync("git", ["diff", "--name-only", "--diff-filter=d", `${BASE_SHA}...${HEAD_SHA}`], {
  encoding: "utf8",
})
  .split("\n")
  .filter(Boolean);

const readFile = (path) => (existsSync(path) && statSync(path).isFile() ? readFileSync(path, "utf8") : null);
const listSpecDirs = () =>
  readdirSync("specs", { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);

const { errors, warnings, spec } = checkPr({
  title: PR_TITLE,
  body: PR_BODY,
  author: PR_AUTHOR,
  changedFiles,
  readFile,
  listSpecDirs,
});

for (const w of warnings) console.log(`::warning::${w}`);
for (const e of errors) console.log(`::error::${e}`);

if (GITHUB_STEP_SUMMARY) {
  const lines = ["## Spec gate", spec ? `Spec: \`${spec}\`` : "", ...errors.map((e) => `- ❌ ${e}`), ...warnings.map((w) => `- ⚠️ ${w}`)];
  if (!errors.length && !warnings.length) lines.push("- ✅ All rules pass.");
  appendFileSync(GITHUB_STEP_SUMMARY, lines.filter(Boolean).join("\n") + "\n");
}

process.exit(errors.length ? 1 : 0);
