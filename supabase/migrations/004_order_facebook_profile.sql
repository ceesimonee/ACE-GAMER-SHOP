alter table public.orders
  add column if not exists facebook_profile_url text;
