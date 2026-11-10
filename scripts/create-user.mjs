// Creates a confirmed account (no email needed) with a role, or — if the email
// already has an account — confirms it and applies the role.
// Usage: npm run db:create-user -- <email> <password> [role] ["Full Name"]
import pg from "pg";
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
const [emailArg, password, role = "admin", fullName = null] = process.argv.slice(2);
const roles = ["admin", "blog_manager", "marketing_manager", "registration_manager", "member"];
if (!emailArg || !roles.includes(role)) {
  console.error(`Usage: npm run db:create-user -- <email> <password> [${roles.join("|")}] ["Full Name"]`);
  process.exit(1);
}
const email = emailArg.trim().toLowerCase();
const client = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
await client.connect();
try {
  const existing = await client.query(`select id from auth.users where lower(email) = $1`, [email]);
  if (existing.rowCount) {
    const id = existing.rows[0].id;
    await client.query(`update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where id = $1`, [id]);
    if (password && password !== "-") {
      if (password.length < 8) throw new Error("Password must be at least 8 characters.");
      await client.query(`update auth.users set encrypted_password = extensions.crypt($2, extensions.gen_salt('bf')), updated_at = now() where id = $1`, [id, password]);
    }
    await client.query(`update public.profiles set role = $2, is_active = true where id = $1`, [id, role]);
    console.log(`✔ ${email} already existed — confirmed, now ${role}${password && password !== "-" ? ", password updated" : ""}.`);
  } else {
    if (!password || password === "-") throw new Error("A password is required for a new account.");
    await client.query(`select public._create_confirmed_user($1, $2, $3, $4::public.app_role)`, [email, password, fullName, role]);
    console.log(`✔ Created ${email} as ${role}. They can sign in at /login right away.`);
  }
} catch (err) {
  console.error("✖", err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
