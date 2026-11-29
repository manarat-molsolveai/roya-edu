-- Migration 03: server-side business logic (prices, coupons, orders, entitlements, downloads, stats, search).

create or replace function public.ensure_cart() returns uuid
language plpgsql security definer set search_path = public as $$
declare c uuid;
begin
  if auth.uid() is null then raise exception 'auth_required'; end if;
  insert into public.carts(user_id) values (auth.uid()) on conflict (user_id) do update set updated_at = now() returning id into c;
  return c;
end $$;
revoke all on function public.ensure_cart() from public; grant execute on function public.ensure_cart() to authenticated;

-- single source of truth for prices: never trusts the browser
create or replace function public.compute_cart(p_user uuid, p_coupon text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  items jsonb := '[]'; sub numeric := 0; disc numeric := 0; r record; cp public.coupons%rowtype; elig numeric := 0; cerr text; used int; used_u int;
begin
  for r in
    select 'product' as kind, p.id, p.name_ar as name, coalesce(p.sale_price, p.price) as price, p.category_id, (p.status = 'published' and p.price is not null) as ok
      from public.cart_items ci join public.carts c on c.id = ci.cart_id join public.products p on p.id = ci.product_id where c.user_id = p_user
    union all
    select 'bundle', b.id, b.name_ar, b.price, null::uuid, (b.status = 'published' and b.price is not null and (b.starts_at is null or b.starts_at <= now()) and (b.ends_at is null or b.ends_at > now()))
      from public.cart_items ci join public.carts c on c.id = ci.cart_id join public.bundles b on b.id = ci.bundle_id where c.user_id = p_user
  loop
    if not r.ok then raise exception 'unavailable:%', r.name; end if;
    items := items || jsonb_build_object('kind', r.kind, 'id', r.id, 'name', r.name, 'price', r.price);
    sub := sub + r.price;
  end loop;
  if p_coupon is not null and length(trim(p_coupon)) > 0 then
    select * into cp from public.coupons where code = upper(trim(p_coupon));
    if not found or not cp.is_active then cerr := 'coupon_invalid';
    elsif cp.starts_at is not null and cp.starts_at > now() then cerr := 'coupon_not_started';
    elsif cp.ends_at is not null and cp.ends_at < now() then cerr := 'coupon_expired';
    elsif cp.min_purchase is not null and sub < cp.min_purchase then cerr := 'coupon_min_purchase';
    else
      select count(*) into used from public.coupon_usage where coupon_id = cp.id;
      select count(*) into used_u from public.coupon_usage where coupon_id = cp.id and user_id = p_user;
      if cp.max_uses is not null and used >= cp.max_uses then cerr := 'coupon_exhausted';
      elsif used_u >= cp.per_user_limit then cerr := 'coupon_user_limit';
      else
        if cp.product_ids is null and cp.category_ids is null then elig := sub;
        else
          select coalesce(sum(coalesce(p.sale_price, p.price)), 0) into elig
            from public.cart_items ci join public.carts c on c.id = ci.cart_id join public.products p on p.id = ci.product_id
           where c.user_id = p_user and ((cp.product_ids is not null and p.id = any(cp.product_ids)) or (cp.category_ids is not null and p.category_id = any(cp.category_ids)));
        end if;
        if elig <= 0 then cerr := 'coupon_not_applicable';
        elsif cp.discount_type = 'percent' then disc := round(elig * cp.discount_value / 100, 2);
        else disc := least(cp.discount_value, elig);
        end if;
      end if;
    end if;
  end if;
  return jsonb_build_object('items', items, 'subtotal', sub, 'discount', disc, 'total', greatest(sub - disc, 0), 'currency', 'SAR',
    'coupon_id', case when cerr is null and disc > 0 then cp.id end, 'coupon_code', case when cerr is null and disc > 0 then cp.code end, 'coupon_error', cerr);
end $$;
revoke all on function public.compute_cart(uuid, text) from public;

create or replace function public.preview_cart(p_coupon text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'auth_required'; end if;
  return public.compute_cart(auth.uid(), p_coupon);
end $$;
revoke all on function public.preview_cart(text) from public; grant execute on function public.preview_cart(text) to authenticated;

create or replace function public.create_order(p_coupon text default null, p_note text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); calc jsonb; oid uuid; it jsonb; pending int; owned text;
begin
  if uid is null then raise exception 'auth_required'; end if;
  if not exists (select 1 from public.profiles where id = uid and status = 'active') then raise exception 'account_suspended'; end if;
  select count(*) into pending from public.orders where user_id = uid and status = 'pending' and created_at > now() - interval '1 hour';
  if pending >= 5 then raise exception 'rate_limited'; end if;
  calc := public.compute_cart(uid, p_coupon);
  if jsonb_array_length(calc->'items') = 0 then raise exception 'cart_empty'; end if;
  if calc->>'coupon_error' is not null then raise exception '%', calc->>'coupon_error'; end if;
  select string_agg(p.name_ar, ', ') into owned from public.entitlements e join public.products p on p.id = e.product_id
   where e.user_id = uid and e.revoked_at is null and e.product_id in (select (x->>'id')::uuid from jsonb_array_elements(calc->'items') x where x->>'kind' = 'product');
  if owned is not null then raise exception 'already_owned:%', owned; end if;
  insert into public.orders(user_id, subtotal, discount, total, coupon_id, coupon_code, customer_note)
    values (uid, (calc->>'subtotal')::numeric, (calc->>'discount')::numeric, (calc->>'total')::numeric, nullif(calc->>'coupon_id','')::uuid, calc->>'coupon_code', left(p_note, 500))
    returning id into oid;
  for it in select * from jsonb_array_elements(calc->'items') loop
    insert into public.order_items(order_id, product_id, bundle_id, name_snapshot, unit_price)
      values (oid, case when it->>'kind' = 'product' then (it->>'id')::uuid end, case when it->>'kind' = 'bundle' then (it->>'id')::uuid end, it->>'name', (it->>'price')::numeric);
  end loop;
  if calc->>'coupon_id' is not null then insert into public.coupon_usage(coupon_id, user_id, order_id) values ((calc->>'coupon_id')::uuid, uid, oid); end if;
  delete from public.cart_items where cart_id in (select id from public.carts where user_id = uid);
  return oid;
end $$;
revoke all on function public.create_order(text, text) from public; grant execute on function public.create_order(text, text) to authenticated;

-- payment verification (manual route today; a verified provider webhook would call the same checks)
create or replace function public.admin_confirm_payment(p_order uuid, p_provider text, p_reference text, p_amount numeric, p_currency text default 'SAR') returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders%rowtype;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if coalesce(trim(p_reference), '') = '' then raise exception 'reference_required'; end if;
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'order_not_found'; end if;
  if o.status <> 'pending' then raise exception 'order_not_pending'; end if;
  if p_amount <> o.total then raise exception 'amount_mismatch'; end if;
  if p_currency <> o.currency then raise exception 'currency_mismatch'; end if;
  insert into public.payments(order_id, provider, provider_reference, amount, currency, status, verified_by)
    values (o.id, p_provider, trim(p_reference), p_amount, p_currency, 'succeeded', auth.uid());  -- unique(provider, reference) blocks duplicates
  update public.orders set status = 'paid', payment_status = 'paid', paid_at = now(), payment_method = p_provider where id = o.id;
  insert into public.entitlements(user_id, product_id, order_id)
    select o.user_id, oi.product_id, o.id from public.order_items oi where oi.order_id = o.id and oi.product_id is not null
    on conflict (user_id, product_id) do update set revoked_at = null, order_id = excluded.order_id;
  insert into public.entitlements(user_id, product_id, order_id, source_bundle_id)
    select o.user_id, bi.product_id, o.id, oi.bundle_id from public.order_items oi join public.bundle_items bi on bi.bundle_id = oi.bundle_id where oi.order_id = o.id and oi.bundle_id is not null
    on conflict (user_id, product_id) do update set revoked_at = null, order_id = excluded.order_id;
  insert into public.audit_logs(actor_id, action, table_name, row_id, detail) values (auth.uid(), 'confirm_payment', 'orders', o.id::text, jsonb_build_object('provider', p_provider, 'reference', p_reference, 'amount', p_amount));
end $$;
revoke all on function public.admin_confirm_payment(uuid, text, text, numeric, text) from public; grant execute on function public.admin_confirm_payment(uuid, text, text, numeric, text) to authenticated;

create or replace function public.admin_cancel_order(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update public.orders set status = 'cancelled', payment_status = 'failed' where id = p_order and status = 'pending';
  if not found then raise exception 'order_not_pending'; end if;
  delete from public.coupon_usage where order_id = p_order;
  insert into public.audit_logs(actor_id, action, table_name, row_id) values (auth.uid(), 'cancel_order', 'orders', p_order::text);
end $$;
revoke all on function public.admin_cancel_order(uuid) from public; grant execute on function public.admin_cancel_order(uuid) to authenticated;

create or replace function public.admin_refund_order(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update public.orders set status = 'refunded', payment_status = 'refunded' where id = p_order and status = 'paid';
  if not found then raise exception 'order_not_paid'; end if;
  update public.payments set status = 'refunded' where order_id = p_order and status = 'succeeded';
  update public.entitlements set revoked_at = now() where order_id = p_order;
  insert into public.audit_logs(actor_id, action, table_name, row_id) values (auth.uid(), 'refund_order', 'orders', p_order::text);
end $$;
revoke all on function public.admin_refund_order(uuid) from public; grant execute on function public.admin_refund_order(uuid) to authenticated;

-- download authorisation: checks entitlement, limits, rate; records a log and a 2-minute grant that the storage policy requires
create or replace function public.request_download(p_product uuid) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); e public.entitlements%rowtype; f public.product_files%rowtype; n int; recent int;
begin
  if uid is null then raise exception 'auth_required'; end if;
  select * into e from public.entitlements where user_id = uid and product_id = p_product;
  if not found or e.revoked_at is not null or (e.expires_at is not null and e.expires_at < now()) then raise exception 'not_entitled'; end if;
  select * into f from public.product_files where product_id = p_product and is_primary;
  if not found then raise exception 'file_unavailable'; end if;
  select count(*) into recent from public.download_grants where user_id = uid and created_at > now() - interval '1 hour';
  if recent >= 30 then raise exception 'rate_limited'; end if;
  select count(*) into n from public.download_logs where user_id = uid and product_id = p_product;
  if e.download_limit is not null and n >= e.download_limit then raise exception 'limit_reached'; end if;
  insert into public.download_logs(user_id, product_id) values (uid, p_product);
  insert into public.download_grants(user_id, storage_path, expires_at) values (uid, f.storage_path, now() + interval '2 minutes');
  delete from public.download_grants where expires_at < now() - interval '1 day';
  return f.storage_path;
end $$;
revoke all on function public.request_download(uuid) from public; grant execute on function public.request_download(uuid) to authenticated;

-- real sales only
create or replace function public.best_sellers(p_limit int default 8) returns table(product_id uuid, sales bigint)
language sql stable security definer set search_path = public as $$
  select oi.product_id, count(*)::bigint from public.order_items oi join public.orders o on o.id = oi.order_id
   join public.products p on p.id = oi.product_id and p.status = 'published'
   where o.status = 'paid' and oi.product_id is not null group by oi.product_id order by 2 desc limit p_limit
$$;
grant execute on function public.best_sellers(int) to anon, authenticated;

create or replace function public.product_sales(p_id uuid) returns bigint language sql stable security definer set search_path = public as $$
  select count(*) from public.order_items oi join public.orders o on o.id = oi.order_id where oi.product_id = p_id and o.status = 'paid'
$$;
revoke all on function public.product_sales(uuid) from public; grant execute on function public.product_sales(uuid) to anon, authenticated;

create or replace function public.search_products(p_q text default null, p_grade text default null, p_subject text default null, p_category text default null, p_sort text default 'newest', p_limit int default 24, p_offset int default 0)
returns setof public.products language sql stable set search_path = public as $$
  select p.* from public.products p
  left join public.categories c on c.id = p.category_id
  left join public.grades g on g.id = p.grade_id
  left join public.subjects s on s.id = p.subject_id
  left join public.units u on u.id = p.unit_id
  left join public.lessons l on l.id = p.lesson_id
  where (p_grade is null or g.slug = p_grade) and (p_subject is null or s.slug = p_subject) and (p_category is null or c.slug = p_category)
    and (p_q is null or length(trim(p_q)) = 0 or not exists (
      select 1 from unnest(string_to_array(public.norm_ar(trim(p_q)), ' ')) w
       where w <> '' and position(w in public.norm_ar(concat_ws(' ', p.name_ar, p.short_description, p.description, array_to_string(p.keywords, ' '), c.name_ar, c.name_en, g.name_ar, s.name_ar, u.name_ar, l.name_ar))) = 0))
  order by case when p_sort = 'price_asc' then coalesce(p.sale_price, p.price) end asc nulls last,
           case when p_sort = 'price_desc' then coalesce(p.sale_price, p.price) end desc nulls last,
           case when p_sort = 'best' then public.product_sales(p.id) end desc nulls last,
           p.published_at desc nulls last, p.created_at desc
  limit least(p_limit, 100) offset greatest(p_offset, 0)
$$;
grant execute on function public.search_products(text, text, text, text, text, int, int) to anon, authenticated;

create or replace function public.admin_stats() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'revenue', coalesce((select sum(total) from public.orders where status = 'paid'), 0),
    'orders_total', (select count(*) from public.orders),
    'orders_pending', (select count(*) from public.orders where status = 'pending'),
    'orders_paid', (select count(*) from public.orders where status = 'paid'),
    'customers', (select count(*) from public.profiles where role = 'customer'),
    'products_published', (select count(*) from public.products where status = 'published'),
    'products_total', (select count(*) from public.products),
    'downloads', (select count(*) from public.download_logs),
    'recent_orders', coalesce((select jsonb_agg(x) from (select o.id, o.order_number, o.status, o.total, o.created_at from public.orders o order by o.created_at desc limit 8) x), '[]'),
    'best_products', coalesce((select jsonb_agg(x) from (select p.name_ar, count(*) sales, sum(oi.unit_price) revenue from public.order_items oi join public.orders o on o.id = oi.order_id and o.status = 'paid' join public.products p on p.id = oi.product_id group by p.name_ar order by 2 desc limit 5) x), '[]'),
    'category_perf', coalesce((select jsonb_agg(x) from (select c.name_ar, count(*) sales, sum(oi.unit_price) revenue from public.order_items oi join public.orders o on o.id = oi.order_id and o.status = 'paid' join public.products p on p.id = oi.product_id join public.categories c on c.id = p.category_id group by c.name_ar order by 3 desc limit 8) x), '[]')
  );
end $$;
revoke all on function public.admin_stats() from public; grant execute on function public.admin_stats() to authenticated;

-- admin: list customers with order counts (profiles are readable by admin via RLS; this adds aggregates)
create or replace function public.admin_customers() returns table(id uuid, email text, full_name text, status text, role text, created_at timestamptz, orders bigint, library bigint)
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return query select p.id, p.email, p.full_name, p.status, p.role, p.created_at,
    (select count(*) from public.orders o where o.user_id = p.id), (select count(*) from public.entitlements e where e.user_id = p.id and e.revoked_at is null)
    from public.profiles p order by p.created_at desc;
end $$;
revoke all on function public.admin_customers() from public; grant execute on function public.admin_customers() to authenticated;
