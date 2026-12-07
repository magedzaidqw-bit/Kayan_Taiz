-- تجديد عقد: أرشفة العقد المنتهي وحفظ العقد الجديد في عملية واحدة — تنجح كلها أو لا يُحفظ شيء
-- SECURITY INVOKER: تسري سياسات المالك فقط (owner-only RLS)
create or replace function public.renew_lease(p_apt_id text, p_hist jsonb, p_lease jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
begin
  if p_apt_id is null or p_hist is null or p_lease is null or coalesce(p_hist->>'record_id','') = '' then
    raise exception 'بيانات التجديد ناقصة';
  end if;

  insert into history (record_id, apt_id, tenant_name, tenant_id, tenant_id_type, tenant_phone,
    nationality, companions, deposit, start_date, end_date, duration, price, reason, notes,
    contract_num, elec_meter_in, water_meter_in, elec_meter_out, water_meter_out,
    tenant_rating, rating_note, ended_at, is_renewal, elec_price, water_price, elec_amount, water_amount)
  values (p_hist->>'record_id', p_apt_id, p_hist->>'tenant_name', p_hist->>'tenant_id',
    coalesce(p_hist->>'tenant_id_type','بطاقة شخصية'), p_hist->>'tenant_phone', p_hist->>'nationality',
    coalesce((p_hist->>'companions')::int,0), coalesce((p_hist->>'deposit')::numeric,300),
    (p_hist->>'start_date')::date, (p_hist->>'end_date')::date, p_hist->>'duration',
    (p_hist->>'price')::numeric, p_hist->>'reason', p_hist->>'notes',
    (p_hist->>'contract_num')::int, p_hist->>'elec_meter_in', p_hist->>'water_meter_in',
    p_hist->>'elec_meter_out', p_hist->>'water_meter_out',
    coalesce(p_hist->>'tenant_rating','ok'), p_hist->>'rating_note',
    coalesce((p_hist->>'ended_at')::timestamptz, now()), coalesce((p_hist->>'is_renewal')::boolean,false),
    (p_hist->>'elec_price')::numeric, (p_hist->>'water_price')::numeric,
    (p_hist->>'elec_amount')::numeric, (p_hist->>'water_amount')::numeric)
  on conflict (record_id) do update set
    price = excluded.price, reason = excluded.reason, ended_at = excluded.ended_at,
    elec_meter_out = excluded.elec_meter_out, water_meter_out = excluded.water_meter_out,
    elec_price = excluded.elec_price, water_price = excluded.water_price,
    elec_amount = excluded.elec_amount, water_amount = excluded.water_amount;

  insert into leases (apt_id, tenant_name, tenant_id, tenant_id_type, tenant_phone, nationality,
    companions, deposit, start_date, end_date, duration, price, notes, contract_num, rented_at,
    elec_meter_in, water_meter_in, tenant_rating, rating_note, is_renewal)
  values (p_apt_id, p_lease->>'tenant_name', p_lease->>'tenant_id',
    coalesce(p_lease->>'tenant_id_type','بطاقة شخصية'), p_lease->>'tenant_phone', p_lease->>'nationality',
    coalesce((p_lease->>'companions')::int,0), coalesce((p_lease->>'deposit')::numeric,300),
    (p_lease->>'start_date')::date, (p_lease->>'end_date')::date, p_lease->>'duration',
    (p_lease->>'price')::numeric, p_lease->>'notes', (p_lease->>'contract_num')::int,
    coalesce((p_lease->>'rented_at')::timestamptz, now()),
    p_lease->>'elec_meter_in', p_lease->>'water_meter_in',
    coalesce(p_lease->>'tenant_rating','ok'), p_lease->>'rating_note',
    coalesce((p_lease->>'is_renewal')::boolean,true))
  on conflict (apt_id) do update set
    tenant_name = excluded.tenant_name, tenant_id = excluded.tenant_id, tenant_id_type = excluded.tenant_id_type,
    tenant_phone = excluded.tenant_phone, nationality = excluded.nationality, companions = excluded.companions,
    deposit = excluded.deposit, start_date = excluded.start_date, end_date = excluded.end_date,
    duration = excluded.duration, price = excluded.price, notes = excluded.notes,
    contract_num = excluded.contract_num, rented_at = excluded.rented_at,
    elec_meter_in = excluded.elec_meter_in, water_meter_in = excluded.water_meter_in,
    tenant_rating = excluded.tenant_rating, rating_note = excluded.rating_note, is_renewal = excluded.is_renewal;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.renew_lease(text, jsonb, jsonb) from public, anon;
grant execute on function public.renew_lease(text, jsonb, jsonb) to authenticated;
