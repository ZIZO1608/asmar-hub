-- =====================================================================
-- Asmar Hub — base tables for a NEW, empty Supabase (e.g. Supabase on Coolify).
-- Run order:  00-base-schema.sql  →  01-asmar-hub-setup.sql  →  02-create-owners.local.sql
-- Skip this file if the database already has the shop tables (old Lovable database).
-- Safe to re-run.
-- =====================================================================

create table if not exists public.cars (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  name_ar text,
  brand text not null check (brand in ('Land Rover','Jaguar')),
  model_years text,
  image_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.parts (
  id uuid primary key default gen_random_uuid(),
  part_name text not null,
  part_number text not null,
  category text not null,
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  wholesale_price numeric(12,2) not null default 0,
  min_stock_alert integer not null default 2,
  created_at timestamptz not null default now()
);

create table if not exists public.car_parts_compatibility (
  car_id uuid not null references public.cars(id) on delete cascade,
  part_id uuid not null references public.parts(id) on delete cascade,
  primary key (car_id, part_id)
);
create index if not exists car_parts_part_idx on public.car_parts_compatibility(part_id);

create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  part_id uuid references public.parts(id) on delete set null,
  car_id uuid references public.cars(id) on delete set null,
  quantity_sold integer not null check (quantity_sold > 0),
  wholesale_price_at_sale numeric(12,2) not null,
  selling_price numeric(12,2) not null,
  total_profit numeric(12,2) not null,
  sale_date timestamptz not null default now(),
  notes text
);
create index if not exists sales_date_idx on public.sales(sale_date desc);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  expense_type text not null check (expense_type in ('invoice','tax','shop_rent','warehouse_rent','other')),
  title text not null,
  amount numeric(12,2) not null,
  expense_date date not null default current_date,
  notes text
);

create table if not exists public.car_year_ranges (
  id uuid primary key default gen_random_uuid(),
  car_id uuid not null references public.cars(id) on delete cascade,
  start_year integer not null,
  end_year integer not null,
  label text,
  created_at timestamptz not null default now()
);

create or replace function public.validate_year_range() returns trigger language plpgsql set search_path = public as $$
begin
  if new.end_year < new.start_year then raise exception 'إلى سنة يجب أن تكون أكبر أو تساوي من سنة'; end if;
  return new;
end $$;
drop trigger if exists trg_validate_year_range on public.car_year_ranges;
create trigger trg_validate_year_range before insert or update on public.car_year_ranges for each row execute function public.validate_year_range();

create table if not exists public.part_year_ranges (
  part_id uuid not null references public.parts(id) on delete cascade,
  year_range_id uuid not null references public.car_year_ranges(id) on delete cascade,
  primary key (part_id, year_range_id)
);

-- RLS is switched on here; 01-asmar-hub-setup.sql adds the "signed in only" policies.
do $$ declare t text; begin
  foreach t in array array['cars','parts','car_parts_compatibility','sales','expenses','car_year_ranges','part_year_ranges'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop; end $$;

-- The shop's car models (fixed ids so the bundled car photos show up).
insert into public.cars (id, name, name_ar, brand, model_years) values
  ('00000000-0000-0000-0000-000000000001', 'Range Rover Vogue',   'رانج روفر فوغ',      'Land Rover', '2013-2024'),
  ('00000000-0000-0000-0000-000000000002', 'Range Rover Sport',   'رانج روفر سبورت',    'Land Rover', '2014-2024'),
  ('00000000-0000-0000-0000-000000000003', 'Defender',            'ديفندر',             'Land Rover', '2020-2024'),
  ('00000000-0000-0000-0000-000000000004', 'Range Rover Evoque',  'رانج روفر إيفوك',    'Land Rover', '2012-2024'),
  ('00000000-0000-0000-0000-000000000011', 'Range Rover Velar',   'رانج روفر فيلار',    'Land Rover', '2017-2024'),
  ('00000000-0000-0000-0000-000000000012', 'Freelander 2 / LR2',  'فريلاندر 2',         'Land Rover', '2006-2015'),
  ('00000000-0000-0000-0000-000000000013', 'Discovery 3 / LR3',   'ديسكفري 3',          'Land Rover', '2004-2009'),
  ('00000000-0000-0000-0000-000000000014', 'Discovery 4 / LR4',   'ديسكفري 4',          'Land Rover', '2009-2016'),
  ('00000000-0000-0000-0000-000000000015', 'Discovery 5',         'ديسكفري 5',          'Land Rover', '2017-2024'),
  ('00000000-0000-0000-0000-000000000016', 'Discovery Sport',     'ديسكفري سبورت',      'Land Rover', '2015-2024')
on conflict (id) do nothing;
