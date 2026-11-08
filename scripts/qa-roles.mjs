// QA: creates temporary confirmed users for every role, signs in through the
// public API and verifies what each role can and cannot do. Cleans up afterwards.
// Usage: node scripts/qa-roles.mjs            (create → test → delete)
//        node scripts/qa-roles.mjs --keep     (leave users for browser testing)
//        node scripts/qa-roles.mjs --cleanup  (delete QA users and QA rows only)
import pg from "pg";
import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
const PASSWORD = "Qa-Test-Password-2026!";
const ROLES = ["admin", "blog_manager", "marketing_manager", "registration_manager", "member"];
const emailFor = (r) => `qa-${r.replace("_", "-")}@ycp-qa.test`;
const db = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
await db.connect();

async function cleanup() {
  await db.query(`delete from public.blog_posts where slug like 'qa-%'`);
  await db.query(`delete from public.blog_categories where slug like 'qa-%'`);
  await db.query(`delete from public.forms where slug like 'qa-%'`);
  await db.query(`delete from public.events where slug like 'qa-%'`);
  await db.query(`delete from public.announcements where message like 'QA %'`);
  await db.query(`delete from public.contact_messages where email like '%@ycp-qa.test'`);
  await db.query(`delete from public.form_submissions where email like '%@ycp-qa.test'`);
  await db.query(`delete from public.newsletter_subscribers where email like '%@ycp-qa.test'`);
  await db.query(`delete from public.role_invites where email like '%@ycp-qa.test'`);
  await db.query(`delete from public.audit_log where actor_email like '%@ycp-qa.test'`);
  await db.query(`delete from auth.users where email like '%@ycp-qa.test'`);
}

async function createUsers() {
  for (const role of ROLES) {
    const email = emailFor(role);
    const { rows } = await db.query(
      `insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
         raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
         confirmation_token, recovery_token, email_change_token_new, email_change)
       values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', $1,
         extensions.crypt($2, extensions.gen_salt('bf')), now(),
         '{"provider":"email","providers":["email"]}', $3, now(), now(), '', '', '', '')
       returning id`,
      [email, PASSWORD, JSON.stringify({ full_name: `QA ${role.replace("_", " ")}` })],
    );
    const id = rows[0].id;
    await db.query(
      `insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
       values ($1::text, $2::uuid, $3, 'email', now(), now(), now())`,
      [id, id, JSON.stringify({ sub: id, email, email_verified: true })],
    );
    await db.query(`update public.profiles set role = $2 where id = $1`, [id, role]);
  }
}

if (process.argv.includes("--cleanup")) {
  await cleanup();
  console.log("QA users and rows removed.");
  await db.end();
  process.exit(0);
}

await cleanup();
await createUsers();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
async function as(role) {
  const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await sb.auth.signInWithPassword({ email: emailFor(role), password: PASSWORD });
  if (error) throw new Error(`sign-in ${role}: ${error.message}`);
  return sb;
}
let failed = 0;
const ok = (name, cond, detail = "") => { console.log(`${cond ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`); if (!cond) failed++; };
const allowed = (name, res) => ok(name, !res.error, res.error?.message);
const denied = (name, res) => ok(name, !!res.error || (Array.isArray(res.data) && res.data.length === 0), res.error?.message ?? "blocked (0 rows)");

const admin = await as("admin");
const blog = await as("blog_manager");
const mkt = await as("marketing_manager");
const reg = await as("registration_manager");
const member = await as("member");

// --- blog
allowed("blog_manager creates a draft post", await blog.from("blog_posts").insert({ title: "QA draft", slug: "qa-draft", content: "<p>Hello world</p>", status: "draft" }));
denied("marketing_manager cannot create posts", await mkt.from("blog_posts").insert({ title: "QA x", slug: "qa-mkt" }).select());
denied("registration_manager cannot create posts", await reg.from("blog_posts").insert({ title: "QA x", slug: "qa-reg" }).select());
denied("member cannot create posts", await member.from("blog_posts").insert({ title: "QA x", slug: "qa-mem" }).select());
const anon = createClient(url, key, { auth: { persistSession: false } });
denied("public cannot see the draft", await anon.from("blog_posts").select("id").eq("slug", "qa-draft"));
const pub = await blog.from("blog_posts").update({ status: "published" }).eq("slug", "qa-draft").select("published_at").single();
ok("publishing sets published_at", !pub.error && !!pub.data?.published_at, pub.error?.message);
ok("public sees it once published", ((await anon.from("blog_posts").select("id").eq("slug", "qa-draft")).data?.length ?? 0) === 1);
allowed("blog_manager creates a category", await blog.from("blog_categories").insert({ name: "QA cat", slug: "qa-cat" }));

// --- events / marketing
allowed("marketing_manager creates an event", await mkt.from("events").insert({ title: "QA event", slug: "qa-event", status: "draft" }));
denied("blog_manager cannot create events", await blog.from("events").insert({ title: "QA e", slug: "qa-event-2" }).select());
allowed("marketing_manager posts an announcement", await mkt.from("announcements").insert({ message: "QA announcement", is_active: false }));
denied("registration_manager cannot post announcements", await reg.from("announcements").insert({ message: "QA nope" }).select());
allowed("marketing_manager edits homepage settings", await mkt.from("site_settings").update({ updated_at: new Date().toISOString() }).eq("key", "homepage").select());
denied("blog_manager cannot edit settings", await blog.from("site_settings").update({ updated_at: new Date().toISOString() }).eq("key", "homepage").select());

// --- newsletter + contact
allowed("anyone can subscribe", await anon.rpc("subscribe_newsletter", { p_email: "visitor@ycp-qa.test", p_name: "V", p_source: "qa" }));
ok("marketing reads subscribers", ((await mkt.from("newsletter_subscribers").select("id").eq("email", "visitor@ycp-qa.test")).data?.length ?? 0) === 1);
denied("blog_manager cannot read subscribers", await blog.from("newsletter_subscribers").select("id"));
allowed("anyone can send a contact message", await anon.from("contact_messages").insert({ name: "QA", email: "visitor@ycp-qa.test", message: "QA hello" }));
ok("marketing reads messages", ((await mkt.from("contact_messages").select("id").eq("email", "visitor@ycp-qa.test")).data?.length ?? 0) === 1);
denied("member cannot read messages", await member.from("contact_messages").select("id"));

// --- forms + submissions
const fields = [
  { id: "full_name", type: "text", label: "Full name", required: true },
  { id: "email", type: "email", label: "Email", required: true },
  { id: "topics", type: "checkboxes", label: "Topics", options: ["A", "B"] },
];
const form = await reg.from("forms").insert({ title: "QA form", slug: "qa-form", fields, status: "open", capacity: 2 }).select("id").single();
allowed("registration_manager creates a form", form);
denied("marketing_manager cannot create forms", await mkt.from("forms").insert({ title: "QA f", slug: "qa-form-2" }).select());
const refA = await anon.rpc("submit_form", { p_form_id: form.data.id, p_data: { full_name: "Visitor A", email: "a@ycp-qa.test", topics: ["A"], junk: "dropped" } });
ok("public submits form and gets reference", !refA.error && /^YCP-[0-9A-F]{8}$/.test(refA.data), refA.error?.message ?? refA.data);
const dup = await anon.rpc("submit_form", { p_form_id: form.data.id, p_data: { full_name: "Visitor A", email: "A@ycp-qa.test" } });
ok("duplicate email rejected", !!dup.error, dup.error?.message);
const refM = await member.rpc("submit_form", { p_form_id: form.data.id, p_data: { full_name: "Member", email: "member@ycp-qa.test" } });
ok("member submits form", !refM.error, refM.error?.message);
const full = await anon.rpc("submit_form", { p_form_id: form.data.id, p_data: { full_name: "C", email: "c@ycp-qa.test" } });
ok("capacity enforced", !!full.error && /capacity/i.test(full.error.message), full.error?.message);
const mine = await member.from("form_submissions").select("reference,data");
ok("member sees only own submission", mine.data?.length === 1, `${mine.data?.length} rows`);
const regView = await reg.from("form_submissions").select("data,email").eq("form_id", form.data.id);
ok("registration_manager sees all submissions", regView.data?.length === 2, `${regView.data?.length} rows`);
ok("unknown keys stripped from submission", regView.data?.every((r) => !("junk" in r.data)));
denied("blog_manager cannot read submissions", await blog.from("form_submissions").select("id"));
allowed("registration_manager updates status", await reg.from("form_submissions").update({ status: "approved" }).eq("form_id", form.data.id).select());
const closed = await reg.from("forms").update({ status: "closed" }).eq("id", form.data.id);
const late = await anon.rpc("submit_form", { p_form_id: form.data.id, p_data: { full_name: "D", email: "d@ycp-qa.test" } });
ok("closed form rejects submissions", !closed.error && !!late.error, late.error?.message);

// --- users & roles
const memberId = (await member.auth.getUser()).data.user.id;
const selfPromote = await member.from("profiles").update({ role: "admin" }).eq("id", memberId);
ok("member cannot promote themselves", !!selfPromote.error, selfPromote.error?.message);
const selfEdit = await member.from("profiles").update({ full_name: "QA Member Renamed", city: "Lahore" }).eq("id", memberId).select();
ok("member can edit own profile", !selfEdit.error && selfEdit.data?.length === 1, selfEdit.error?.message);
const blogPromote = await blog.from("profiles").update({ role: "admin" }).eq("id", memberId).select();
ok("blog_manager cannot change roles", !!blogPromote.error || blogPromote.data?.length === 0, blogPromote.error?.message ?? "0 rows");
const promote = await admin.from("profiles").update({ role: "blog_manager" }).eq("id", memberId).select();
ok("admin can change roles", !promote.error && promote.data?.[0]?.role === "blog_manager", promote.error?.message);
await admin.from("profiles").update({ role: "member" }).eq("id", memberId);
allowed("admin creates an invite", await admin.from("role_invites").insert({ email: "invitee@ycp-qa.test", role: "marketing_manager" }));
denied("non-admin cannot read invites", await mkt.from("role_invites").select("*"));
const adminId = (await admin.auth.getUser()).data.user.id;
const others = await db.query(`select count(*)::int n from public.profiles where role='admin' and is_active and id <> $1`, [adminId]);
if (others.rows[0].n === 0) {
  const lastAdmin = await admin.from("profiles").update({ role: "member" }).eq("id", adminId);
  ok("last admin cannot demote themselves", !!lastAdmin.error, lastAdmin.error?.message);
} else console.log("SKIP  last-admin check (another real admin exists)");

// --- deactivation
await admin.from("profiles").update({ is_active: false }).eq("id", (await mkt.auth.getUser()).data.user.id);
denied("deactivated marketing_manager loses access", await mkt.from("newsletter_subscribers").select("id"));

// --- audit + storage
const audit = await admin.from("audit_log").select("action,table_name,summary").like("actor_email", "%@ycp-qa.test");
ok("audit log records staff actions", (audit.data?.length ?? 0) >= 5, `${audit.data?.length} entries`);
denied("non-admin cannot read audit log", await blog.from("audit_log").select("id"));
const png = new Blob([Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0))], { type: "image/png" });
const up = await blog.storage.from("media").upload(`qa/qa-${Date.now()}.png`, png, { contentType: "image/png" });
ok("staff can upload media", !up.error, up.error?.message);
if (!up.error) await blog.storage.from("media").remove([up.data.path]);
const memUp = await member.storage.from("media").upload(`blog/qa-${Date.now()}.png`, png, { contentType: "image/png" });
ok("member cannot upload outside own avatar folder", !!memUp.error, memUp.error?.message);
const avatar = await member.storage.from("media").upload(`avatars/${memberId}/qa.png`, png, { contentType: "image/png", upsert: true });
ok("member can upload own avatar", !avatar.error, avatar.error?.message);
if (!avatar.error) await member.storage.from("media").remove([avatar.data.path]);

if (!process.argv.includes("--keep")) await cleanup();
else {
  // restore the roles for browser testing
  for (const r of ROLES) await db.query(`update public.profiles set role=$2, is_active=true where email=$1`, [emailFor(r), r]);
  console.log(`\nQA users kept (password ${PASSWORD}). Remove with: node scripts/qa-roles.mjs --cleanup`);
}
await db.end();
console.log(failed ? `\n${failed} check(s) failed` : "\nAll role checks passed");
process.exitCode = failed ? 1 : 0;
