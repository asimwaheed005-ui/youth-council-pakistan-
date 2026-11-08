import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  // Visible in the browser console and at build time — the site cannot work without these.
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Copy .env.example to .env.local.");
}

/**
 * Browser Supabase client. Uses only the publishable key — every permission is
 * enforced by Row-Level Security policies in supabase/migrations/001_schema.sql.
 */
export const supabase: SupabaseClient = createClient(url ?? "http://localhost", key ?? "missing-key", {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" },
});

export const MEDIA_BUCKET = "media";
