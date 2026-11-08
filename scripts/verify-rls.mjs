// Smoke-tests Row-Level Security through the public API using the publishable key.
// Usage: node scripts/verify-rls.mjs
import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
let failed = 0;
const check = (name, ok, detail = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`); if (!ok) failed++; };

const posts = await sb.from("blog_posts").select("slug,status");
check("anon reads published posts", !posts.error && posts.data.length > 0 && posts.data.every((p) => p.status === "published"), posts.error?.message ?? `${posts.data.length} rows`);

const events = await sb.from("events").select("slug").limit(3);
check("anon reads events", !events.error && events.data.length > 0, events.error?.message);

const insertPost = await sb.from("blog_posts").insert({ title: "hack", slug: "hack" });
check("anon cannot create posts", !!insertPost.error, insertPost.error?.message);

const profiles = await sb.from("profiles").select("*");
check("anon cannot read profiles", !!profiles.error || profiles.data.length === 0, profiles.error?.message ?? `${profiles.data.length} rows`);

const subs = await sb.from("form_submissions").select("*");
check("anon cannot read submissions", !!subs.error || subs.data.length === 0, subs.error?.message ?? `${subs.data.length} rows`);

const subsInsert = await sb.from("form_submissions").insert({ form_id: "00000000-0000-0000-0000-000000000000", reference: "x" });
check("anon cannot insert submissions directly", !!subsInsert.error, subsInsert.error?.message);

const newsletter = await sb.from("newsletter_subscribers").select("*");
check("anon cannot read subscribers", !!newsletter.error || newsletter.data.length === 0, newsletter.error?.message);

const audit = await sb.from("audit_log").select("*");
check("anon cannot read audit log", !!audit.error || audit.data.length === 0, audit.error?.message);

const form = await sb.from("forms").select("id,fields").eq("slug", "volunteer").single();
check("anon reads open form", !form.error, form.error?.message);

const missing = await sb.rpc("submit_form", { p_form_id: form.data.id, p_data: { full_name: "Test" } });
check("submit_form enforces required fields", !!missing.error, missing.error?.message);

const spots = await sb.rpc("form_spots_left", { p_form_id: form.data.id });
check("form_spots_left callable", !spots.error, spots.error?.message ?? `value ${spots.data}`);

const upload = await sb.storage.from("media").upload(`test/${Date.now()}.png`, new Blob(["x"], { type: "image/png" }), { contentType: "image/png" });
check("anon cannot upload media", !!upload.error, upload.error?.message);

console.log(failed ? `\n${failed} check(s) failed` : "\nAll RLS checks passed");
process.exitCode = failed ? 1 : 0;
