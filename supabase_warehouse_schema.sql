-- Таблицы для облачной синхронизации вкладки "Склад" (будет подключено при выводе на сайт)

create table if not exists public.warehouse_entries (
  id text primary key,
  type text not null default 'in',
  date text not null,
  supplier text not null default '',
  name text not null,
  boxes numeric not null default 0,
  per_box numeric not null default 0,
  price numeric not null default 0,
  total numeric not null default 0,
  expense numeric not null default 0,
  comment text not null default '',
  created_at bigint not null default 0
);

create table if not exists public.warehouse_products (
  id text primary key,
  data jsonb not null default '[]'::jsonb,
  updated_at bigint not null default 0
);

alter table public.warehouse_entries enable row level security;
alter table public.warehouse_products enable row level security;

drop policy if exists "Auth only on warehouse_entries" on public.warehouse_entries;
create policy "Auth only on warehouse_entries"
  on public.warehouse_entries for all
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Auth only on warehouse_products" on public.warehouse_products;
create policy "Auth only on warehouse_products"
  on public.warehouse_products for all
  to authenticated
  using (true)
  with check (true);
