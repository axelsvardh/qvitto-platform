// Spec 018: waitlist landing page. One test per acceptance criterion.
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { build } from "../build.mjs";

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const index = read("index.html");
const policy = read("integritet.html");
const pages = { "index.html": index, "integritet.html": policy, "styles.css": read("styles.css") };

// Every URL a page loads or links to that leaves this site.
const external = (html) =>
  [...html.matchAll(/(?:src|href|data-tally-src)="(https?:\/\/[^"]+)"/g)].map((m) => new URL(m[1]).hostname);

test("AC1: the waitlist form is the Tally embed, with a link for visitors without JavaScript", () => {
  const embed = index.match(/data-tally-src="https:\/\/tally\.so\/embed\/([A-Za-z0-9]+)\?[^"]*"/);
  assert.ok(embed, "Tally embed iframe with a real form id");
  assert.match(index, /<script[^>]+src="https:\/\/tally\.so\/widgets\/embed\.js"[^>]*Tally\.loadEmbeds\(\)/);
  assert.match(index, new RegExp(`<noscript>[\\s\\S]*https://tally\\.so/r/${embed[1]}`));
  assert.match(index, /id="vantelista"/);
});

test("AC2: no third party is loaded except Tally: no Google Fonts, no trackers", () => {
  for (const [name, html] of Object.entries(pages)) {
    const loaded = [...html.matchAll(/<(?:script|link|img|iframe)[^>]+(?:src|href|data-tally-src)="(https?:\/\/[^"]+)"/g)]
      .map((m) => new URL(m[1]).hostname);
    for (const host of loaded) assert.equal(host, "tally.so", `${name} loads ${host}`);
    assert.doesNotMatch(html, /fonts\.(googleapis|gstatic)\.com|googletagmanager|facebook\.net|connect\.facebook/, name);
    assert.doesNotMatch(html, /url\(https?:/, `${name} loads a remote asset from CSS`);
  }
  for (const font of ["plus-jakarta-sans-latin.woff2", "ibm-plex-sans-latin.woff2", "jetbrains-mono-latin.woff2"]) {
    assert.ok(existsSync(new URL(`../fonts/${font}`, import.meta.url)), font);
  }
});

test("AC3: no placeholder is left and the price line says free during the test", () => {
  for (const [name, html] of Object.entries(pages)) {
    assert.doesNotMatch(html, /\{\{|\[[A-ZÅÄÖ][A-ZÅÄÖ ]+\]/, `${name} still has a placeholder`);
  }
  assert.match(index, /Gratis för alla på väntelistan under testperioden\. Vi berättar vad Qvitto kommer att kosta innan något kostar pengar/);
});

test("AC4: the privacy policy covers what GDPR asks of a waitlist, and is linked next to the form and in the footer", () => {
  const consent = index.match(/<p class="consent">([\s\S]*?)<\/p>/);
  assert.ok(consent && /href="integritet\.html"/.test(consent[1]), "link next to the form");
  assert.match(index, /<footer[\s\S]*href="integritet\.html"[\s\S]*<\/footer>/);

  const required = [
    /Personuppgiftsansvarig är [^<]{3,}\./, // who the controller is
    /href="mailto:[^"@]+@[^"]+"/, // how to reach them
    /Rättslig grund[\s\S]*samtycke/, // legal basis
    /längst 12 månader/, // retention
    /Tally[\s\S]*Render[\s\S]*Neon[\s\S]*GitHub Pages/, // processors
    /USA[\s\S]*(Data Privacy Framework|standardavtalsklausuler)/, // third-country transfers
    /raderade/, // erasure
    /Återkalla ditt samtycke/, // withdraw consent
    /Integritetsskyddsmyndigheten/, // complaint to the authority
    /kakor/, // cookies
  ];
  for (const rule of required) assert.match(policy, rule);
  assert.match(policy, /<html lang="sv">/);
});

test("AC5: the visitor's ad tags reach the form without any code of ours", () => {
  // Tally's embed script forwards the page's query parameters to the form's
  // hidden fields (utm_source, utm_medium, utm_content), so the page must not
  // put its own query string on the embed URL, which would replace them.
  const src = index.match(/data-tally-src="([^"]+)"/)[1].replaceAll("&amp;", "&");
  assert.doesNotMatch(src, /utm_/);
});

test("AC6: the build copies exactly the public files", () => {
  const out = build(mkdtempSync(join(tmpdir(), "qvitto-web-")));
  assert.deepEqual(readdirSync(out).sort(), ["fonts", "index.html", "integritet.html", "styles.css"]);
  assert.ok(existsSync(join(out, "fonts", "ibm-plex-sans-latin.woff2")));
});

test("every page has a title, a description and a viewport for phones", () => {
  for (const html of [index, policy]) {
    assert.match(html, /<title>[^<]+<\/title>/);
    assert.match(html, /<meta name="description" content="[^"]+">/);
    assert.match(html, /<meta name="viewport"/);
    assert.ok(external(html).every((h) => h !== "fonts.googleapis.com"));
  }
});
