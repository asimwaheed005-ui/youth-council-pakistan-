-- =============================================================================
-- Youth Council Pakistan — core schema
-- Roles, profiles, blog, events, registration forms, marketing, audit log.
-- Every table has Row-Level Security; the browser only ever uses the
-- publishable (anon) key, so these policies ARE the authorization layer.
-- =============================================================================

-- ---------- Types -------------------------------------------------------------
do $$ begin
  create type public.app_role as enum ('admin','blog_manager','marketing_manager','registration_manager','member');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.post_status as enum ('draft','in_review','published','archived');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.publish_status as enum ('draft','published','archived');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.event_scope as enum ('domestic','international');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.form_status as enum ('draft','open','closed','archived');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.submission_status as enum ('submitted','under_review','approved','rejected','waitlisted');
exception when duplicate_object then null; end $$;

-- ---------- Profiles & roles --------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  avatar_url text,
  phone text,
  city text,
  bio text,
  role public.app_role not null default 'member',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists profiles_role_idx on public.profiles(role);

-- Pre-assign a role to an email address before (or after) that person signs up.
create table if not exists public.role_invites (
  email text primary key check (email = lower(email)),
  role public.app_role not null,
  invited_by uuid references public.profiles(id) on delete set null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

-- Role helpers. SECURITY DEFINER so policies can call them without recursion.
create or replace function public.current_app_role() returns public.app_role
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid() and is_active
$$;

create or replace function public.has_any_role(roles public.app_role[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.role = any(roles) from public.profiles p where p.id = auth.uid() and p.is_active), false)
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.has_any_role(array['admin']::public.app_role[])
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.has_any_role(array['admin','blog_manager','marketing_manager','registration_manager']::public.app_role[])
$$;

-- Generic updated_at maintenance.
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- Create a profile for every new auth user, applying any pending invite.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare invited public.app_role;
begin
  select ri.role into invited from public.role_invites ri where ri.email = lower(new.email);
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    lower(new.email),
    coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), split_part(new.email, '@', 1)),
    coalesce(invited, 'member')
  )
  on conflict (id) do nothing;
  if invited is not null then
    update public.role_invites set accepted_at = now() where email = lower(new.email);
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Only admins may change role / active status / email. Keep at least one admin.
create or replace function public.protect_profile() returns trigger
language plpgsql as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role
       or new.is_active is distinct from old.is_active
       or new.email is distinct from old.email then
      raise exception 'Only administrators can change roles, account status or email.';
    end if;
  end if;
  if old.role = 'admin' and old.is_active and (new.role <> 'admin' or not new.is_active) then
    if not exists (select 1 from public.profiles where role = 'admin' and is_active and id <> old.id) then
      raise exception 'At least one active administrator is required.';
    end if;
  end if;
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists profiles_protect on public.profiles;
create trigger profiles_protect before update on public.profiles
  for each row execute function public.protect_profile();

-- ---------- Blog ---------------------------------------------------------------
create table if not exists public.blog_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  created_at timestamptz not null default now()
);

create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 300),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  excerpt text,
  content text not null default '',
  cover_image text,
  category_id uuid references public.blog_categories(id) on delete set null,
  tags text[] not null default '{}',
  status public.post_status not null default 'draft',
  is_featured boolean not null default false,
  author_id uuid references public.profiles(id) on delete set null,
  author_name text,
  seo_title text,
  seo_description text,
  reading_minutes int,
  view_count int not null default 0,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists blog_posts_status_published_idx on public.blog_posts(status, published_at desc);
create index if not exists blog_posts_category_idx on public.blog_posts(category_id);

create or replace function public.blog_posts_before_write() returns trigger
language plpgsql as $$
begin
  if new.status = 'published' and new.published_at is null then
    new.published_at = now();
  end if;
  new.reading_minutes = greatest(1, round(array_length(regexp_split_to_array(
    trim(regexp_replace(coalesce(new.content, ''), '<[^>]+>', ' ', 'g')), '\s+'), 1) / 220.0));
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists blog_posts_before_write on public.blog_posts;
create trigger blog_posts_before_write before insert or update on public.blog_posts
  for each row execute function public.blog_posts_before_write();

create or replace function public.increment_post_view(p_slug text) returns void
language sql security definer set search_path = '' as $$
  update public.blog_posts set view_count = view_count + 1
  where slug = p_slug and status = 'published';
$$;

-- ---------- Events -------------------------------------------------------------
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 300),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  scope public.event_scope not null default 'domestic',
  category text,
  city text,
  starts_at timestamptz,
  ends_at timestamptz,
  date_label text,
  summary text,
  content text not null default '',
  cover_image text,
  photos jsonb not null default '[]'::jsonb check (jsonb_typeof(photos) = 'array'),
  status public.publish_status not null default 'draft',
  is_featured boolean not null default false,
  source_url text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists events_status_starts_idx on public.events(status, starts_at desc);

drop trigger if exists events_touch on public.events;
create trigger events_touch before update on public.events
  for each row execute function public.touch_updated_at();

-- ---------- Registration forms ---------------------------------------------------
-- fields: [{ id, type, label, required, placeholder, help, options: [..] }]
-- types: text, textarea, email, tel, number, date, select, radio, checkboxes, consent, heading
create table if not exists public.forms (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 200),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  cover_image text,
  form_type text not null default 'general'
    check (form_type in ('membership','event','volunteer','conference','general')),
  event_id uuid references public.events(id) on delete set null,
  fields jsonb not null default '[]'::jsonb check (jsonb_typeof(fields) = 'array'),
  status public.form_status not null default 'draft',
  opens_at timestamptz,
  closes_at timestamptz,
  capacity int check (capacity is null or capacity > 0),
  success_message text,
  allow_multiple boolean not null default false,
  requires_login boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists forms_touch on public.forms;
create trigger forms_touch before update on public.forms
  for each row execute function public.touch_updated_at();

create table if not exists public.form_submissions (
  id uuid primary key default gen_random_uuid(),
  form_id uuid not null references public.forms(id) on delete cascade,
  reference text not null unique,
  user_id uuid references public.profiles(id) on delete set null,
  name text,
  email text,
  phone text,
  data jsonb not null default '{}'::jsonb,
  status public.submission_status not null default 'submitted',
  notes text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists form_submissions_form_idx on public.form_submissions(form_id, created_at desc);
create index if not exists form_submissions_email_idx on public.form_submissions(form_id, lower(email));
create index if not exists form_submissions_user_idx on public.form_submissions(user_id);

drop trigger if exists form_submissions_touch on public.form_submissions;
create trigger form_submissions_touch before update on public.form_submissions
  for each row execute function public.touch_updated_at();

-- Public submission entry point: validates window, capacity, required fields.
create or replace function public.submit_form(p_form_id uuid, p_data jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare
  f public.forms;
  fld jsonb;
  v jsonb;
  clean jsonb := '{}'::jsonb;
  ftype text;
  v_email text;
  v_name text;
  v_phone text;
  taken int;
  ref text;
begin
  select * into f from public.forms where id = p_form_id for update;
  if not found or f.status <> 'open' then
    raise exception 'This form is not accepting responses.';
  end if;
  if f.opens_at is not null and now() < f.opens_at then
    raise exception 'This form is not open yet.';
  end if;
  if f.closes_at is not null and now() > f.closes_at then
    raise exception 'This form has closed.';
  end if;
  if f.requires_login and auth.uid() is null then
    raise exception 'Please sign in to submit this form.';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    raise exception 'Invalid submission.';
  end if;
  if pg_column_size(p_data) > 200000 then
    raise exception 'Submission is too large.';
  end if;

  for fld in select value from jsonb_array_elements(f.fields) loop
    ftype := fld->>'type';
    continue when ftype = 'heading';
    v := p_data -> (fld->>'id');
    if coalesce((fld->>'required')::boolean, false)
       and (v is null or v = 'null'::jsonb or v = '""'::jsonb or v = '[]'::jsonb or v = 'false'::jsonb
            or (jsonb_typeof(v) = 'string' and trim(v #>> '{}') = '')) then
      raise exception 'Please complete the required field: %', fld->>'label';
    end if;
    if v is not null and v <> 'null'::jsonb then
      if jsonb_typeof(v) = 'string' and char_length(v #>> '{}') > 5000 then
        raise exception 'Answer too long for: %', fld->>'label';
      end if;
      clean := clean || jsonb_build_object(fld->>'id', v);
      if ftype = 'email' and v_email is null then
        v_email := lower(trim(v #>> '{}'));
        if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
          raise exception 'Please enter a valid email address.';
        end if;
      elsif ftype = 'tel' and v_phone is null then
        v_phone := trim(v #>> '{}');
      elsif ftype = 'text' and v_name is null and (fld->>'label') ilike '%name%' then
        v_name := trim(v #>> '{}');
      end if;
    end if;
  end loop;

  if v_email is null and auth.uid() is not null then
    select email into v_email from public.profiles where id = auth.uid();
  end if;

  if f.capacity is not null then
    select count(*) into taken from public.form_submissions
      where form_id = f.id and status <> 'rejected';
    if taken >= f.capacity then
      raise exception 'Sorry — this form has reached capacity.';
    end if;
  end if;

  if not f.allow_multiple and v_email is not null and exists (
    select 1 from public.form_submissions where form_id = f.id and lower(email) = v_email
  ) then
    raise exception 'A response with this email address has already been received.';
  end if;

  ref := 'YCP-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  insert into public.form_submissions (form_id, reference, user_id, name, email, phone, data)
  values (f.id, ref, auth.uid(), v_name, v_email, v_phone, clean);
  return ref;
end $$;

-- Remaining places (null = unlimited) — safe to expose publicly.
create or replace function public.form_spots_left(p_form_id uuid) returns int
language sql stable security definer set search_path = '' as $$
  select case when f.capacity is null then null
    else greatest(0, f.capacity - (select count(*)::int from public.form_submissions s
                                   where s.form_id = f.id and s.status <> 'rejected')) end
  from public.forms f where f.id = p_form_id and f.status in ('open','closed')
$$;

-- ---------- Marketing ------------------------------------------------------------
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  message text not null check (char_length(message) between 1 and 280),
  link_url text,
  link_label text,
  tone text not null default 'highlight' check (tone in ('info','highlight','urgent')),
  is_active boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists announcements_touch on public.announcements;
create trigger announcements_touch before update on public.announcements
  for each row execute function public.touch_updated_at();

create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  name text,
  source text,
  status text not null default 'subscribed' check (status in ('subscribed','unsubscribed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists newsletter_touch on public.newsletter_subscribers;
create trigger newsletter_touch before update on public.newsletter_subscribers
  for each row execute function public.touch_updated_at();

create or replace function public.subscribe_newsletter(p_email text, p_name text default null, p_source text default 'website')
returns void language plpgsql security definer set search_path = '' as $$
declare e text := lower(trim(p_email));
begin
  if e is null or e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(e) > 254 then
    raise exception 'Please enter a valid email address.';
  end if;
  insert into public.newsletter_subscribers (email, name, source)
  values (e, nullif(left(trim(p_name), 120), ''), left(coalesce(p_source, 'website'), 60))
  on conflict (email) do update set status = 'subscribed',
    name = coalesce(excluded.name, public.newsletter_subscribers.name);
end $$;

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  phone text check (phone is null or char_length(phone) <= 40),
  subject text check (subject is null or char_length(subject) <= 200),
  message text not null check (char_length(message) between 1 and 5000),
  status text not null default 'new' check (status in ('new','read','replied','archived')),
  created_at timestamptz not null default now()
);

create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);
drop trigger if exists site_settings_touch on public.site_settings;
create trigger site_settings_touch before update on public.site_settings
  for each row execute function public.touch_updated_at();

create table if not exists public.faqs (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  answer text not null,
  sort_order int not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  position text not null,
  team_group text not null default 'executive'
    check (team_group in ('leadership','executive','advisor','representative')),
  region text,
  photo text,
  bio text,
  sort_order int not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- Audit log -----------------------------------------------------------
create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid,
  actor_email text,
  action text not null,
  table_name text not null,
  record_id text,
  summary text,
  created_at timestamptz not null default now()
);
create index if not exists audit_log_created_idx on public.audit_log(created_at desc);

create or replace function public.write_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  rec jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  label text;
  detail text := null;
begin
  if auth.uid() is null then return null; end if; -- system/anon writes are not staff actions
  -- Public-facing inserts (applications, sign-ups, messages) are not staff actions.
  if tg_op = 'INSERT' and tg_table_name in ('form_submissions','newsletter_subscribers','contact_messages') then
    return null;
  end if;
  -- Ignore counter-only updates such as blog view counts.
  if tg_op = 'UPDATE' and (to_jsonb(old) - 'view_count' - 'updated_at') = (rec - 'view_count' - 'updated_at') then
    return null;
  end if;
  label := coalesce(rec->>'title', rec->>'name', rec->>'email', rec->>'question', rec->>'message', rec->>'key', rec->>'reference');
  if tg_table_name = 'profiles' and tg_op = 'UPDATE' then
    if (to_jsonb(old)->>'role') is distinct from (rec->>'role') then
      detail := 'role ' || (to_jsonb(old)->>'role') || ' → ' || (rec->>'role');
    elsif (to_jsonb(old)->>'is_active') is distinct from (rec->>'is_active') then
      detail := case when (rec->>'is_active')::boolean then 'reactivated' else 'deactivated' end;
    else
      return null; -- ordinary profile edits are not audited
    end if;
  elsif tg_op = 'UPDATE' and rec ? 'status' and (to_jsonb(old)->>'status') is distinct from (rec->>'status') then
    detail := 'status ' || (to_jsonb(old)->>'status') || ' → ' || (rec->>'status');
  end if;
  insert into public.audit_log (actor_id, actor_email, action, table_name, record_id, summary)
  values (
    auth.uid(),
    (select email from public.profiles where id = auth.uid()),
    lower(tg_op),
    tg_table_name,
    coalesce(rec->>'id', rec->>'key', rec->>'email'),
    left(concat_ws(' — ', label, detail), 300)
  );
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles','role_invites','blog_categories','blog_posts','events','forms',
                           'form_submissions','announcements','newsletter_subscribers','contact_messages',
                           'site_settings','faqs','team_members']
  loop
    execute format('drop trigger if exists %I_audit on public.%I', t, t);
    execute format('create trigger %I_audit after insert or update or delete on public.%I
                    for each row execute function public.write_audit()', t, t);
  end loop;
end $$;

-- =============================================================================
-- Row-Level Security
-- =============================================================================
alter table public.profiles enable row level security;
alter table public.role_invites enable row level security;
alter table public.blog_categories enable row level security;
alter table public.blog_posts enable row level security;
alter table public.events enable row level security;
alter table public.forms enable row level security;
alter table public.form_submissions enable row level security;
alter table public.announcements enable row level security;
alter table public.newsletter_subscribers enable row level security;
alter table public.contact_messages enable row level security;
alter table public.site_settings enable row level security;
alter table public.faqs enable row level security;
alter table public.team_members enable row level security;
alter table public.audit_log enable row level security;

-- Drop-and-recreate keeps this file re-runnable.
do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public' loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- profiles
create policy "profiles: read own" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin() or (public.is_staff() and role <> 'member'));
create policy "profiles: update own or admin" on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

-- role_invites (admin only)
create policy "invites: admin" on public.role_invites for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- blog_categories
create policy "categories: public read" on public.blog_categories for select using (true);
create policy "categories: blog staff write" on public.blog_categories for all to authenticated
  using (public.has_any_role(array['admin','blog_manager']::public.app_role[]))
  with check (public.has_any_role(array['admin','blog_manager']::public.app_role[]));

-- blog_posts
create policy "posts: public read published" on public.blog_posts for select
  using (status = 'published' and published_at <= now());
create policy "posts: staff read all" on public.blog_posts for select to authenticated
  using (public.has_any_role(array['admin','blog_manager','marketing_manager']::public.app_role[]));
create policy "posts: blog staff insert" on public.blog_posts for insert to authenticated
  with check (public.has_any_role(array['admin','blog_manager']::public.app_role[]));
create policy "posts: blog staff update" on public.blog_posts for update to authenticated
  using (public.has_any_role(array['admin','blog_manager']::public.app_role[]))
  with check (public.has_any_role(array['admin','blog_manager']::public.app_role[]));
create policy "posts: blog staff delete" on public.blog_posts for delete to authenticated
  using (public.has_any_role(array['admin','blog_manager']::public.app_role[]));

-- events
create policy "events: public read published" on public.events for select using (status = 'published');
create policy "events: staff read all" on public.events for select to authenticated using (public.is_staff());
create policy "events: marketing write" on public.events for all to authenticated
  using (public.has_any_role(array['admin','marketing_manager']::public.app_role[]))
  with check (public.has_any_role(array['admin','marketing_manager']::public.app_role[]));

-- forms
create policy "forms: public read live" on public.forms for select using (status in ('open','closed'));
create policy "forms: staff read all" on public.forms for select to authenticated using (public.is_staff());
create policy "forms: registration write" on public.forms for all to authenticated
  using (public.has_any_role(array['admin','registration_manager']::public.app_role[]))
  with check (public.has_any_role(array['admin','registration_manager']::public.app_role[]));

-- form_submissions (inserts only through submit_form)
create policy "submissions: own read" on public.form_submissions for select to authenticated
  using (user_id = auth.uid() or public.has_any_role(array['admin','registration_manager']::public.app_role[]));
create policy "submissions: registration update" on public.form_submissions for update to authenticated
  using (public.has_any_role(array['admin','registration_manager']::public.app_role[]))
  with check (public.has_any_role(array['admin','registration_manager']::public.app_role[]));
create policy "submissions: registration delete" on public.form_submissions for delete to authenticated
  using (public.has_any_role(array['admin','registration_manager']::public.app_role[]));

-- announcements
create policy "announcements: public read active" on public.announcements for select
  using (is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now()));
create policy "announcements: marketing all" on public.announcements for all to authenticated
  using (public.has_any_role(array['admin','marketing_manager']::public.app_role[]))
  with check (public.has_any_role(array['admin','marketing_manager']::public.app_role[]));

-- newsletter (inserts only through subscribe_newsletter)
create policy "newsletter: marketing all" on public.newsletter_subscribers for all to authenticated
  using (public.has_any_role(array['admin','marketing_manager']::public.app_role[]))
  with check (public.has_any_role(array['admin','marketing_manager']::public.app_role[]));

-- contact messages
create policy "messages: anyone can send" on public.contact_messages for insert
  with check (status = 'new');
create policy "messages: marketing read" on public.contact_messages for select to authenticated
  using (public.has_any_role(array['admin','marketing_manager']::public.app_role[]));
create policy "messages: marketing update" on public.contact_messages for update to authenticated
  using (public.has_any_role(array['admin','marketing_manager']::public.app_role[]))
  with check (public.has_any_role(array['admin','marketing_manager']::public.app_role[]));
create policy "messages: marketing delete" on public.contact_messages for delete to authenticated
  using (public.has_any_role(array['admin','marketing_manager']::public.app_role[]));

-- site settings
create policy "settings: public read" on public.site_settings for select using (true);
create policy "settings: marketing write" on public.site_settings for all to authenticated
  using (public.has_any_role(array['admin','marketing_manager']::public.app_role[]))
  with check (public.has_any_role(array['admin','marketing_manager']::public.app_role[]));

-- faqs
create policy "faqs: public read" on public.faqs for select using (is_published);
create policy "faqs: marketing all" on public.faqs for all to authenticated
  using (public.has_any_role(array['admin','marketing_manager']::public.app_role[]))
  with check (public.has_any_role(array['admin','marketing_manager']::public.app_role[]));

-- team
create policy "team: public read" on public.team_members for select using (is_published);
create policy "team: marketing all" on public.team_members for all to authenticated
  using (public.has_any_role(array['admin','marketing_manager']::public.app_role[]))
  with check (public.has_any_role(array['admin','marketing_manager']::public.app_role[]));

-- audit log
create policy "audit: admin read" on public.audit_log for select to authenticated using (public.is_admin());

-- ---------- Grants (RLS still applies) ------------------------------------------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on public.blog_categories, public.blog_posts, public.events, public.forms,
  public.announcements, public.site_settings, public.faqs, public.team_members to anon;
grant insert on public.contact_messages to anon;
grant usage, select on all sequences in schema public to authenticated;
revoke insert, update, delete on public.audit_log from authenticated;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.submit_form(uuid, jsonb) to anon, authenticated;
grant execute on function public.form_spots_left(uuid) to anon, authenticated;
grant execute on function public.subscribe_newsletter(text, text, text) to anon, authenticated;
grant execute on function public.increment_post_view(text) to anon, authenticated;
grant execute on function public.current_app_role() to authenticated;
grant execute on function public.has_any_role(public.app_role[]) to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_staff() to anon, authenticated;

-- ---------- Storage: public "media" bucket, staff uploads ------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 10485760,
        array['image/jpeg','image/png','image/webp','image/gif','image/svg+xml','application/pdf'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "media: public read" on storage.objects;
drop policy if exists "media: staff upload" on storage.objects;
drop policy if exists "media: staff update" on storage.objects;
drop policy if exists "media: staff delete" on storage.objects;
create policy "media: public read" on storage.objects for select using (bucket_id = 'media');
create policy "media: staff upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.is_staff());
create policy "media: staff update" on storage.objects for update to authenticated
  using (bucket_id = 'media' and public.is_staff()) with check (bucket_id = 'media' and public.is_staff());
create policy "media: staff delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and public.is_staff());
