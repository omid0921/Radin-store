import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const pwaRoot = resolve(repoRoot, "Customer-pwa");

function assertLocalFile(base, relativePath, label, allowedRoot = base) {
  const cleanPath = relativePath.split(/[?#]/, 1)[0];
  const target = resolve(base, cleanPath);
  assert.ok(target === allowedRoot || target.startsWith(allowedRoot + sep), `${label} escapes its expected directory: ${relativePath}`);
  assert.ok(existsSync(target), `${label} does not exist: ${relativePath}`);
}

function assertHtmlReferences(base, html, label, allowedRoot = base) {
  for (const match of html.matchAll(/<(?:script|link)[^>]+(?:src|href)=["']([^"']+)["']/gi)) {
    const value = match[1];
    if (value.startsWith("http://") || value.startsWith("https://") ||
        value.startsWith("//") || value.startsWith("#") || value.startsWith("data:")) continue;
    assertLocalFile(base, value, label, allowedRoot);
  }
}

test("customer PWA HTML references existing local assets", () => {
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  assertHtmlReferences(pwaRoot, html, "PWA asset");
});

test("admin PWA entry references existing local assets", () => {
  const adminRoot = resolve(pwaRoot, "admin");
  const html = readFileSync(resolve(adminRoot, "index.html"), "utf8");
  assertHtmlReferences(adminRoot, html, "Admin asset", pwaRoot);
});

test("service-worker core files all exist", () => {
  const source = readFileSync(resolve(pwaRoot, "sw.js"), "utf8");
  const start = source.indexOf("const CORE = [");
  const end = source.indexOf("\n];", start);
  assert.ok(start >= 0 && end > start, "Service worker CORE list was not found");
  const coreSource = source.slice(start, end);
  const paths = [...coreSource.matchAll(/["']([^"']+)["']/g)].map(item => item[1]);
  assert.ok(paths.length > 0, "Service worker CORE list is empty");
  for (const path of paths) assertLocalFile(pwaRoot, path, "Service worker core asset");
});

test("PWA manifest and Pages function routing config are valid JSON", () => {
  const manifest = JSON.parse(readFileSync(resolve(pwaRoot, "manifest.webmanifest"), "utf8"));
  const routes = JSON.parse(readFileSync(resolve(pwaRoot, "_routes.json"), "utf8"));
  assert.equal(manifest.lang, "fa");
  assert.equal(manifest.dir, "rtl");
  assert.ok(routes.include.includes("/api/*"));
  assert.ok(existsSync(resolve(pwaRoot, "functions/api/[[path]].js")));
});
