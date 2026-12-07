-- مخطط قاعدة بيانات كيان (Supabase: kayan-taiz) كما كان في 3 ديسمبر 2026.
-- هيكل وصلاحيات فقط: لا بيانات ولا مفاتيح. ليس نسخة احتياطية.
-- للبناء على مشروع Supabase جديد وفارغ فقط. لا تشغله على مشروع قائم.
-- بعده: أنشئ حساب المالك ثم أضف له صفاً في profiles بدور 'owner'.
-- حدّث هذا الملف عند أي تغيير في القاعدة.

create table public.activity_log (
  id uuid default gen_random_uuid() not null,
  user_email text,
  action text,
  details text,
  created_at timestamp with time zone default now()
);

create table public.expenses (
  id text not null,
  date date not null,
  amount numeric not null,
  currency text default 'SAR'::text not null,
  note text,
  created_at timestamp with time zone default now()
);

create table public.extra_income (
  id text not null,
  date date not null,
  amount numeric not null,
  currency text default 'SAR'::text not null,
  note text,
  created_at timestamp with time zone default now()
);

create table public.history (
  id uuid default gen_random_uuid() not null,
  record_id text not null,
  apt_id text not null,
  apt_number text,
  tenant_name text,
  tenant_id text,
  tenant_id_type text default 'بطاقة شخصية'::text,
  tenant_phone text,
  nationality text,
  companions integer default 0,
  deposit numeric default 300,
  start_date date,
  end_date date,
  duration text,
  price numeric,
  reason text,
  notes text,
  contract_num integer,
  elec_meter_in text,
  water_meter_in text,
  elec_meter_out text,
  water_meter_out text,
  tenant_rating text default 'ok'::text,
  rating_note text,
  created_at timestamp with time zone default now(),
  ended_at timestamp with time zone,
  is_renewal boolean default false,
  elec_price numeric,
  water_price numeric,
  elec_amount numeric,
  water_amount numeric
);

create table public.leases (
  id uuid default gen_random_uuid() not null,
  apt_id text not null,
  tenant_name text,
  tenant_id text,
  tenant_id_type text default 'بطاقة شخصية'::text,
  tenant_phone text,
  nationality text,
  companions integer default 0,
  deposit numeric default 300,
  start_date date,
  end_date date,
  duration text,
  price numeric,
  notes text,
  contract_num integer,
  rented_at timestamp with time zone default now(),
  elec_meter_in text,
  water_meter_in text,
  tenant_rating text default 'ok'::text,
  rating_note text,
  created_at timestamp with time zone default now(),
  is_renewal boolean default false
);

create table public.meter_readings (
  id uuid default gen_random_uuid() not null,
  apt_id text not null,
  year integer,
  month integer,
  elec_prev numeric,
  elec_curr numeric,
  water_prev numeric,
  water_curr numeric,
  created_at timestamp with time zone default now(),
  elec_reading numeric,
  water_reading numeric,
  recorded_at timestamp with time zone default now()
);

create table public.month_closures (
  id text not null,
  from_date date not null,
  to_date date not null,
  total_rent numeric not null,
  total_exp_sar numeric default 0 not null,
  total_exp_yer numeric default 0 not null,
  exchange_rate numeric default 0,
  salaries numeric default 0 not null,
  net_profit numeric not null,
  closed_at timestamp with time zone default now(),
  total_inc_sar numeric default 0,
  total_inc_yer numeric default 0
);

create table public.payments (
  id uuid default gen_random_uuid() not null,
  apt_id text not null,
  year integer,
  month integer,
  amount numeric,
  paid_at timestamp with time zone,
  notes text,
  created_at timestamp with time zone default now(),
  paid boolean default false,
  paid_date timestamp with time zone,
  lease_start text default ''::text
);

create table public.profiles (
  id uuid not null,
  email text,
  role text default 'employee'::text,
  full_name text,
  created_at timestamp with time zone default now()
);

alter table public.activity_log add constraint activity_log_pkey PRIMARY KEY (id);
alter table public.expenses add constraint expenses_pkey PRIMARY KEY (id);
alter table public.extra_income add constraint extra_income_pkey PRIMARY KEY (id);
alter table public.history add constraint history_pkey PRIMARY KEY (id);
alter table public.history add constraint history_record_id_key UNIQUE (record_id);
alter table public.leases add constraint leases_apt_id_key UNIQUE (apt_id);
alter table public.leases add constraint leases_pkey PRIMARY KEY (id);
alter table public.meter_readings add constraint meter_readings_apt_id_year_month_key UNIQUE (apt_id, year, month);
alter table public.meter_readings add constraint meter_readings_pkey PRIMARY KEY (id);
alter table public.month_closures add constraint month_closures_pkey PRIMARY KEY (id);
alter table public.payments add constraint payments_pkey PRIMARY KEY (id);
alter table public.payments add constraint payments_unique_lease UNIQUE (apt_id, lease_start, year, month);
alter table public.profiles add constraint profiles_pkey PRIMARY KEY (id);
alter table public.profiles add constraint profiles_role_check CHECK ((role = ANY (ARRAY['owner'::text, 'employee'::text])));
alter table public.profiles add constraint profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.activity_log enable row level security;
alter table public.expenses enable row level security;
alter table public.extra_income enable row level security;
alter table public.history enable row level security;
alter table public.leases enable row level security;
alter table public.meter_readings enable row level security;
alter table public.month_closures enable row level security;
alter table public.payments enable row level security;
alter table public.profiles enable row level security;

create policy owner_all_activity on public.activity_log for all to public
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'owner'));
create policy owner_all_expenses on public.expenses for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'owner'))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'owner'));
create policy owner_all_extra_income on public.extra_income for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'owner'))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'owner'));
create policy owner_all_history on public.history for all to public
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'owner'));
create policy owner_all_leases on public.leases for all to public
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'owner'));
create policy owner_all_meter on public.meter_readings for all to public
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'owner'));
create policy owner_all_month_closures on public.month_closures for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'owner'))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'owner'));
create policy owner_all_payments on public.payments for all to public
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'owner'));
create policy profiles_read on public.profiles for select to public using (auth.uid() = id);

-- بعد هذا الملف: طبّق ملفات supabase/migrations/ بالترتيب (الدوال vacate_lease وrenew_lease وtransfer_lease، ثم قيود الحماية).
