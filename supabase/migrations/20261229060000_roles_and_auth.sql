-- المرحلة 2: أسماء الأدوار، المهن، ملفات الحسابات، صلاحيات الإدارة، الدخول بالهاتف.
alter type public.user_role rename value 'client' to 'customer';
alter type public.user_role rename value 'pro' to 'artisan';

-- المحافظات (بيانات مرجعية)
alter table public.governorates add column slug text unique;
insert into public.governorates (slug, name_ar) values
  ('cairo','القاهرة'),('giza','الجيزة'),('alexandria','الإسكندرية'),('qalyubia','القليوبية'),('dakahlia','الدقهلية'),
  ('sharqia','الشرقية'),('gharbia','الغربية'),('monufia','المنوفية'),('beheira','البحيرة'),('kafr-el-sheikh','كفر الشيخ'),
  ('damietta','دمياط'),('port-said','بورسعيد'),('ismailia','الإسماعيلية'),('suez','السويس'),('north-sinai','شمال سيناء'),
  ('south-sinai','جنوب سيناء'),('beni-suef','بني سويف'),('faiyum','الفيوم'),('minya','المنيا'),('asyut','أسيوط'),
  ('sohag','سوهاج'),('qena','قنا'),('luxor','الأقصر'),('aswan','أسوان'),('red-sea','البحر الأحمر'),
  ('new-valley','الوادي الجديد'),('matrouh','مطروح')
on conflict (name_ar) do update set slug = excluded.slug;
alter table public.governorates alter column slug set not null;

-- المهن: إعادة تسمية الجدول السابق دون حذف
alter table public.trades rename to professions;
alter table public.professions add column sort_order smallint not null default 0;
alter table public.professions add column deleted_at timestamptz;
update public.professions p set slug = m.new_slug
from (values ('plumbing','plumber'),('electricity','electrician'),('carpentry','carpenter'),('painting','painter'),('tiling','ceramic')) m(old_slug, new_slug)
where p.slug = m.old_slug;

insert into public.professions (slug, name_ar, icon, sort_order)
select slug, name_ar, icon, ord from unnest(
  array['electrician','plumber','painter','carpenter','ceramic','marble','aluminum','glass','blacksmith','ac','satellite','appliances',
        'maintenance','plaster','gypsum','insulation','flooring','doors-windows','cctv','network','cleaning','moving','gardening','other'],
  array['كهربائي','سباك','نقاش','نجار','فني سيراميك','فني رخام','فني ألوميتال','فني زجاج','حداد','فني تكييف','فني دش','فني أجهزة منزلية',
        'فني صيانة','عامل محارة','فني جبس بورد','فني عزل','فني أرضيات','فني أبواب وشبابيك','فني كاميرات مراقبة','فني شبكات','عامل نظافة','نقل أثاث','خدمات حدائق','مهن أخرى'],
  array['💡','🚰','🎨','🪚','🧱','🪨','🪟','🔲','⚒️','❄️','📡','🔌','🔧','🏗️','📐','🛡️','🪵','🚪','📹','🌐','🧹','🚚','🌿','🧰']
) with ordinality t(slug, name_ar, icon, ord)
on conflict (slug) do update set name_ar = excluded.name_ar, icon = excluded.icon, sort_order = excluded.sort_order;

create table public.profession_subcategories (
  id integer generated always as identity primary key,
  profession_id smallint not null references public.professions (id),
  slug text not null,
  name_ar text not null,
  is_active boolean not null default true,
  sort_order smallint not null default 0,
  deleted_at timestamptz,
  unique (profession_id, slug)
);

create table public.artisan_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  primary_profession_id smallint not null references public.professions (id),
  area_name text check (char_length(area_name) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.artisan_profiles (primary_profession_id);
create trigger artisan_profiles_touch before update on public.artisan_profiles
  for each row execute function public.touch_updated_at();

alter table public.profile_private add column contact_email text
  check (contact_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' and char_length(contact_email) <= 254);

create table public.user_consents (
  user_id uuid not null references public.profiles (id) on delete cascade,
  document text not null,
  version text not null,
  accepted_at timestamptz not null default now(),
  primary key (user_id, document, version)
);

create table public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','done','cancelled')),
  created_at timestamptz not null default now()
);
create unique index one_pending_deletion on public.account_deletion_requests (user_id) where status = 'pending';

-- الإدارة: أدوار وصلاحيات
create table public.admin_roles (code text primary key, name_ar text not null);
insert into public.admin_roles values
  ('super_admin','مدير عام'),('admin','مدير'),('support','دعم'),('content_moderator','مشرف محتوى'),('finance_manager','مدير مالي');

create table public.admin_permissions (
  role_code text not null references public.admin_roles (code),
  permission text not null,
  primary key (role_code, permission)
);
insert into public.admin_permissions values
  ('admin','users.read'),('admin','users.suspend'),('admin','content.manage'),('admin','catalog.manage'),('admin','logs.read'),
  ('support','users.read'),('content_moderator','content.manage'),('finance_manager','payments.read');

alter table public.admins rename to admin_users;
alter table public.admin_users add column role_code text not null default 'support' references public.admin_roles (code);
alter table public.admin_users add column is_active boolean not null default true;

create table public.admin_activity_logs (
  id bigint generated always as identity primary key,
  admin_id uuid not null references auth.users (id),
  action text not null,
  target text,
  created_at timestamptz not null default now()
);

-- المدير يلزمه مصادقة ثنائية (aal2)
create function public.has_permission(p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2' and exists (
    select 1 from public.admin_users a
    where a.user_id = (select auth.uid()) and a.is_active
      and (a.role_code = 'super_admin'
           or exists (select 1 from public.admin_permissions x where x.role_code = a.role_code and x.permission = p))
  );
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
     and exists (select 1 from public.admin_users where user_id = (select auth.uid()) and is_active);
$$;

-- التسجيل: رقم مصري، وموافقة على الشروط، ومهنة للصنايعي
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_name text := left(btrim(coalesce(meta ->> 'full_name', '')), 80);
  v_role public.user_role := case when meta ->> 'role' = 'artisan' then 'artisan' else 'customer' end;
  v_raw text := nullif(new.phone, '');
  v_phone text;
  v_governorate smallint;
  v_profession smallint;
begin
  if v_raw is not null then
    if v_raw !~ '^201[0125][0-9]{8}$' then raise exception 'invalid_phone'; end if;
    v_phone := '0' || substr(v_raw, 3);
  end if;
  select id into v_governorate from public.governorates where slug = meta ->> 'governorate' and is_active;

  if (v_phone is not null or v_role = 'artisan') and coalesce(meta ->> 'accepted_terms', '') = '' then
    raise exception 'terms_required';
  end if;
  if v_role = 'artisan' then
    select id into v_profession from public.professions
      where slug = meta ->> 'profession' and is_active and deleted_at is null;
    if v_phone is null or v_profession is null or v_governorate is null then raise exception 'artisan_data_required'; end if;
  end if;

  insert into public.profiles (id, role, full_name, governorate_id)
  values (new.id, v_role, case when char_length(v_name) >= 2 then v_name else 'مستخدم' end, v_governorate);
  insert into public.profile_private (user_id, phone) values (new.id, v_phone);
  if v_role = 'artisan' then
    insert into public.artisan_profiles (user_id, primary_profession_id, area_name)
    values (new.id, v_profession, nullif(left(btrim(meta ->> 'area'), 80), ''));
  end if;
  if coalesce(meta ->> 'accepted_terms', '') <> '' then
    insert into public.user_consents (user_id, document, version)
    values (new.id, 'terms', left(meta ->> 'accepted_terms', 20)), (new.id, 'privacy', left(meta ->> 'accepted_terms', 20));
  end if;
  return new;
end $$;

create function public.sync_user_phone() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(new.phone, '') !~ '^201[0125][0-9]{8}$' then raise exception 'invalid_phone'; end if;
  update public.profile_private set phone = '0' || substr(new.phone, 3) where user_id = new.id;
  return new;
end $$;
create trigger on_auth_user_phone_changed
  after update of phone on auth.users
  for each row when (old.phone is distinct from new.phone)
  execute function public.sync_user_phone();

-- حد المحاولات: 10 لكل مفتاح خلال 15 دقيقة (المفتاح بصمة يحسبها الخادم)
create table public.rate_limits (
  id bigint generated always as identity primary key,
  key text not null,
  created_at timestamptz not null default now()
);
create index on public.rate_limits (key, created_at);

create function public.rate_limit_hit(p_key text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.rate_limits where created_at < now() - interval '15 minutes';
  if (select count(*) from public.rate_limits where key = left(p_key, 64)) >= 10 then return false; end if;
  insert into public.rate_limits (key) values (left(p_key, 64));
  return true;
end $$;

-- الصلاحيات
alter table public.profession_subcategories enable row level security;
alter table public.artisan_profiles enable row level security;
alter table public.user_consents enable row level security;
alter table public.account_deletion_requests enable row level security;
alter table public.admin_roles enable row level security;
alter table public.admin_permissions enable row level security;
alter table public.admin_activity_logs enable row level security;
alter table public.rate_limits enable row level security;

revoke all on public.profession_subcategories, public.artisan_profiles, public.user_consents,
  public.account_deletion_requests, public.admin_roles, public.admin_permissions, public.admin_users,
  public.admin_activity_logs, public.rate_limits from anon, authenticated;

revoke update (phone) on public.profile_private from authenticated;
grant update (contact_email) on public.profile_private to authenticated;
grant select on public.profession_subcategories to anon, authenticated;
grant select, update (primary_profession_id, area_name) on public.artisan_profiles to authenticated;
grant select on public.user_consents, public.account_deletion_requests, public.admin_activity_logs to authenticated;
grant insert (user_id) on public.account_deletion_requests to authenticated;

revoke execute on function public.has_permission(text), public.sync_user_phone(), public.rate_limit_hit(text) from public, anon, authenticated;
grant execute on function public.has_permission(text) to authenticated;
grant execute on function public.rate_limit_hit(text) to anon, authenticated;

drop policy profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.has_permission('users.read')));
drop policy private_read on public.profile_private;
create policy private_read on public.profile_private for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_permission('users.read')));

create policy subcategories_read on public.profession_subcategories for select to anon, authenticated
  using (is_active and deleted_at is null);
create policy artisan_read on public.artisan_profiles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_permission('users.read')));
create policy artisan_update_own on public.artisan_profiles for update to authenticated
  using (user_id = (select auth.uid()) and exists (select 1 from public.profiles p where p.id = user_id and p.status = 'active'))
  with check (user_id = (select auth.uid()));
create policy consents_read on public.user_consents for select to authenticated using (user_id = (select auth.uid()));
create policy deletion_read on public.account_deletion_requests for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_permission('users.read')));
create policy deletion_insert on public.account_deletion_requests for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy logs_read on public.admin_activity_logs for select to authenticated
  using ((select public.has_permission('logs.read')));
