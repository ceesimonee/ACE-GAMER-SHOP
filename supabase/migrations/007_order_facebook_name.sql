-- Store the buyer's Facebook display name separately from their profile URL.
alter table public.orders add column if not exists facebook_name text;
