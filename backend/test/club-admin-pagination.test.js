import test from "node:test";
import assert from "node:assert/strict";
import { parseClubAdminPagination } from "../src/club-admin-pagination.js";

test("club admin pagination defaults to the first 50 records", () => {
  assert.deepEqual(parseClubAdminPagination({}, "requests"), {
    page: 1, pageSize: 50, skip: 0
  });
});

test("club admin pagination calculates independent offsets and caps page size", () => {
  assert.deepEqual(parseClubAdminPagination({
    entriesPage: "3", entriesPageSize: "250"
  }, "entries"), { page: 3, pageSize: 100, skip: 200 });
});

test("club admin pagination rejects malformed, zero, and unsafe page values", () => {
  for (const value of ["0", "-1", "1.5", "abc", "9007199254740992"]) {
    assert.throws(() => parseClubAdminPagination({ requestsPage: value }, "requests"), { status: 400 });
  }
  assert.throws(() => parseClubAdminPagination({ requestsPageSize: "0" }, "requests"), { status: 400 });
});
