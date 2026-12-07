-- قيود حماية للبيانات الجديدة. NOT VALID: لا تفحص الصفوف القديمة، وتُفحص كل كتابة جديدة أو تعديل.
-- (لا قيد تقاطع فترات: البيانات القديمة فيها نقل وإخلاء مبكر مشروع. ولا قيد تفرّد على history:
--  التجديد يحمل رقم العقد الأصلي فيتكرر مشروعاً هناك.)
alter table public.leases  add constraint leases_dates_chk  check (end_date >= start_date) not valid;
alter table public.history add constraint history_dates_chk check (end_date >= start_date) not valid;
alter table public.leases  add constraint leases_price_chk  check (price > 0) not valid;
alter table public.history add constraint history_price_chk check (price > 0) not valid;
alter table public.leases  add constraint leases_apt_chk    check (apt_id ~ '^[1-7]$') not valid;
alter table public.history add constraint history_apt_chk   check (apt_id ~ '^[1-7]$') not valid;
-- رقم عقد فريد بين العقود القائمة من 104 فما فوق (الأرقام 97 و99-103 مكررة تاريخياً فتُستثنى)
create unique index leases_contract_num_uniq on public.leases (contract_num) where contract_num > 103;
