// Spec 018: copies the public files of the landing page into an output folder.
// The staging deploy then adds the customer app's web build under app/.
// Usage: node build.mjs <out-dir>
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const PUBLIC_FILES = ["index.html", "integritet.html", "styles.css", "fonts"];

export function build(outDir) {
  const here = dirname(fileURLToPath(import.meta.url));
  const out = resolve(outDir);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const file of PUBLIC_FILES) cpSync(join(here, file), join(out, file), { recursive: true });
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const outDir = process.argv[2];
  if (!outDir) {
    console.error("Usage: node build.mjs <out-dir>");
    process.exit(1);
  }
  console.log(`Landing page built in ${build(outDir)}`);
}
