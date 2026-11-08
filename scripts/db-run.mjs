// Runs SQL files against the Supabase Postgres database in DATABASE_URL (.env.local).
// Usage: node scripts/db-run.mjs supabase/migrations/001_schema.sql [more.sql ...]
//        node scripts/db-run.mjs --query "select 1"
import { readFileSync } from "node:fs";
import pg from "pg";
import { config } from "dotenv";

config({ path: ".env.local" });
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Add it to .env.local");
  process.exit(1);
}

const args = process.argv.slice(2);
if (!args.length) {
  console.error("Pass one or more .sql files, or --query \"sql\"");
  process.exit(1);
}

const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 });
await client.connect();
try {
  if (args[0] === "--query") {
    const res = await client.query(args.slice(1).join(" "));
    const results = Array.isArray(res) ? res : [res];
    for (const r of results) if (r.rows?.length) console.table(r.rows);
    else console.log(r.command, r.rowCount ?? "");
  } else {
    for (const file of args) {
      const sql = readFileSync(file, "utf8");
      process.stdout.write(`Running ${file} ... `);
      await client.query(sql);
      console.log("done");
    }
  }
} catch (err) {
  console.error("\nFAILED:", err.message);
  if (err.position) console.error("at position", err.position);
  process.exitCode = 1;
} finally {
  await client.end();
}
