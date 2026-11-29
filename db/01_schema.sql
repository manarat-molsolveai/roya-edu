-- ROYA EDU schema. Migration 01: tables, constraints, indexes.
create extension if not exists pgcrypto;

create or replace function public.norm_ar(t text) returns text language sql immutable as $$
  select lower(translate(regexp_replace(coalesce(t,''), '[\u064B-\u0652\u0640]', '', 'g'), 'أإآىة', 'ااايه'))
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  phone text,
  role text not null default 'customer' check (role in ('customer','admin')),
  status text not null default 'active' check (status in ('active','suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.categories(id) on delete set null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_ar text not null,
  name_en text,
  description text,
  image_path text,
  icon text default 'grid',
  sort_order int not null default 0,
  is_active boolean not null default true,
  show_when_empty boolean not null default true,
  seo_title text,
  seo_description text,
  created_at timestamptz not null default now()
);

create table public.grades (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_ar text not null,
  description text,
  image_path text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_ar text not null,
  description text,
  icon text default 'book',
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.units (
  id uuid primary key default gen_random_uuid(),
  grade_id uuid not null references public.grades(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_ar text not null,
  description text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  grade_id uuid not null references public.grades(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  unit_id uuid references public.units(id) on delete set null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_ar text not null,
  description text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_ar text not null,
  short_description text,
  description text,
  product_type text not null default 'file' check (product_type in ('file','presentation','other')),
  category_id uuid references public.categories(id) on delete set null,
  grade_id uuid references public.grades(id) on delete set null,
  subject_id uuid references public.subjects(id) on delete set null,
  unit_id uuid references public.units(id) on delete set null,
  lesson_id uuid references public.lessons(id) on delete set null,
  cover_path text,
  preview_paths text[] not null default '{}',
  preview_video_url text,
  price numeric(10,2) check (price is null or price >= 0),
  sale_price numeric(10,2) check (sale_price is null or sale_price >= 0),
  currency text not null default 'SAR',
  file_type text,
  file_size_bytes bigint,
  is_editable boolean not null default false,
  keywords text[] not null default '{}',
  license_info text,
  status text not null default 'draft' check (status in ('draft','coming_soon','published','archived')),
  published_at timestamptz,
  seo_title text,
  seo_description text,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (sale_price is null or price is null or sale_price <= price)
);
create index products_status_idx on public.products(status, published_at desc);
create index products_category_idx on public.products(category_id);
create index products_grade_subject_idx on public.products(grade_id, subject_id);
create index products_lesson_idx on public.products(lesson_id);

create table public.product_files (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  storage_path text not null unique,
  file_name text not null,
  mime_type text,
  size_bytes bigint,
  is_primary boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index product_files_one_primary on public.product_files(product_id) where is_primary;

create table public.product_tags (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_ar text not null
);
create table public.product_tag_relations (
  product_id uuid not null references public.products(id) on delete cascade,
  tag_id uuid not null references public.product_tags(id) on delete cascade,
  primary key (product_id, tag_id)
);
create table public.related_products (
  product_id uuid not null references public.products(id) on delete cascade,
  related_id uuid not null references public.products(id) on delete cascade,
  primary key (product_id, related_id),
  check (product_id <> related_id)
);

create table public.bundles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_ar text not null,
  description text,
  image_path text,
  price numeric(10,2) check (price is null or price >= 0),
  currency text not null default 'SAR',
  discount_note text,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.bundle_items (
  bundle_id uuid not null references public.bundles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  primary key (bundle_id, product_id)
);

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(code)),
  discount_type text not null check (discount_type in ('percent','fixed')),
  discount_value numeric(10,2) not null check (discount_value > 0),
  max_uses int,
  per_user_limit int not null default 1,
  starts_at timestamptz,
  ends_at timestamptz,
  min_purchase numeric(10,2),
  product_ids uuid[],
  category_ids uuid[],
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check (discount_type <> 'percent' or discount_value <= 100)
);

create table public.carts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  updated_at timestamptz not null default now()
);
create table public.cart_items (
  id uuid primary key default gen_random_uuid(),
  cart_id uuid not null references public.carts(id) on delete cascade,
  product_id uuid references public.products(id) on delete cascade,
  bundle_id uuid references public.bundles(id) on delete cascade,
  created_at timestamptz not null default now(),
  check ((product_id is not null) <> (bundle_id is not null)),
  unique (cart_id, product_id),
  unique (cart_id, bundle_id)
);

create sequence public.order_seq start 1001;
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default ('RY-' || nextval('public.order_seq')),
  user_id uuid not null references auth.users(id) on delete restrict,
  status text not null default 'pending' check (status in ('pending','paid','cancelled','refunded')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','paid','failed','refunded')),
  subtotal numeric(10,2) not null check (subtotal >= 0),
  discount numeric(10,2) not null default 0 check (discount >= 0),
  total numeric(10,2) not null check (total >= 0),
  currency text not null default 'SAR',
  coupon_id uuid references public.coupons(id) on delete set null,
  coupon_code text,
  payment_method text not null default 'manual',
  customer_note text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index orders_user_idx on public.orders(user_id, created_at desc);
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  bundle_id uuid references public.bundles(id) on delete set null,
  name_snapshot text not null,
  unit_price numeric(10,2) not null check (unit_price >= 0),
  check ((product_id is not null) <> (bundle_id is not null))
);
create index order_items_order_idx on public.order_items(order_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  provider text not null,
  provider_reference text not null,
  amount numeric(10,2) not null,
  currency text not null,
  status text not null check (status in ('succeeded','failed','refunded')),
  verified_by uuid references auth.users(id),
  raw jsonb,
  created_at timestamptz not null default now(),
  unique (provider, provider_reference)
);
create unique index payments_one_success_per_order on public.payments(order_id) where status = 'succeeded';

create table public.entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  source_bundle_id uuid references public.bundles(id) on delete set null,
  download_limit int,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);

create table public.download_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index download_logs_user_idx on public.download_logs(user_id, created_at desc);
create table public.download_grants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index download_grants_lookup on public.download_grants(user_id, storage_path, expires_at);

create table public.wishlist_items (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create table public.coupon_usage (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.coupons(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  order_id uuid not null unique references public.orders(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  body text check (char_length(body) <= 2000),
  is_approved boolean not null default false,
  created_at timestamptz not null default now(),
  unique (product_id, user_id)
);

create table public.site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  table_name text,
  row_id text,
  detail jsonb,
  created_at timestamptz not null default now()
);
