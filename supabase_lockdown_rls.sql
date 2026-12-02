-- Выполните этот SQL в Supabase ТОЛЬКО перед удалением старого сайта на Netlify!
-- После выполнения база данных будет принимать запросы ТОЛЬКО от вошедших по паролю пользователей (authenticated),
-- а любой анонимный доступ по ключу из исходного кода будет полностью заблокирован.

drop policy if exists "Allow all on kassa_entries" on public.kassa_entries;
create policy "Auth only on kassa_entries"
  on public.kassa_entries for all
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Allow all on kassa_settings" on public.kassa_settings;
create policy "Auth only on kassa_settings"
  on public.kassa_settings for all
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Allow all on gift_orders" on public.gift_orders;
create policy "Auth only on gift_orders"
  on public.gift_orders for all
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Allow all on gift_catalog" on public.gift_catalog;
create policy "Auth only on gift_catalog"
  on public.gift_catalog for all
  to authenticated
  using (true)
  with check (true);
