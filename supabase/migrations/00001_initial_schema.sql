-- =============================================================================
-- PETOPIA — Migration 00001: Initial Core Schema
-- 8 core tables with constraints, foreign keys, indexes, and updated_at triggers
-- =============================================================================

-- Ensure pgcrypto is available for gen_random_uuid()
create extension if not exists "pgcrypto";

-- Reusable trigger function for updated_at timestamps
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 1. profiles
-- Linked 1:1 with auth.users
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null unique,
  phone text,
  role text not null default 'owner'
    check (role in ('owner', 'vendor', 'admin')),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create index if not exists idx_profiles_role on public.profiles(role);

-- -----------------------------------------------------------------------------
-- 2. vendor_profiles
-- Extended business details for vendor users
-- -----------------------------------------------------------------------------
create table if not exists public.vendor_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  business_name text not null,
  business_description text not null default '',
  contact_information text not null default '',
  approval_status text not null default 'pending'
    check (approval_status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

create index if not exists idx_vendor_profiles_user_id on public.vendor_profiles(user_id);
create index if not exists idx_vendor_profiles_status on public.vendor_profiles(approval_status);

-- -----------------------------------------------------------------------------
-- 3. pets
-- Owned strictly by pet owners
-- -----------------------------------------------------------------------------
create table if not exists public.pets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  species text not null check (species in ('Cat', 'Dog')),
  breed text not null default '',
  age numeric(5, 2) not null check (age >= 0 and age <= 40),
  weight numeric(6, 2) not null check (weight > 0 and weight <= 150),
  gender text not null check (gender in ('Male', 'Female', 'Unknown')),
  allergies text not null default '',
  dietary_preferences text,
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_pets_updated_at
  before update on public.pets
  for each row execute function public.set_updated_at();

create index if not exists idx_pets_owner_id on public.pets(owner_id);

-- -----------------------------------------------------------------------------
-- 4. categories
-- Managed by administrators
-- -----------------------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text not null default '',
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 5. products
-- Vendor-submitted organic pet food listings (admin approval required)
-- -----------------------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendor_profiles(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete restrict,
  name text not null,
  description text not null default '',
  ingredients text not null default '',
  nutritional_information text not null default '',
  price numeric(10, 2) not null check (price > 0),
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  image_url text,
  approval_status text not null default 'pending'
    check (approval_status in ('pending', 'approved', 'rejected')),
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_products_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

create index if not exists idx_products_vendor_id on public.products(vendor_id);
create index if not exists idx_products_category_id on public.products(category_id);
create index if not exists idx_products_approval_status on public.products(approval_status);

-- -----------------------------------------------------------------------------
-- 6. orders
-- Cash on Delivery (COD) / Academic demonstration orders
-- -----------------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete restrict,
  total_amount numeric(12, 2) not null check (total_amount >= 0),
  delivery_address text not null,
  payment_method text not null default 'COD'
    check (payment_method in ('COD')),
  payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid', 'paid', 'refunded')),
  order_status text not null default 'Pending'
    check (order_status in ('Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled')),
  created_at timestamptz not null default now()
);

create index if not exists idx_orders_owner_id on public.orders(owner_id);
create index if not exists idx_orders_status on public.orders(order_status);
create index if not exists idx_orders_created_at on public.orders(created_at desc);

-- -----------------------------------------------------------------------------
-- 7. order_items
-- Price snapshot guarantees historical accuracy if catalog prices change
-- -----------------------------------------------------------------------------
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  unit_price_snapshot numeric(10, 2) not null check (unit_price_snapshot >= 0),
  subtotal numeric(12, 2) not null check (subtotal >= 0)
);

create index if not exists idx_order_items_order_id on public.order_items(order_id);
create index if not exists idx_order_items_product_id on public.order_items(product_id);

-- -----------------------------------------------------------------------------
-- 8. ai_recommendations
-- Validated Google Gemini outputs & allergy check results
-- -----------------------------------------------------------------------------
create table if not exists public.ai_recommendations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  pet_id uuid not null references public.pets(id) on delete cascade,
  recommendation_result jsonb not null default '{}'::jsonb,
  recommended_product_ids uuid[] not null default '{}',
  disclaimer text not null default 'AI recommendations are informational only and do not constitute veterinary diagnosis or prescriptions.',
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_recommendations_owner_id on public.ai_recommendations(owner_id);
create index if not exists idx_ai_recommendations_pet_id on public.ai_recommendations(pet_id);
create index if not exists idx_ai_recommendations_created_at on public.ai_recommendations(created_at desc);
