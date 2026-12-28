create table public.governorates (
  id smallint generated always as identity primary key,
  name_ar text not null unique,
  is_active boolean not null default true
);
alter table public.governorates enable row level security;

create table public.areas (
  id integer generated always as identity primary key,
  governorate_id smallint not null references public.governorates (id),
  name_ar text not null,
  is_active boolean not null default true,
  unique (governorate_id, name_ar)
);
alter table public.areas enable row level security;

create table public.trades (
  id smallint generated always as identity primary key,
  slug text not null unique,
  name_ar text not null,
  description_ar text not null default '',
  icon text not null default '',
  is_active boolean not null default true
);
alter table public.trades enable row level security;

alter table public.profiles
  add column governorate_id smallint references public.governorates (id);
