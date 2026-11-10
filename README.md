# Youth Council Pakistan — website & staff workspace

A redesigned Next.js site with a Supabase backend: public website, blog, events, registration forms, member accounts, and a role-based staff workspace.

- **Frontend:** Next.js (App Router), static export to `out/`, Tailwind CSS v4.
- **Backend:** Supabase. It provides Postgres with Row-Level Security, Auth (email + password), Storage (`media` bucket), and RPC functions.
- **Security model:** the browser only uses the *publishable* key. Every permission is enforced in the database by RLS policies in `supabase/migrations/`, so hiding a button in the UI is never the only protection.

## Quick start

```sh
npm install
cp .env.example .env.local     # fill in the Supabase URL, publishable key and DATABASE_URL
npm run db:migrate             # create tables, policies, functions, storage bucket (safe to re-run)
npm run db:seed                # import the 17 WordPress posts, 24 events, membership form, FAQs, defaults
npm run dev                    # http://127.0.0.1:3000
```

### Create the first administrator

Public sign-up is disabled — accounts are created by administrators, already confirmed, with no email.

1. Run `npm run db:create-user -- you@example.com "a-strong-password" admin "Your Name"`.
   (If the email already has an account, it is confirmed and given the role; pass `-` as the password to keep the existing one.)
2. Sign in at `/login` and open `/admin`.

After that, administrators use **Admin → Users & roles → Create account** to add people with a role and password, and the **Password** button to reset anyone's password — no CLI needed.

Also turn off sign-ups in Supabase (**Authentication → Sign In / Providers → Allow new users to sign up**), so nobody can register directly through the API. Admin-created accounts are unaffected.

## Roles

| Role | Can do |
|---|---|
| **Administrator** | Everything, including user management, role assignment, activate/deactivate accounts, and the audit log |
| **Blog Manager** | Write, edit, review and publish blog posts; manage categories; upload media |
| **Marketing Manager** | Homepage hero & stats, announcement bar, events, FAQs, team, newsletter subscribers (CSV export), contact inbox, contact/social/SEO settings |
| **Registration Manager** | Build registration forms with the drag-and-drop builder (fields, deadlines, capacity, login requirement), review submissions, change statuses, add notes, export CSV |
| **Member** | Default for every sign-up. Can edit their profile, apply to forms, and track application status in `/account` |

The database enforces these rules as well:
- Only admins can change roles or account status.
- The last active admin can't be removed.
- Deactivated accounts lose all staff access.

## Database overview (`supabase/migrations/001_schema.sql`)

`profiles`, `role_invites`, `blog_categories`, `blog_posts`, `events`, `forms`, `form_submissions`, `announcements`, `newsletter_subscribers`, `contact_messages`, `site_settings`, `faqs`, `team_members`, `audit_log`.

Public writes go through validated `SECURITY DEFINER` functions:
- `submit_form`: checks the open/close window, capacity, required fields, duplicate emails, and size limits, and generates a reference.
- `subscribe_newsletter`
- `increment_post_view`

Visitors can insert into `contact_messages` directly, but RLS limits them to inserting only. Staff changes are recorded automatically in `audit_log`.

Verify the policies at any time:

```sh
npm run db:verify     # anonymous-visitor checks against the live API
```

## URLs

Detail pages for database content use query strings so new posts, events and forms work without a rebuild on a static host:

- `/blog/post/?slug=…`
- `/events/view/?slug=…`
- `/register/form/?slug=…`

Old WordPress URLs redirect to these, including `/<post-slug>/`, `/blog/<slug>/` and `/events/<scope>/<slug>/`.

## Supabase dashboard settings (one-time)

Configure these under **Authentication → URL Configuration**:
- **Site URL:** your production domain, e.g. `https://youthcouncil.pk`.
- **Redirect URLs:** add `https://youthcouncil.pk/**` and `http://127.0.0.1:3000/**`.

These are needed so email confirmation and password-reset links land on the site. For production email volume, configure custom SMTP under **Authentication → Emails**. The built-in sender is heavily rate-limited.

## Build & deploy

```sh
npm run build        # static site in out/
npm start            # preview out/ locally
```

Deploy `out/` to any static host. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `NEXT_PUBLIC_SITE_URL` in the build environment. **Never** expose `DATABASE_URL`: only the CLI scripts use it.

## Project layout

```
src/app/(site)/        public pages (home, about, blog, events, join, register, contact, account…)
src/app/(auth)/        login, signup, forgot/reset password
src/app/admin/         staff workspace (role-gated)
src/components/        site chrome, admin shell, rich-text editor, form renderer, UI kit
src/lib/               supabase client, auth context, roles/permissions, types, helpers
supabase/migrations/   schema + RLS (source of truth for permissions)
scripts/               db-run, generate-seed, make-admin, verify-rls
```
