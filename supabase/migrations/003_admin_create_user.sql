-- =============================================================================
-- Admin-managed accounts: public sign-up is off, so administrators create
-- accounts (already confirmed, no email) and set or reset passwords.
-- =============================================================================

-- Internal: creates a confirmed email/password user. NOT callable through the API;
-- used by admin_create_user() below and by scripts/create-user.mjs.
create or replace function public._create_confirmed_user(
  p_email text, p_password text, p_full_name text, p_role public.app_role
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  e text := lower(trim(p_email));
  uid uuid := gen_random_uuid();
begin
  if e is null or e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(e) > 254 then
    raise exception 'Please enter a valid email address.';
  end if;
  if p_password is null or char_length(p_password) < 8 then
    raise exception 'Password must be at least 8 characters.';
  end if;
  if exists (select 1 from auth.users where lower(email) = e) then
    raise exception 'An account with this email already exists.';
  end if;

  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', e,
    extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', nullif(trim(p_full_name), '')),
    now(), now(), '', '', '', '');

  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (uid::text, uid, jsonb_build_object('sub', uid::text, 'email', e, 'email_verified', true),
    'email', now(), now(), now());

  -- handle_new_user() has created the profile; apply the chosen role.
  update public.profiles set role = coalesce(p_role, 'member'), is_active = true where id = uid;
  return uid;
end $$;

-- API: admin creates an account with a role.
create or replace function public.admin_create_user(
  p_email text, p_password text, p_full_name text default null, p_role public.app_role default 'member'
) returns uuid
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Only administrators can create accounts.';
  end if;
  return public._create_confirmed_user(p_email, p_password, p_full_name, p_role);
end $$;

-- API: admin sets a new password for any account (there is no email reset flow).
create or replace function public.admin_set_password(p_user_id uuid, p_password text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Only administrators can reset passwords.';
  end if;
  if p_password is null or char_length(p_password) < 8 then
    raise exception 'Password must be at least 8 characters.';
  end if;
  update auth.users
     set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')),
         email_confirmed_at = coalesce(email_confirmed_at, now()),
         updated_at = now()
   where id = p_user_id;
  if not found then raise exception 'Account not found.'; end if;
end $$;

revoke execute on function public._create_confirmed_user(text, text, text, public.app_role) from public, anon, authenticated;
revoke execute on function public.admin_create_user(text, text, text, public.app_role) from public, anon;
revoke execute on function public.admin_set_password(uuid, text) from public, anon;
grant execute on function public.admin_create_user(text, text, text, public.app_role) to authenticated;
grant execute on function public.admin_set_password(uuid, text) to authenticated;
