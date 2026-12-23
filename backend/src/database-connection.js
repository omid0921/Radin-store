export function normalizeDatabaseConnectionString(value) {
  const connectionString = String(value || "");
  return connectionString.replace(
    /([?&]sslmode=)(?:prefer|require|verify-ca)(?=&|$)/i,
    "$1verify-full"
  );
}
