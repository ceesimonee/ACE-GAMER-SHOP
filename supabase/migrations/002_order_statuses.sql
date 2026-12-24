alter table public.orders alter column status set default 'pending';
update public.orders set status = 'pending' where status = 'new';
