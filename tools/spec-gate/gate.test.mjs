// Spec 014: one test per AC that the gate logic covers.
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkPr, isTestFile } from "./gate.mjs";

const SPEC = "## Acceptance criteria\n- **AC1**: one\n- **AC2**: two\n";

function repo(files) {
  return {
    readFile: (p) => (p in files ? files[p] : null),
    listSpecDirs: () => [...new Set(Object.keys(files).filter((p) => p.startsWith("specs/")).map((p) => p.split("/")[1]))],
  };
}
const fullSpec = {
  "specs/014-software-factory/spec.md": SPEC,
  "specs/014-software-factory/plan.md": "plan",
  "specs/014-software-factory/tasks.md": "tasks",
};
const good = { title: "014: Software factory", body: "Closes #20", author: "axelsvardh", changedFiles: [], ...repo(fullSpec) };

test("a PR that follows every rule passes with no warnings", () => {
  assert.deepEqual(checkPr(good), { errors: [], warnings: [], spec: "specs/014-software-factory" });
});

test("AC1: a title without the spec number fails and says why", () => {
  for (const title of ["Software factory", "14: Software factory", "014 Software factory", "014:"]) {
    const { errors } = checkPr({ ...good, title });
    assert.equal(errors.length, 1, title);
    assert.match(errors[0], /must start with the spec number/);
  }
});

test("AC2: a missing spec folder fails", () => {
  const { errors } = checkPr({ ...good, title: "099: Nope" });
  assert.match(errors[0], /No spec folder for 099/);
});

test("AC2: a spec folder missing plan.md or tasks.md fails and names them", () => {
  const { errors } = checkPr({ ...good, ...repo({ "specs/014-software-factory/spec.md": SPEC }) });
  assert.equal(errors.length, 1);
  assert.match(errors[0], /missing plan\.md, tasks\.md/);
});

test("AC2: two folders with the same number fail", () => {
  const { errors } = checkPr({ ...good, ...repo({ ...fullSpec, "specs/014-other/spec.md": SPEC }) });
  assert.match(errors[0], /More than one spec folder/);
});

test("AC3: a body without an issue link fails", () => {
  for (const body of ["", "Part of #20", "closes 20"]) {
    assert.match(checkPr({ ...good, body }).errors[0] ?? "", /must link its issue/, body);
  }
});

test("AC3: Closes, Fixes and Resolves all count, in any case", () => {
  for (const body of ["Closes #1", "fixes #2", "Resolved #3", "text\n\nclose #4"]) {
    assert.deepEqual(checkPr({ ...good, body }).errors, [], body);
  }
});

test("AC4: ACs with no test named after them give a warning, not an error", () => {
  const files = { ...fullSpec, "services/api/test/x.test.js": 'test("AC1: works", () => {})' };
  const r = checkPr({ ...good, ...repo(files), changedFiles: ["services/api/test/x.test.js"] });
  assert.deepEqual(r.errors, []);
  assert.equal(r.warnings.length, 1);
  assert.match(r.warnings[0], /named after AC2\./);
});

test("AC4: no warning when every AC has a test", () => {
  const files = { ...fullSpec, "apps/customer/__tests__/y.test.js": "AC1: a\nAC2: b" };
  const r = checkPr({ ...good, ...repo(files), changedFiles: ["apps/customer/__tests__/y.test.js", "README.md"] });
  assert.deepEqual(r.warnings, []);
});

test("AC4: no warning when the PR changes no test files", () => {
  assert.deepEqual(checkPr({ ...good, changedFiles: ["specs/014-software-factory/spec.md"] }).warnings, []);
});

test("AC5: revert and Dependabot PRs skip the spec rules", () => {
  assert.deepEqual(checkPr({ ...good, title: 'Revert "014: Software factory"', body: "" }).errors, []);
  assert.deepEqual(checkPr({ ...good, title: "Bump vitest from 3.0 to 3.1", body: "", author: "dependabot[bot]" }).errors, []);
});

test("AC5: a title that only mentions revert is still checked", () => {
  assert.equal(checkPr({ ...good, title: "Revert the login change" }).errors.length, 1);
});

test("test files are recognised by folder or by .test suffix", () => {
  assert.ok(isTestFile("services/api/test/health.test.js"));
  assert.ok(isTestFile("apps/customer/__tests__/smoke.test.js"));
  assert.ok(isTestFile("tools/spec-gate/gate.test.mjs"));
  assert.ok(!isTestFile("services/api/src/app.js"));
  assert.ok(!isTestFile("specs/014-software-factory/tasks.md"));
});
