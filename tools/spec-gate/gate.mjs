// Spec 014: the rules from CLAUDE.md that CI can check on every PR.
// Pure function, so it can be tested without GitHub. See run.mjs for the CI wrapper.

const TITLE = /^(\d{3}): \S/;
const ISSUE_LINK = /\b(close[sd]?|fix(e[sd])?|resolve[sd]?) #\d+/i;
const SPEC_FILES = ["spec.md", "plan.md", "tasks.md"];
const BOTS = new Set(["dependabot[bot]"]);

export const isTestFile = (path) =>
  /(^|\/)(__tests__|test|tests)\//.test(path) || /\.test\.[cm]?[jt]sx?$/.test(path);

/**
 * @param {object} pr
 * @param {string} pr.title
 * @param {string} pr.body
 * @param {string} pr.author        GitHub login of the PR author
 * @param {string[]} pr.changedFiles paths changed by the PR (deleted files left out)
 * @param {(path: string) => string | null} pr.readFile  null when the file doesn't exist
 * @param {() => string[]} pr.listSpecDirs  folder names under specs/
 * @returns {{ errors: string[], warnings: string[], spec?: string }}
 */
export function checkPr({ title = "", body = "", author = "", changedFiles = [], readFile, listSpecDirs }) {
  const errors = [];
  const warnings = [];

  // AC5: a rollback or a dependency bump must never be blocked by process.
  if (title.startsWith('Revert "') || BOTS.has(author)) {
    return { errors, warnings: [`Skipped the spec rules: ${BOTS.has(author) ? author : "revert"} PR.`] };
  }

  // AC1
  const match = TITLE.exec(title);
  if (!match) {
    errors.push(`The PR title must start with the spec number, like "014: Software factory". Got: "${title}".`);
    return { errors, warnings };
  }
  const number = match[1];

  // AC2
  const dirs = listSpecDirs().filter((d) => d.startsWith(`${number}-`));
  if (dirs.length === 0) {
    errors.push(`No spec folder for ${number}. Add specs/${number}-<name>/ with ${SPEC_FILES.join(", ")} (copy specs/_template/).`);
    return { errors, warnings };
  }
  if (dirs.length > 1) {
    errors.push(`More than one spec folder starts with ${number}: ${dirs.join(", ")}. Spec numbers must be unique.`);
    return { errors, warnings };
  }
  const dir = `specs/${dirs[0]}`;
  const missing = SPEC_FILES.filter((f) => readFile(`${dir}/${f}`) === null);
  if (missing.length) errors.push(`${dir}/ is missing ${missing.join(", ")}.`);

  // AC3
  if (!ISSUE_LINK.test(body)) {
    errors.push('The PR body must link its issue, like "Closes #12", so the board card moves when it merges.');
  }

  // AC4: warn only. Infra ACs are proven by runs, not tests.
  const tests = changedFiles.filter(isTestFile);
  const spec = readFile(`${dir}/spec.md`);
  if (tests.length && spec) {
    const acs = [...new Set([...spec.matchAll(/\*\*AC(\d+)\*\*/g)].map((m) => `AC${m[1]}`))];
    const named = new Set();
    for (const file of tests) {
      for (const m of (readFile(file) ?? "").matchAll(/\bAC(\d+):/g)) named.add(`AC${m[1]}`);
    }
    const untested = acs.filter((ac) => !named.has(ac));
    if (untested.length) {
      warnings.push(`No test in this PR is named after ${untested.join(", ")}. Fine for ACs proven by a run or by hand; say how in plan.md.`);
    }
  }

  return { errors, warnings, spec: dir };
}
