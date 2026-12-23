import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const pwaRoot = resolve(repoRoot, "Customer-pwa");

function assertLocalFile(base, relativePath, label) {
  const cleanPath = relativePath.split(/[?#]/, 1)[0];
  const target = resolve(base, cleanPath);
  assert.ok(target === base || target.startsWith(base + sep), `${label} escapes its expected directory: ${relativePath}`);
  assert.ok(existsSync(target), `${label} does not exist: ${relativePath}`);
}

test("customer PWA HTML references existing local assets", () => {
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  for (const match of html.matchAll(/<(?:script|link)\\b[^>]*?\\b(?:src|href)=["']([^"']+)["']/gi)) {
    const value = match[1];
    if (/^(?:https?:|\\/\\/|#|data:)/i.test(value)) continue;
    assertLocalFile(pwaRoot, value, "PWA asset");
  }
});

test("admin PWA entry references existing local assets", () => {
  const adminRoot = resolve(pwaRoot, "admin");
  const html = readFileSync(resolve(adminRoot, "index.html"), "utf8");
  for (const match of html.matchAll(/<(?:script|link)\\b[^>]*?\\b(?:src|href)=["']([^"']+)["']/gi)) {
    const value = match[1];
    if (/^(?:https?:|\\/\\/|#|data:)/i.test(value)) continue;
    assertLocalFile(adminRoot, value, "Admin asset");
  }
});

test("service-worker core files all exist", () => {
  const source = readFileSync(resolve(pwaRoot, "sw.js"), "utf8");
  const match = source.match(/const CORE = \\[([\\s\\S]*?)\\n\\];/);
  assert.ok(match, "Service worker CORE list was not found");
  const paths = [...match[1].matchAll(/["']([^"']+)["']/g)].map(item => item[1]);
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
