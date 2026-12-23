import test from "node:test";
import assert from "node:assert/strict";
import { normalizeDatabaseConnectionString } from "../src/database-connection.js";

test("makes the existing secure verify-full behavior explicit", () => {
  assert.equal(
    normalizeDatabaseConnectionString("postgresql://user:pass@host/db?sslmode=require&connect_timeout=10"),
    "postgresql://user:pass@host/db?sslmode=verify-full&connect_timeout=10"
  );
  assert.equal(
    normalizeDatabaseConnectionString("postgresql://user:pass@host/db?sslmode=prefer"),
    "postgresql://user:pass@host/db?sslmode=verify-full"
  );
  assert.equal(
    normalizeDatabaseConnectionString("postgresql://user:pass@host/db?sslmode=verify-ca"),
    "postgresql://user:pass@host/db?sslmode=verify-full"
  );
});

test("leaves explicit verify-full and URLs without an SSL mode unchanged", () => {
  assert.equal(
    normalizeDatabaseConnectionString("postgresql://user:pass@host/db?sslmode=verify-full"),
    "postgresql://user:pass@host/db?sslmode=verify-full"
  );
  assert.equal(
    normalizeDatabaseConnectionString("postgresql://user:pass@host/db"),
    "postgresql://user:pass@host/db"
  );
});
