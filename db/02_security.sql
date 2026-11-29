-- Migration 02: helper functions, triggers, RLS, grants, storage.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin' and p.status = 'active')
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- profile auto-creation: role is ALWAYS customer here
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name) values (new.id, new.email, nullif(new.raw_user_meta_data->>'full_name',''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- block role/status/email changes by non-admins, even if a policy allowed the row update
create or replace function public.guard_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.role is distinct from old.role or new.status is distinct from old.status or new.id is distinct from old.id or new.email is distinct from old.email) and not public.is_admin() and not (auth.uid() is null and session_user in ('postgres','supabase_admin')) then
    raise exception 'not allowed';
  end if;
  new.updated_at = now();
  return new;
end $$;
create trigger guard_profile_trg before update on public.profiles for each row execute function public.guard_profile();

create or replace function public.touch_product() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  if new.status = 'published' and new.published_at is null then new.published_at = now(); end if;
  if new.status = 'published' and new.price is null then raise exception 'published product needs a price'; end if;
  return new;
end $$;
create trigger touch_product_trg before insert or update on public.products for each row execute function public.touch_product();

-- audit trigger for admin-managed tables
create or replace function public.audit_row() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_logs(actor_id, action, table_name, row_id, detail)
  values (auth.uid(), tg_op, tg_table_name, coalesce((case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end)->>'id', (case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end)->>'key'),
          case when tg_op='DELETE' then to_jsonb(old) - 'raw' else null end);
  return coalesce(new, old);
end $$;
do $$ declare t text; begin
  foreach t in array array['products','categories','grades','subjects','units','lessons','bundles','coupons','site_settings','profiles','product_files'] loop
    execute format('create trigger audit_%1$s after insert or update or delete on public.%1$s for each row execute function public.audit_row()', t);
  end loop;
end $$;

-- enable RLS everywhere
do $$ declare t text; begin
  foreach t in array array['profiles','categories','grades','subjects','units','lessons','products','product_files','product_tags','product_tag_relations','related_products','bundles','bundle_items','coupons','carts','cart_items','orders','order_items','payments','entitlements','download_logs','download_grants','wishlist_items','coupon_usage','reviews','site_settings','audit_logs'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- base grants (RLS decides rows). Nothing is granted to anon on sensitive tables.
grant usage on schema public to anon, authenticated;
grant select on public.categories, public.grades, public.subjects, public.units, public.lessons, public.products,
  public.product_tags, public.product_tag_relations, public.related_products, public.bundles, public.bundle_items, public.site_settings to anon, authenticated;
grant select on public.reviews to anon, authenticated;
grant insert, update, delete on public.categories, public.grades, public.subjects, public.units, public.lessons, public.products,
  public.product_tags, public.product_tag_relations, public.related_products, public.bundles, public.bundle_items, public.site_settings, public.coupons, public.product_files to authenticated;
grant select on public.product_files, public.coupons, public.audit_logs, public.payments to authenticated;
grant select, insert, delete on public.cart_items, public.wishlist_items to authenticated;
grant select on public.carts to authenticated;
grant select on public.orders, public.order_items, public.entitlements, public.download_logs, public.coupon_usage to authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;
grant update (role, status) on public.profiles to authenticated;  -- guarded by trigger: admin only
grant insert, update, delete on public.reviews to authenticated;

-- policies: public catalog
create policy cat_read on public.categories for select using (is_active or public.is_admin());
create policy cat_admin on public.categories for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy grade_read on public.grades for select using (is_active or public.is_admin());
create policy grade_admin on public.grades for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy subj_read on public.subjects for select using (is_active or public.is_admin());
create policy subj_admin on public.subjects for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy unit_read on public.units for select using (is_active or public.is_admin());
create policy unit_admin on public.units for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy lesson_read on public.lessons for select using (is_active or public.is_admin());
create policy lesson_admin on public.lessons for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy prod_read on public.products for select using (status in ('published','coming_soon') or public.is_admin());
create policy prod_admin on public.products for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy tag_read on public.product_tags for select using (true);
create policy tag_admin on public.product_tags for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy tagrel_read on public.product_tag_relations for select using (true);
create policy tagrel_admin on public.product_tag_relations for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy rel_read on public.related_products for select using (true);
create policy rel_admin on public.related_products for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy bundle_read on public.bundles for select using ((status = 'published' and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now())) or public.is_admin());
create policy bundle_admin on public.bundles for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy bi_read on public.bundle_items for select using (exists (select 1 from public.bundles b where b.id = bundle_id and (b.status='published' or public.is_admin())));
create policy bi_admin on public.bundle_items for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy settings_read on public.site_settings for select using (key not like 'private.%' or public.is_admin());
create policy settings_admin on public.site_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- admin-only
create policy pf_admin on public.product_files for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy coupons_admin on public.coupons for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy audit_admin on public.audit_logs for select to authenticated using (public.is_admin());
create policy pay_admin on public.payments for select to authenticated using (public.is_admin());

-- own-data policies
create policy prof_read on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy prof_update on public.profiles for update to authenticated using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());
create policy cart_read on public.carts for select to authenticated using (user_id = auth.uid());
create policy ci_read on public.cart_items for select to authenticated using (exists (select 1 from public.carts c where c.id = cart_id and c.user_id = auth.uid()));
create policy ci_ins on public.cart_items for insert to authenticated with check (exists (select 1 from public.carts c where c.id = cart_id and c.user_id = auth.uid()));
create policy ci_del on public.cart_items for delete to authenticated using (exists (select 1 from public.carts c where c.id = cart_id and c.user_id = auth.uid()));
create policy wl_read on public.wishlist_items for select to authenticated using (user_id = auth.uid());
create policy wl_ins on public.wishlist_items for insert to authenticated with check (user_id = auth.uid());
create policy wl_del on public.wishlist_items for delete to authenticated using (user_id = auth.uid());
create policy ord_read on public.orders for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy oi_read on public.order_items for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.is_admin())));
create policy ent_read on public.entitlements for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy dl_read on public.download_logs for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy cu_read on public.coupon_usage for select to authenticated using (public.is_admin());
create policy rev_read on public.reviews for select using (is_approved or user_id = auth.uid() or public.is_admin());
create policy rev_ins on public.reviews for insert to authenticated with check (user_id = auth.uid() and is_approved = false and exists (select 1 from public.entitlements e where e.user_id = auth.uid() and e.product_id = reviews.product_id and e.revoked_at is null));
create policy rev_upd on public.reviews for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy rev_del on public.reviews for delete to authenticated using (user_id = auth.uid() or public.is_admin());
-- download_grants: no policy => no direct access for clients (RPC and storage policy only)

-- storage
insert into storage.buckets (id, name, public, file_size_limit) values
  ('public-assets', 'public-assets', true, 5242880),
  ('product-files', 'product-files', false, 52428800)
on conflict (id) do nothing;

create policy "public assets read" on storage.objects for select using (bucket_id = 'public-assets');
create policy "public assets admin write" on storage.objects for insert to authenticated with check (bucket_id = 'public-assets' and public.is_admin());
create policy "public assets admin update" on storage.objects for update to authenticated using (bucket_id = 'public-assets' and public.is_admin());
create policy "public assets admin delete" on storage.objects for delete to authenticated using (bucket_id = 'public-assets' and public.is_admin());
create policy "product files admin all" on storage.objects for all to authenticated using (bucket_id = 'product-files' and public.is_admin()) with check (bucket_id = 'product-files' and public.is_admin());
-- customers can read an original ONLY while a short-lived grant created by request_download() exists
create or replace function public.has_download_grant(p_path text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.download_grants g where g.user_id = auth.uid() and g.storage_path = p_path and g.expires_at > now())
$$;
revoke all on function public.has_download_grant(text) from public;
grant execute on function public.has_download_grant(text) to authenticated;
create policy "product files granted read" on storage.objects for select to authenticated using (bucket_id = 'product-files' and public.has_download_grant(name));
