// Runs before `next build`. On a Vercel production build it brings the
// production database up to the Prisma schema, so a merge can't ship code
// that expects tables or columns the database doesn't have yet.
// Previews and local/CI builds are skipped: previews may share the
// production database, and schema changes there must wait for the merge.
// If Prisma warns that a change would lose data it stops, the build fails,
// and the previous deployment stays live until someone checks it by hand.
import { spawnSync } from "node:child_process";

const env = process.env.VERCEL_ENV;
const url = process.env.DATABASE_URL ?? "";

if (env !== "production") {
  console.log(`[db-push] Skipped (VERCEL_ENV=${env ?? "unset"}).`);
  process.exit(0);
}
if (!/^postgres(ql)?:\/\//.test(url) || /localhost|127\.0\.0\.1/.test(url)) {
  console.log("[db-push] Skipped: no production DATABASE_URL in this build.");
  process.exit(0);
}

console.log("[db-push] Updating the production database to the Prisma schema…");
const result = spawnSync("npx", ["prisma", "db", "push"], { stdio: "inherit", env: process.env });
if (result.status !== 0) {
  console.error(
    "[db-push] Failed. If Prisma warned about data loss, nothing was changed: review the schema change and run `npx prisma db push` by hand. The previous deployment stays live."
  );
  process.exit(result.status ?? 1);
}
console.log("[db-push] Database is in sync.");
