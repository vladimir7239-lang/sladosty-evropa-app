-- Бакет Supabase Storage для фото товаров склада (публичное чтение для =IMAGE() в Google Таблице, запись только для авторизованных)

insert into storage.buckets (id, name, public)
values ('product-photos', 'product-photos', true)
on conflict (id) do update set public = true;

drop policy if exists "Public read product-photos" on storage.objects;
create policy "Public read product-photos"
  on storage.objects for select
  to public
  using (bucket_id = 'product-photos');

drop policy if exists "Auth insert product-photos" on storage.objects;
create policy "Auth insert product-photos"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'product-photos');

drop policy if exists "Auth update product-photos" on storage.objects;
create policy "Auth update product-photos"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'product-photos')
  with check (bucket_id = 'product-photos');

drop policy if exists "Auth delete product-photos" on storage.objects;
create policy "Auth delete product-photos"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'product-photos');
