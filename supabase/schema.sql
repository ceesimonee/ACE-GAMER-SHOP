create extension if not exists pgcrypto;

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  size_gb numeric(10,2) not null check (size_gb > 0),
  category text not null default 'Action / Adventure',
  tier text not null default 'medium' check (tier in ('light','medium','high')),
  tags text[] not null default '{}',
  is_new boolean not null default false,
  is_popular boolean not null default false,
  is_hv boolean not null default false,
  image_url text,
  landscape_image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.drive_tiers (
  id uuid primary key default gen_random_uuid(), label text not null unique,
  total_gb integer not null check (total_gb > 0), usable_gb numeric(10,2) not null check (usable_gb > 0),
  price numeric(10,2) not null default 0 check (price >= 0), enabled boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.addons (
  id uuid primary key default gen_random_uuid(), name text not null unique,
  price numeric(10,2) not null default 0 check (price >= 0), stock integer,
  enabled boolean not null default true, created_at timestamptz not null default now()
);
create table if not exists public.shipping_methods (
  id uuid primary key default gen_random_uuid(), name text not null unique,
  enabled boolean not null default true, created_at timestamptz not null default now()
);
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  customer_name text not null, contact_number text not null, address text not null,
  barangay text not null, landmark text, facebook_profile_url text,
  drive_tier_id uuid references public.drive_tiers(id) on delete set null,
  drive_label text not null, drive_usable_gb numeric(10,2) not null,
  shipping_method text not null, payment_method text not null,
  total numeric(10,2) not null check (total >= 0), status text not null default 'pending',
  created_at timestamptz not null default now()
);
create index if not exists orders_created_at_idx on public.orders (created_at desc);
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id) on delete cascade,
  item_type text not null check (item_type in ('game','addon')),
  item_id uuid, item_name text not null, quantity integer not null default 1 check (quantity > 0),
  size_gb numeric(10,2) not null default 0, unit_price numeric(10,2) not null default 0
);

alter table public.games enable row level security;
alter table public.drive_tiers enable row level security;
alter table public.addons enable row level security;
alter table public.shipping_methods enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

drop policy if exists "Public reads games" on public.games;
create policy "Public reads games" on public.games for select to anon, authenticated using (true);
drop policy if exists "Public reads enabled drives" on public.drive_tiers;
create policy "Public reads enabled drives" on public.drive_tiers for select to anon, authenticated using (enabled);
drop policy if exists "Public reads enabled addons" on public.addons;
create policy "Public reads enabled addons" on public.addons for select to anon, authenticated using (enabled);
drop policy if exists "Public reads enabled shipping" on public.shipping_methods;
create policy "Public reads enabled shipping" on public.shipping_methods for select to anon, authenticated using (enabled);

-- Orders and order_items intentionally have no anon policies. Express uses the service-role key
-- only after validating a request; do not add public select/insert policies to these tables.

insert into public.drive_tiers(label,total_gb,usable_gb,price) values
('500GB',500,460,0),('1TB',1000,925,0),('2TB',2000,1855,0),('4TB',4000,3620,0),
('6TB',6000,5440,0),('8TB',8000,7240,0),('10TB',10000,9100,0)
on conflict(label) do nothing;
insert into public.addons(name,price,stock) values
('Retro Console',0,null),('DS4 Controller',0,0),('USB Type-C Adapter/Cable',0,null)
on conflict(name) do nothing;
insert into public.shipping_methods(name) values('Lalamove'),('J&T Express'),('LBC'),('Store Pickup')
on conflict(name) do nothing;

-- Optional sample catalog entries. Replace these or import the shop's authorized catalog.
insert into public.games(name,size_gb,category,tier,tags,is_new,is_hv) values
('Sample Adventure',42.5,'Action / Adventure','medium',array['story','single player'],false,false),
('Sample Racer',28,'Racing','light',array['racing','controller'],true,false),
('Sample HV Title',65,'HV Games','high',array['hypervisor'],false,true)
on conflict do nothing;
