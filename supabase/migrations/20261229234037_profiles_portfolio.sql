-- المرحلة 3: الملف المهني، التخصصات، الخدمات، معرض الأعمال.

alter table public.artisan_profiles
  add column bio text check (char_length(bio) <= 1000),
  add column experience_years smallint check (experience_years between 0 and 60),
  add column accepts_requests boolean not null default true,
  add column available_now boolean not null default false,
  add column emergency boolean not null default false,
  add column work_days smallint[] not null default '{}' check (work_days <@ array[0,1,2,3,4,5,6]::smallint[]),
  add column work_from time,
  add column work_to time,
  add column is_published boolean not null default false,
  add column avatar_path text check (avatar_path ~ ('^' || user_id::text || '/[a-z0-9-]+\.jpg$'));

-- تخصصات أولية (تصنيف مرجعي يعدله المدير)
insert into public.profession_subcategories (profession_id, slug, name_ar, sort_order)
select p.id, p.slug || '-' || s.ord, s.name_ar, s.ord
from (values
  ('electrician', array['تأسيس كهرباء','أعطال كهرباء','تركيب إنارة','لوحات ومفاتيح']),
  ('plumber', array['تأسيس سباكة','كشف وإصلاح تسريب','تركيب أدوات صحية','تسليك صرف']),
  ('painter', array['دهانات داخلية','دهانات واجهات','ورق حائط']),
  ('carpenter', array['أبواب وشبابيك خشب','مطابخ خشب','تصليح أثاث','تركيب غرف نوم']),
  ('ceramic', array['تركيب أرضيات','تركيب حوائط','تركيب بورسلين']),
  ('marble', array['تركيب رخام وجرانيت','جلي وتلميع']),
  ('aluminum', array['شبابيك ألوميتال','مطابخ ألوميتال','سلك وشيش']),
  ('glass', array['زجاج سيكوريت','مرايا','تغيير زجاج']),
  ('blacksmith', array['أبواب حديد','شبابيك وحماية','لحام']),
  ('ac', array['تركيب تكييف','صيانة وتنظيف','شحن فريون']),
  ('satellite', array['تركيب دش','ضبط إشارة','دش مركزي']),
  ('appliances', array['غسالات','ثلاجات','بوتاجازات','سخانات']),
  ('maintenance', array['صيانة منزلية عامة','تركيبات صغيرة']),
  ('plaster', array['محارة جديدة','ترميم حوائط']),
  ('gypsum', array['أسقف معلقة','قواطع','ديكورات']),
  ('insulation', array['عزل أسطح','عزل حمامات','عزل حراري']),
  ('flooring', array['باركيه','أرضيات فينيل','موكيت']),
  ('doors-windows', array['تركيب أبواب','إصلاح شبابيك','كوالين ومقابض']),
  ('cctv', array['تركيب كاميرات','صيانة كاميرات','إنتركم']),
  ('network', array['تمديد شبكة','تقوية واي فاي','إعداد راوتر']),
  ('cleaning', array['تنظيف منازل','تنظيف بعد التشطيب','تنظيف سجاد وأنتريه']),
  ('moving', array['نقل عفش','فك وتركيب','تغليف']),
  ('gardening', array['تنسيق حدائق','قص وتقليم','شبكات ري'])
) v(profession, names)
join public.professions p on p.slug = v.profession
cross join lateral unnest(v.names) with ordinality s(name_ar, ord);

create table public.artisan_subcategories (
  artisan_id uuid not null references public.artisan_profiles (user_id) on delete cascade,
  subcategory_id integer not null references public.profession_subcategories (id),
  primary key (artisan_id, subcategory_id)
);
create index on public.artisan_subcategories (subcategory_id);

create table public.artisan_services (
  id uuid primary key default gen_random_uuid(),
  artisan_id uuid not null references public.artisan_profiles (user_id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 80),
  description text check (char_length(description) <= 300),
  price_type text not null check (price_type in ('fixed','from','inspection','hour','day','meter','agreement')),
  price numeric(10,2) check (price > 0 and price <= 10000000),
  created_at timestamptz not null default now(),
  check (price is null or price_type not in ('inspection','agreement'))
);
create index on public.artisan_services (artisan_id);

create table public.portfolio_items (
  id uuid primary key default gen_random_uuid(),
  artisan_id uuid not null references public.artisan_profiles (user_id) on delete cascade,
  image_path text not null unique,
  caption text check (char_length(caption) <= 200),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  check (image_path ~ ('^' || artisan_id::text || '/[a-z0-9-]+\.jpg$'))
);
create index on public.portfolio_items (artisan_id, sort_order);

-- حدود العدد: 20 خدمة و12 صورة
create function public.enforce_artisan_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  -- قفل صف الملف يمنع تجاوز الحد بطلبات متزامنة
  perform 1 from public.artisan_profiles where user_id = new.artisan_id for update;
  execute format('select count(*) from public.%I where artisan_id = $1', tg_table_name) into n using new.artisan_id;
  if n >= tg_argv[0]::int then raise exception 'limit_reached'; end if;
  return new;
end $$;
create trigger artisan_services_limit before insert on public.artisan_services
  for each row execute function public.enforce_artisan_limit('20');
create trigger portfolio_limit before insert on public.portfolio_items
  for each row execute function public.enforce_artisan_limit('12');

-- تغيير المهنة يحذف تخصصات المهنة السابقة
create function public.drop_old_subcategories() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.artisan_subcategories where artisan_id = new.user_id;
  return new;
end $$;
create trigger artisan_profession_changed after update of primary_profession_id on public.artisan_profiles
  for each row when (old.primary_profession_id is distinct from new.primary_profession_id)
  execute function public.drop_old_subcategories();

-- دوال مساعدة في مخطط غير مكشوف للـ API
create schema private;
grant usage on schema private to anon, authenticated;

create function private.is_public_artisan(a uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.artisan_profiles x join public.profiles p on p.id = x.user_id
    where x.user_id = a and x.is_published and p.status = 'active'
  );
$$;

create function private.is_active_artisan() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.artisan_profiles x join public.profiles p on p.id = x.user_id
    where x.user_id = (select auth.uid()) and p.status = 'active'
  );
$$;
revoke execute on function private.is_public_artisan(uuid), private.is_active_artisan() from public;
grant execute on function private.is_public_artisan(uuid) to anon, authenticated;
grant execute on function private.is_active_artisan() to authenticated;
revoke execute on function public.enforce_artisan_limit(), public.drop_old_subcategories() from public, anon, authenticated;

-- الصلاحيات
alter table public.artisan_subcategories enable row level security;
alter table public.artisan_services enable row level security;
alter table public.portfolio_items enable row level security;
revoke all on public.artisan_subcategories, public.artisan_services, public.portfolio_items from anon, authenticated;

grant select on public.artisan_subcategories, public.artisan_services, public.portfolio_items, public.artisan_profiles to anon, authenticated;
grant insert, delete on public.artisan_subcategories to authenticated;
grant insert, delete on public.artisan_services, public.portfolio_items to authenticated;
grant update (name, description, price_type, price) on public.artisan_services to authenticated;
grant update (caption, sort_order) on public.portfolio_items to authenticated;
grant update (bio, experience_years, accepts_requests, available_now, emergency, work_days, work_from, work_to, is_published, avatar_path)
  on public.artisan_profiles to authenticated;
-- الزائر يرى من الحساب الاسم والمحافظة فقط، وللصنايعي المنشور فقط. الهاتف في جدول آخر لا يصل إليه.
grant select (id, role, full_name, governorate_id) on public.profiles to anon;

create policy profiles_public_artisan on public.profiles for select to anon, authenticated
  using (private.is_public_artisan(id));
create policy artisan_public on public.artisan_profiles for select to anon, authenticated
  using (private.is_public_artisan(user_id));

create policy artisan_subcategories_read on public.artisan_subcategories for select to anon, authenticated
  using (artisan_id = (select auth.uid()) or private.is_public_artisan(artisan_id));
create policy artisan_subcategories_add on public.artisan_subcategories for insert to authenticated
  with check (
    artisan_id = (select auth.uid()) and (select private.is_active_artisan())
    and exists (
      select 1 from public.profession_subcategories s
      join public.artisan_profiles a on a.primary_profession_id = s.profession_id
      where s.id = subcategory_id and a.user_id = artisan_id
    )
  );
create policy artisan_subcategories_remove on public.artisan_subcategories for delete to authenticated
  using (artisan_id = (select auth.uid()) and (select private.is_active_artisan()));

create policy services_read on public.artisan_services for select to anon, authenticated
  using (artisan_id = (select auth.uid()) or private.is_public_artisan(artisan_id));
create policy services_write on public.artisan_services for all to authenticated
  using (artisan_id = (select auth.uid()) and (select private.is_active_artisan()))
  with check (artisan_id = (select auth.uid()) and (select private.is_active_artisan()));

create policy portfolio_read on public.portfolio_items for select to anon, authenticated
  using (artisan_id = (select auth.uid()) or private.is_public_artisan(artisan_id));
create policy portfolio_write on public.portfolio_items for all to authenticated
  using (artisan_id = (select auth.uid()) and (select private.is_active_artisan()))
  with check (artisan_id = (select auth.uid()) and (select private.is_active_artisan()));

-- تخزين الصور: قراءة عامة بالرابط، والكتابة لصاحب المجلد فقط. JPEG حتى 1 ميجابايت.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('artisan-media', 'artisan-media', true, 1048576, array['image/jpeg']);

create function private.media_count() returns bigint
language sql stable security definer set search_path = '' as $$
  select count(*) from storage.objects
  where bucket_id = 'artisan-media' and (storage.foldername(name))[1] = (select auth.uid())::text;
$$;
revoke execute on function private.media_count() from public;
grant execute on function private.media_count() to authenticated;

create policy media_insert_own on storage.objects for insert to authenticated
  with check (
    bucket_id = 'artisan-media' and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select private.is_active_artisan()) and private.media_count() < 20
  );
create policy media_read_own on storage.objects for select to authenticated
  using (bucket_id = 'artisan-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy media_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'artisan-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
