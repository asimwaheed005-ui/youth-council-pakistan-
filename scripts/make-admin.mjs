// Grants a role to an email address (default: admin).
// Works before or after the person signs up: it updates an existing profile
// and records an invite so the role is applied when they register.
// Usage: npm run db:make-admin -- someone@example.com [role]
import pg from "pg";
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
const [emailArg, role = "admin"] = process.argv.slice(2);
const roles = ["admin", "blog_manager", "marketing_manager", "registration_manager", "member"];
if (!emailArg || !roles.includes(role)) {
  console.error(`Usage: npm run db:make-admin -- <email> [${roles.join("|")}]`);
  process.exit(1);
}
const email = emailArg.trim().toLowerCase();
const client = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
await client.connect();
try {
  await client.query(
    `insert into public.role_invites (email, role) values ($1, $2)
     on conflict (email) do update set role = excluded.role`,
    [email, role],
  );
  const res = await client.query(`update public.profiles set role = $2, is_active = true where email = $1 returning id`, [email, role]);
  console.log(res.rowCount
    ? `✔ ${email} is now ${role}.`
    : `✔ Invite saved. ${email} will become ${role} when they sign up.`);
} finally {
  await client.end();
}
