-- =====================================================================
-- Asmar Hub — one-time database setup (run once in the SQL editor).
-- Adds: login system, orders + invoices, activity log, push notifications,
-- fuel type on parts, shop settings, and locks every table behind login.
-- Safe to re-run: every statement is idempotent.
-- Run after 00-base-schema.sql. Then create the owners with 02-create-owners.local.sql
-- (or the first-run screen in the app).
-- =====================================================================

set check_function_bodies = off;
create extension if not exists pgcrypto with schema extensions;

-- ---------- Fuel type per part ----------
alter table public.parts add column if not exists fuel_type text not null default 'both';
do $$ begin
  alter table public.parts add constraint parts_fuel_type_check check (fuel_type in ('diesel','petrol','both'));
exception when duplicate_object then null; end $$;

-- ---------- Users & sessions ----------
create table if not exists public.app_users (
  id uuid primary key default gen_random_uuid(),
  username text not null unique check (username ~ '^[a-z0-9_.-]{2,32}$'),
  display_name text not null,
  password_hash text not null,
  role text not null default 'staff' check (role in ('owner','staff')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.app_sessions (
  token_hash text primary key,
  user_id uuid not null references public.app_users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days'
);
create table if not exists public.app_api_keys (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  key_hash text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists public.app_login_attempts (
  id bigint generated always as identity primary key,
  username text not null,
  ok boolean not null,
  created_at timestamptz not null default now()
);
do $$ declare t text; begin
  foreach t in array array['app_users','app_sessions','app_api_keys','app_login_attempts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop; end $$;

create or replace function public.app_header(p_name text) returns text
language plpgsql stable as $$
begin
  return nullif(current_setting('request.headers', true)::json ->> p_name, '');
exception when others then return null;
end $$;

create or replace function public.app_sha(p text) returns text
language sql immutable set search_path = public, extensions as $$
  select encode(extensions.digest(p, 'sha256'), 'hex')
$$;

create or replace function public.app_current_user_id() returns uuid
language sql stable security definer set search_path = public, extensions as $$
  select s.user_id from public.app_sessions s join public.app_users u on u.id = s.user_id
  where s.token_hash = public.app_sha(coalesce(public.app_header('x-app-token'), '-'))
    and s.expires_at > now() and u.active
  limit 1
$$;

create or replace function public.app_is_authorized() returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select public.app_current_user_id() is not null
      or exists (select 1 from public.app_api_keys k where k.key_hash = public.app_sha(coalesce(public.app_header('x-app-key'), '-')))
$$;

create or replace function public.app_is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.app_users where id = public.app_current_user_id() and role = 'owner')
$$;

create or replace function public.app_current_username() returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select display_name from public.app_users where id = public.app_current_user_id()), 'النظام')
$$;

create or replace function public.app_user_json(u public.app_users) returns json
language sql stable as $$
  select json_build_object('id', u.id, 'username', u.username, 'display_name', u.display_name, 'role', u.role, 'active', u.active, 'created_at', u.created_at)
$$;

-- First-run: true when no user exists yet (app shows "create first owner").
create or replace function public.app_needs_setup() returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.app_users)
$$;

create or replace function public.app_setup_first_owner(p_username text, p_display_name text, p_password text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare v public.app_users;
begin
  perform pg_advisory_xact_lock(4242);
  if exists (select 1 from public.app_users) then raise exception 'تم إعداد الحسابات مسبقاً'; end if;
  if length(p_password) < 6 then raise exception 'كلمة المرور قصيرة (6 أحرف على الأقل)'; end if;
  insert into public.app_users(username, display_name, password_hash, role)
  values (lower(trim(p_username)), trim(p_display_name), extensions.crypt(p_password, extensions.gen_salt('bf')), 'owner') returning * into v;
  return public.app_user_json(v);
end $$;

create or replace function public.app_login(p_username text, p_password text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare v public.app_users; v_token text; v_name text := lower(trim(p_username));
begin
  if (select count(*) from public.app_login_attempts where username = v_name and not ok and created_at > now() - interval '15 minutes') >= 8 then
    raise exception 'محاولات كثيرة خاطئة. جرّب بعد 15 دقيقة';
  end if;
  select * into v from public.app_users where username = v_name and active;
  if not found or v.password_hash <> extensions.crypt(p_password, v.password_hash) then
    insert into public.app_login_attempts(username, ok) values (v_name, false);
    raise exception 'اسم المستخدم أو كلمة المرور غير صحيحة';
  end if;
  insert into public.app_login_attempts(username, ok) values (v_name, true);
  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.app_sessions(token_hash, user_id) values (public.app_sha(v_token), v.id);
  delete from public.app_sessions where expires_at < now();
  insert into public.activity_log(user_id, username, action, entity, summary)
  values (v.id, v.display_name, 'login', 'session', 'تسجيل دخول');
  return json_build_object('token', v_token, 'user', public.app_user_json(v));
end $$;

create or replace function public.app_logout() returns void
language sql security definer set search_path = public, extensions as $$
  delete from public.app_sessions where token_hash = public.app_sha(coalesce(public.app_header('x-app-token'), '-'))
$$;

create or replace function public.app_me() returns json
language sql stable security definer set search_path = public as $$
  select public.app_user_json(u) from public.app_users u where u.id = public.app_current_user_id()
$$;

create or replace function public.app_list_users() returns setof json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.app_is_owner() then raise exception 'للمالكين فقط'; end if;
  return query select public.app_user_json(u) from public.app_users u order by u.role, u.created_at;
end $$;

create or replace function public.app_save_user(p_id uuid, p_username text, p_display_name text, p_role text, p_active boolean, p_password text default null) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare v public.app_users;
begin
  if not public.app_is_owner() then raise exception 'للمالكين فقط'; end if;
  if p_password is not null and length(p_password) < 6 then raise exception 'كلمة المرور قصيرة (6 أحرف على الأقل)'; end if;
  if p_id is null then
    if p_password is null then raise exception 'اكتب كلمة مرور'; end if;
    insert into public.app_users(username, display_name, password_hash, role, active)
    values (lower(trim(p_username)), trim(p_display_name), extensions.crypt(p_password, extensions.gen_salt('bf')), p_role, coalesce(p_active, true))
    returning * into v;
  else
    update public.app_users set
      username = lower(trim(p_username)), display_name = trim(p_display_name), role = p_role, active = coalesce(p_active, true),
      password_hash = case when p_password is null then password_hash else extensions.crypt(p_password, extensions.gen_salt('bf')) end
    where id = p_id returning * into v;
    if not found then raise exception 'المستخدم غير موجود'; end if;
    if not exists (select 1 from public.app_users where role = 'owner' and active) then raise exception 'لازم يبقى مالك واحد على الأقل'; end if;
    if p_password is not null or not v.active then delete from public.app_sessions where user_id = v.id and v.id <> public.app_current_user_id(); end if;
  end if;
  return public.app_user_json(v);
end $$;

create or replace function public.app_delete_user(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.app_is_owner() then raise exception 'للمالكين فقط'; end if;
  if p_id = public.app_current_user_id() then raise exception 'ما فيك تحذف حسابك'; end if;
  delete from public.app_users where id = p_id;
  if not exists (select 1 from public.app_users where role = 'owner' and active) then raise exception 'لازم يبقى مالك واحد على الأقل'; end if;
end $$;

create or replace function public.app_change_password(p_old text, p_new text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare v public.app_users;
begin
  select * into v from public.app_users where id = public.app_current_user_id();
  if not found then raise exception 'سجّل دخول أولاً'; end if;
  if v.password_hash <> extensions.crypt(p_old, v.password_hash) then raise exception 'كلمة المرور الحالية غير صحيحة'; end if;
  if length(p_new) < 6 then raise exception 'كلمة المرور قصيرة (6 أحرف على الأقل)'; end if;
  update public.app_users set password_hash = extensions.crypt(p_new, extensions.gen_salt('bf')) where id = v.id;
end $$;

-- Automation key: used by the server for scheduled reports and notifications.
create or replace function public.app_create_api_key(p_name text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare v_key text := 'ak_' || encode(extensions.gen_random_bytes(24), 'hex');
begin
  if not public.app_is_owner() then raise exception 'للمالكين فقط'; end if;
  insert into public.app_api_keys(name, key_hash) values (p_name, public.app_sha(v_key));
  return v_key;
end $$;
create or replace function public.app_list_api_keys() returns setof json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.app_is_owner() then raise exception 'للمالكين فقط'; end if;
  return query select json_build_object('id', id, 'name', name, 'created_at', created_at) from public.app_api_keys order by created_at;
end $$;
create or replace function public.app_delete_api_key(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.app_is_owner() then raise exception 'للمالكين فقط'; end if;
  delete from public.app_api_keys where id = p_id;
end $$;

-- ---------- Activity log ----------
create table if not exists public.activity_log (
  id bigint generated always as identity primary key,
  user_id uuid references public.app_users(id) on delete set null default public.app_current_user_id(),
  username text default public.app_current_username(),
  action text not null,
  entity text not null,
  entity_id text,
  summary text not null,
  changes jsonb,
  undone boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists activity_log_created_idx on public.activity_log(created_at desc);

-- ---------- Orders & invoices ----------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  invoice_no bigint generated always as identity unique,
  customer_name text not null,
  customer_phone text,
  status text not null default 'unpaid' check (status in ('paid','unpaid','partial','cancelled')),
  subtotal numeric(12,2) not null default 0,
  discount numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  paid_amount numeric(12,2) not null default 0,
  notes text,
  share_key text not null default encode(extensions.gen_random_bytes(12), 'hex'),
  created_by uuid references public.app_users(id) on delete set null default public.app_current_user_id(),
  created_by_name text default public.app_current_username(),
  created_at timestamptz not null default now()
);
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  part_id uuid references public.parts(id) on delete set null,
  car_id uuid references public.cars(id) on delete set null,
  part_name text not null,
  part_number text,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null,
  wholesale_price numeric(12,2) not null
);
create index if not exists order_items_order_idx on public.order_items(order_id);
alter table public.sales add column if not exists order_id uuid references public.orders(id) on delete cascade;

create or replace function public.order_status(p_total numeric, p_paid numeric) returns text
language sql immutable as $$
  select case when p_paid >= p_total then 'paid' when p_paid <= 0 then 'unpaid' else 'partial' end
$$;

-- Decrement stock and write sales rows for an order (shared by create/reactivate).
create or replace function public.apply_order_stock(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare it public.order_items; v_part public.parts;
begin
  for it in select * from public.order_items where order_id = p_order loop
    if it.part_id is null then continue; end if;
    select * into v_part from public.parts where id = it.part_id for update;
    if not found then continue; end if;
    if v_part.stock_quantity < it.quantity then
      raise exception 'الكمية المتوفرة من "%" غير كافية (المتوفر %)', v_part.part_name, v_part.stock_quantity;
    end if;
    update public.parts set stock_quantity = stock_quantity - it.quantity where id = it.part_id;
    insert into public.sales(part_id, car_id, quantity_sold, wholesale_price_at_sale, selling_price, total_profit, notes, order_id)
    values (it.part_id, it.car_id, it.quantity, it.wholesale_price, it.unit_price, (it.unit_price - it.wholesale_price) * it.quantity, null, p_order);
  end loop;
end $$;

-- p_items: [{ "part_id": uuid, "car_id": uuid|null, "quantity": int, "unit_price": numeric }]
create or replace function public.create_order(p_customer_name text, p_customer_phone text, p_items jsonb, p_paid_amount numeric, p_discount numeric default 0, p_notes text default null) returns public.orders
language plpgsql security definer set search_path = public as $$
declare v public.orders; it jsonb; v_part public.parts; v_sub numeric := 0; v_total numeric;
begin
  if not public.app_is_authorized() then raise exception 'سجّل دخول أولاً'; end if;
  if coalesce(trim(p_customer_name), '') = '' then raise exception 'اكتب اسم الزبون'; end if;
  if jsonb_array_length(coalesce(p_items, '[]'::jsonb)) = 0 then raise exception 'الفاتورة فارغة'; end if;
  insert into public.orders(customer_name, customer_phone, notes) values (trim(p_customer_name), nullif(trim(p_customer_phone), ''), p_notes) returning * into v;
  for it in select * from jsonb_array_elements(p_items) loop
    select * into v_part from public.parts where id = (it->>'part_id')::uuid;
    if not found then raise exception 'القطعة غير موجودة'; end if;
    if (it->>'quantity')::int <= 0 then raise exception 'الكمية غير صالحة'; end if;
    insert into public.order_items(order_id, part_id, car_id, part_name, part_number, quantity, unit_price, wholesale_price)
    values (v.id, v_part.id, nullif(it->>'car_id', '')::uuid, v_part.part_name, v_part.part_number, (it->>'quantity')::int, (it->>'unit_price')::numeric, v_part.wholesale_price);
    v_sub := v_sub + (it->>'quantity')::int * (it->>'unit_price')::numeric;
  end loop;
  perform public.apply_order_stock(v.id);
  v_total := greatest(v_sub - coalesce(p_discount, 0), 0);
  update public.orders set subtotal = v_sub, discount = coalesce(p_discount, 0), total = v_total,
    paid_amount = least(greatest(coalesce(p_paid_amount, 0), 0), v_total),
    status = public.order_status(v_total, least(greatest(coalesce(p_paid_amount, 0), 0), v_total))
  where id = v.id returning * into v;
  return v;
end $$;

create or replace function public.cancel_order(p_id uuid) returns public.orders
language plpgsql security definer set search_path = public as $$
declare v public.orders; it public.order_items;
begin
  if not public.app_is_authorized() then raise exception 'سجّل دخول أولاً'; end if;
  select * into v from public.orders where id = p_id for update;
  if not found then raise exception 'الطلب غير موجود'; end if;
  if v.status = 'cancelled' then return v; end if;
  for it in select * from public.order_items where order_id = p_id loop
    if it.part_id is not null then update public.parts set stock_quantity = stock_quantity + it.quantity where id = it.part_id; end if;
  end loop;
  delete from public.sales where order_id = p_id;
  update public.orders set status = 'cancelled' where id = p_id returning * into v;
  return v;
end $$;

create or replace function public.reactivate_order(p_id uuid) returns public.orders
language plpgsql security definer set search_path = public as $$
declare v public.orders;
begin
  if not public.app_is_authorized() then raise exception 'سجّل دخول أولاً'; end if;
  select * into v from public.orders where id = p_id for update;
  if not found then raise exception 'الطلب غير موجود'; end if;
  if v.status <> 'cancelled' then return v; end if;
  perform public.apply_order_stock(p_id);
  update public.orders set status = public.order_status(total, paid_amount) where id = p_id returning * into v;
  return v;
end $$;

create or replace function public.set_order_payment(p_id uuid, p_paid numeric) returns public.orders
language plpgsql security definer set search_path = public as $$
declare v public.orders;
begin
  if not public.app_is_authorized() then raise exception 'سجّل دخول أولاً'; end if;
  update public.orders set paid_amount = least(greatest(p_paid, 0), total), status = public.order_status(total, least(greatest(p_paid, 0), total))
  where id = p_id and status <> 'cancelled' returning * into v;
  if not found then raise exception 'الطلب غير موجود أو ملغى'; end if;
  return v;
end $$;

-- Public invoice link (sent to the customer on WhatsApp). Needs the secret share key.
create or replace function public.get_public_invoice(p_id uuid, p_key text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'order', to_jsonb(o) - 'share_key' - 'created_by',
    'items', coalesce((select json_agg(json_build_object('part_name', i.part_name, 'part_number', i.part_number, 'quantity', i.quantity, 'unit_price', i.unit_price) order by i.part_name) from public.order_items i where i.order_id = o.id), '[]'::json),
    'shop', coalesce((select value from public.app_settings where key = 'shop'), '{}'::jsonb)
  ) from public.orders o where o.id = p_id and o.share_key = p_key
$$;

-- Keep the old single-sale function working, but only for signed-in users.
create or replace function public.record_sale(p_part_id uuid, p_car_id uuid, p_qty integer, p_price numeric, p_notes text default null)
returns public.sales language plpgsql security definer set search_path = public as $$
declare v_part public.parts; v_sale public.sales;
begin
  if not public.app_is_authorized() then raise exception 'سجّل دخول أولاً'; end if;
  if p_qty <= 0 then raise exception 'الكمية غير صالحة'; end if;
  select * into v_part from public.parts where id = p_part_id for update;
  if not found then raise exception 'القطعة غير موجودة'; end if;
  if v_part.stock_quantity < p_qty then raise exception 'الكمية المتوفرة غير كافية (%)', v_part.stock_quantity; end if;
  update public.parts set stock_quantity = stock_quantity - p_qty where id = p_part_id;
  insert into public.sales(part_id, car_id, quantity_sold, wholesale_price_at_sale, selling_price, total_profit, notes)
  values (p_part_id, p_car_id, p_qty, v_part.wholesale_price, p_price, (p_price - v_part.wholesale_price) * p_qty, p_notes)
  returning * into v_sale;
  return v_sale;
end $$;

-- ---------- Push notifications & settings ----------
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.app_users(id) on delete cascade default public.app_current_user_id(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
insert into public.app_settings(key, value) values
  ('shop', '{"name":"asmar Rover & Jaguar Parts","phone":"","address":"","invoice_note":"شكراً لتعاملكم معنا"}'),
  ('automations', '{"weekly_enabled":true,"weekly_day":6,"weekly_hour":21,"daily_enabled":true,"daily_hour":21,"monthly_enabled":true,"low_stock_push":true,"sale_push":true}')
on conflict (key) do nothing;

-- ---------- Lock every data table behind login ----------
do $$ declare t text; begin
  foreach t in array array['cars','parts','car_parts_compatibility','sales','expenses','car_year_ranges','part_year_ranges',
                           'activity_log','orders','order_items','push_subscriptions','app_settings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('drop policy if exists "open access" on public.%I', t);
    execute format('drop policy if exists "signed in" on public.%I', t);
    execute format('create policy "signed in" on public.%I for all to anon, authenticated using (public.app_is_authorized()) with check (public.app_is_authorized())', t);
  end loop; end $$;

do $$ declare f text; begin
  foreach f in array array[
    'app_needs_setup()', 'app_setup_first_owner(text,text,text)', 'app_login(text,text)', 'app_logout()', 'app_me()',
    'app_list_users()', 'app_save_user(uuid,text,text,text,boolean,text)', 'app_delete_user(uuid)', 'app_change_password(text,text)',
    'app_create_api_key(text)', 'app_list_api_keys()', 'app_delete_api_key(uuid)',
    'create_order(text,text,jsonb,numeric,numeric,text)', 'cancel_order(uuid)', 'reactivate_order(uuid)', 'set_order_payment(uuid,numeric)',
    'get_public_invoice(uuid,text)', 'record_sale(uuid,uuid,integer,numeric,text)'] loop
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
  revoke execute on function public.apply_order_stock(uuid) from public, anon, authenticated;
end $$;
