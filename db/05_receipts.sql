-- customer payment receipts (manual transfer proof)
alter table public.orders add column if not exists receipt_path text;
alter table public.orders add column if not exists receipt_at timestamptz;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('receipts', 'receipts', false, 5242880, array['image/png','image/jpeg','image/webp','application/pdf'])
  on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "receipts owner insert" on storage.objects;
drop policy if exists "receipts owner read" on storage.objects;
drop policy if exists "receipts admin all" on storage.objects;
create policy "receipts owner insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "receipts owner read" on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "receipts admin all" on storage.objects for all to authenticated
  using (bucket_id = 'receipts' and public.is_admin()) with check (bucket_id = 'receipts' and public.is_admin());
create or replace function public.attach_receipt(p_order uuid, p_path text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'auth_required'; end if;
  if split_part(p_path, '/', 1) <> uid::text then raise exception 'forbidden'; end if;
  if not exists (select 1 from storage.objects where bucket_id = 'receipts' and name = p_path) then raise exception 'file_missing'; end if;
  update public.orders set receipt_path = p_path, receipt_at = now() where id = p_order and user_id = uid and status = 'pending';
  if not found then raise exception 'order_not_pending'; end if;
end $$;
revoke all on function public.attach_receipt(uuid, text) from public; grant execute on function public.attach_receipt(uuid, text) to authenticated;
