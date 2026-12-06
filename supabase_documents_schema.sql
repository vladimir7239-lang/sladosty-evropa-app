-- Таблица для облачной синхронизации вкладки "Документы" (реестр компаний, счетов, накладных и реквизитов ИП)

create table if not exists public.company_documents (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at bigint not null default 0
);

alter table public.company_documents enable row level security;

drop policy if exists "Auth only on company_documents" on public.company_documents;
create policy "Auth only on company_documents"
  on public.company_documents for all
  to authenticated
  using (true)
  with check (true);
