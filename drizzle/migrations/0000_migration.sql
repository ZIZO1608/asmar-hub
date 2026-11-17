create table public.cars (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  brand text not null check (brand in ('Land Rover','Jaguar')),
  model_years text,
  image_url text,
  created_at timestamptz not null default now()
);
create table public.parts (
  id uuid primary key default gen_random_uuid(),
  part_name text not null,
  part_number text not null,
  category text not null,
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  wholesale_price numeric(12,2) not null default 0,
  min_stock_alert integer not null default 2,
  created_at timestamptz not null default now()
);
create table public.car_parts_compatibility (
  car_id uuid not null references public.cars(id) on delete cascade,
  part_id uuid not null references public.parts(id) on delete cascade,
  primary key (car_id, part_id)
);
create table public.sales (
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
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  expense_type text not null check (expense_type in ('invoice','tax','shop_rent','warehouse_rent','other')),
  title text not null,
  amount numeric(12,2) not null,
  expense_date date not null default current_date,
  notes text
);
do $$ declare t text; begin
  foreach t in array array['cars','parts','car_parts_compatibility','sales','expenses'] loop
    execute format('grant select, insert, update, delete on public.%I to anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "open access" on public.%I for all to anon, authenticated using (true) with check (true)', t);
  end loop; end $$;

create or replace function public.record_sale(p_part_id uuid, p_car_id uuid, p_qty integer, p_price numeric, p_notes text default null)
returns public.sales language plpgsql security definer set search_path = public as $$
declare v_part public.parts; v_sale public.sales;
begin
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
grant execute on function public.record_sale(uuid, uuid, integer, numeric, text) to anon, authenticated;

-- seed
insert into public.cars(id,name,brand,model_years) values
('00000000-0000-0000-0000-000000000001','Range Rover Vogue','Land Rover','2013-2024'),
('00000000-0000-0000-0000-000000000002','Range Rover Sport','Land Rover','2014-2024'),
('00000000-0000-0000-0000-000000000003','Defender','Land Rover','2020-2024'),
('00000000-0000-0000-0000-000000000004','Range Rover Evoque','Land Rover','2012-2024'),
('00000000-0000-0000-0000-000000000005','Jaguar F-Pace','Jaguar','2016-2024'),
('00000000-0000-0000-0000-000000000006','Jaguar XF','Jaguar','2015-2024');

insert into public.parts(id,part_name,part_number,category,stock_quantity,wholesale_price,min_stock_alert) values
('10000000-0000-0000-0000-000000000001','فلتر زيت أصلي','LR073669','فلاتر',24,18,5),
('10000000-0000-0000-0000-000000000002','كوليات فرامل أمامية','LR134696','فرامل',10,95,3),
('10000000-0000-0000-0000-000000000003','بواجي (طقم 6)','LR032080','كهرباء',8,120,2),
('10000000-0000-0000-0000-000000000004','مساعد هيدروليك أمامي','LR087081','دوزان',4,650,2),
('10000000-0000-0000-0000-000000000005','فلتر هواء محرك','LR027408','فلاتر',15,35,4),
('10000000-0000-0000-0000-000000000006','كمبروسر تعليق هوائي','LR061663','دوزان',2,1400,1),
('10000000-0000-0000-0000-000000000007','فلتر مكيف','LR056006','فلاتر',20,22,5),
('10000000-0000-0000-0000-000000000008','مضخة مياه','LR097165','محرك',3,280,2),
('10000000-0000-0000-0000-000000000009','كوليات فرامل خلفية','T4N1478','فرامل',7,80,3),
('10000000-0000-0000-0000-000000000010','حساس أكسجين','J9C1093','كهرباء',5,160,2),
('10000000-0000-0000-0000-000000000011','مرآة جانبية يمين','LR139521','بودي',2,520,1),
('10000000-0000-0000-0000-000000000012','بطارية 90 أمبير','LR133240','كهرباء',6,210,2),
('10000000-0000-0000-0000-000000000013','قشاط محرك','LR074442','محرك',9,45,3),
('10000000-0000-0000-0000-000000000014','ضوء أمامي LED','J9C2304','بودي',1,890,1),
('10000000-0000-0000-0000-000000000015','بلف ترموستات','LR121264','محرك',0,75,2);

insert into public.car_parts_compatibility(car_id,part_id) values
('00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000005','10000000-0000-0000-0000-000000000001'),
('00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000002'),('00000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002'),
('00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000003'),('00000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000003'),('00000000-0000-0000-0000-000000000005','10000000-0000-0000-0000-000000000003'),('00000000-0000-0000-0000-000000000006','10000000-0000-0000-0000-000000000003'),
('00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000004'),('00000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000004'),
('00000000-0000-0000-0000-000000000004','10000000-0000-0000-0000-000000000005'),('00000000-0000-0000-0000-000000000006','10000000-0000-0000-0000-000000000005'),
('00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000006'),
('00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000007'),('00000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000007'),('00000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000007'),('00000000-0000-0000-0000-000000000004','10000000-0000-0000-0000-000000000007'),
('00000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000008'),('00000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000008'),
('00000000-0000-0000-0000-000000000005','10000000-0000-0000-0000-000000000009'),('00000000-0000-0000-0000-000000000006','10000000-0000-0000-0000-000000000009'),
('00000000-0000-0000-0000-000000000005','10000000-0000-0000-0000-000000000010'),('00000000-0000-0000-0000-000000000006','10000000-0000-0000-0000-000000000010'),
('00000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000011'),
('00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000012'),('00000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000012'),('00000000-0000-0000-0000-000000000004','10000000-0000-0000-0000-000000000012'),
('00000000-0000-0000-0000-000000000004','10000000-0000-0000-0000-000000000013'),('00000000-0000-0000-0000-000000000005','10000000-0000-0000-0000-000000000013'),
('00000000-0000-0000-0000-000000000006','10000000-0000-0000-0000-000000000014'),
('00000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000015'),('00000000-0000-0000-0000-000000000004','10000000-0000-0000-0000-000000000015');

insert into public.sales(part_id,car_id,quantity_sold,wholesale_price_at_sale,selling_price,total_profit,sale_date) values
('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001',3,18,30,36,now()-interval '2 days'),
('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000002',2,95,150,110,now()-interval '4 days'),
('10000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000001',1,650,900,250,now()-interval '6 days'),
('10000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000005',2,120,185,130,now()-interval '1 day'),
('10000000-0000-0000-0000-000000000006','00000000-0000-0000-0000-000000000001',1,1400,1950,550,now()-interval '9 days'),
('10000000-0000-0000-0000-000000000009','00000000-0000-0000-0000-000000000006',2,80,125,90,now()-interval '3 days'),
('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000003',4,18,28,40,now()-interval '35 days'),
('10000000-0000-0000-0000-000000000012','00000000-0000-0000-0000-000000000004',2,210,300,180,now()-interval '40 days'),
('10000000-0000-0000-0000-000000000014','00000000-0000-0000-0000-000000000006',1,890,1250,360,now()-interval '38 days');

insert into public.expenses(expense_type,title,amount,expense_date) values
('shop_rent','إيجار المحل',800,current_date - 3),
('warehouse_rent','إيجار المستودع الرئيسي',500,current_date - 3),
('invoice','فاتورة كهرباء',120,current_date - 5),
('invoice','فاتورة إنترنت',40,current_date - 5),
('tax','رسوم مالية شهرية',150,current_date - 7),
('shop_rent','إيجار المحل',800,current_date - 33),
('warehouse_rent','إيجار المستودع الرئيسي',500,current_date - 33),
('invoice','فاتورة كهرباء',110,current_date - 36);