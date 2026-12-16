-- Выполните этот SQL-код в Supabase -> SQL Editor -> New query

create table if not exists public.gift_orders (
  id text primary key,
  phone text not null default '',
  order_type text not null default '',
  gift_name text not null default '',
  qty integer not null default 1,
  price integer not null default 0,
  total integer not null default 0,
  boxes integer not null default 0,
  photo_url text not null default '',
  items jsonb not null default '[]'::jsonb,
  delivery_date text not null default '',
  warehouse text not null default '',
  status text not null default 'Принят',
  comment text not null default '',
  created_at bigint not null default 0
);

alter table public.gift_orders
  add column if not exists boxes integer not null default 0;

alter table public.gift_orders
  add column if not exists photo_url text not null default '';

create table if not exists public.gift_catalog (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at bigint not null default 0
);

alter table public.gift_orders enable row level security;
alter table public.gift_catalog enable row level security;

drop policy if exists "Allow all on gift_orders" on public.gift_orders;
create policy "Allow all on gift_orders"
  on public.gift_orders
  for all
  using (true)
  with check (true);

drop policy if exists "Allow all on gift_catalog" on public.gift_catalog;
create policy "Allow all on gift_catalog"
  on public.gift_catalog
  for all
  using (true)
  with check (true);


-- Trigger GitHub Pages re-deploy
