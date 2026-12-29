-- الحسابات. كل جدول يُفعَّل عليه RLS فور إنشائه.
create type public.user_role as enum ('client', 'pro');
create type public.account_status as enum ('active', 'suspended');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null,
  full_name text not null check (char_length(btrim(full_name)) between 2 and 80),
  status public.account_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create table public.profile_private (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  phone text check (phone ~ '^01[0125][0-9]{8}$'),
  updated_at timestamptz not null default now()
);
alter table public.profile_private enable row level security;

-- المدير لا يُضاف من التطبيق، بل من لوحة Supabase فقط.
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
     and exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := left(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), 80);
begin
  insert into public.profiles (id, role, full_name)
  values (
    new.id,
    -- أي قيمة غير pro تصبح عميلًا، فلا يمكن طلب دور أعلى
    case when new.raw_user_meta_data ->> 'role' = 'pro' then 'pro' else 'client' end::public.user_role,
    case when char_length(v_name) >= 2 then v_name else 'مستخدم' end
  );
  insert into public.profile_private (user_id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();
create trigger profile_private_touch before update on public.profile_private
  for each row execute function public.touch_updated_at();
