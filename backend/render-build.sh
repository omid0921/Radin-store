#!/usr/bin/env bash
set -euo pipefail

npm ci --include=dev

node -e "const u=process.env.DATABASE_URL||''; console.log('DB diagnostic:', {length:u.length,firstCharCode:u.charCodeAt(0),trimmed:u.trimStart().startsWith('postgresql://'),containsProtocol:u.includes('postgresql://')})"

npx prisma generate

# Apply reviewed schema migrations before deploying the new server version.
# Render uses Neon PgBouncer transaction pooling; Prisma's session advisory lock can
# remain attached to a pooled backend after the build process exits. Render deploys
# are manual and this API currently has one instance, so migrations are serialized
# operationally and Prisma's session-level advisory lock is disabled here.
PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK=1 npx prisma migrate deploy

# Prisma CLI is build-only. npm keeps one devOptional child in some npm 11 lockfiles;
# mysql2 is only a child of Prisma CLI in this dependency graph, so remove that orphan too.
npm prune --omit=dev
rm -rf node_modules/mysql2

node --input-type=module <<'JS'
import { createRequire } from "node:module";
import { prisma } from "./src/db.js";

const require = createRequire(import.meta.url);
for (const name of ["prisma", "mysql2"]) {
  try {
    require.resolve(name);
    throw new Error(`Development-only package remained in production install: ${name}`);
  } catch (error) {
    if (error.code !== "MODULE_NOT_FOUND") throw error;
    console.log(`Development-only package removed: ${name}`);
  }
}

await prisma.$disconnect();
console.log("Radin runtime initialized successfully without development dependencies.");
JS
