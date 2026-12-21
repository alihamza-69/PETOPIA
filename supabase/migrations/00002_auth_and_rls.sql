-- =============================================================================
-- PETOPIA — Migration 00002: Auth Triggers, Security Helpers & RLS Policies
-- Enforces strict PostgreSQL-side authorization (never trusts frontend roles)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Security Helper Functions
-- -----------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

create or replace function public.current_vendor_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id
  from public.vendor_profiles
  where user_id = (select auth.uid())
  limit 1;
$$;

revoke all on function public.current_vendor_id() from public;
grant execute on function public.current_vendor_id() to authenticated;

create or replace function public.vendor_has_order(p_order_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.order_items oi
    join public.products p on p.id = oi.product_id
    where oi.order_id = p_order_id
      and p.vendor_id = public.current_vendor_id()
  );
$$;

revoke all on function public.vendor_has_order(uuid) from public;
grant execute on function public.vendor_has_order(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 2. Auth Signup Trigger -> public.profiles
-- Blocks self-assignment of 'admin' role from client signup metadata
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role text;
  safe_role text;
  initial_name text;
begin
  requested_role := lower(coalesce(new.raw_user_meta_data ->> 'role', 'owner'));

  -- Only 'owner' or 'vendor' can be selected at signup.
  -- 'admin' must be assigned directly in the database by an administrator.
  if requested_role = 'vendor' then
    safe_role := 'vendor';
  else
    safe_role := 'owner';
  end if;

  initial_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    split_part(coalesce(new.email, ''), '@', 1)
  );

  insert into public.profiles (id, full_name, email, role)
  values (new.id, initial_name, new.email, safe_role)
  on conflict (id) do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 3. Guard Triggers Against Privilege Escalation
-- Prevent non-admins from changing roles or self-approving vendors/products
-- -----------------------------------------------------------------------------
create or replace function public.prevent_profile_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Allow privileged SQL Editor / service migrations where auth.uid() is null
  if new.role is distinct from old.role
     and (select auth.uid()) is not null
     and not public.is_admin() then
    raise exception 'Only administrators can change user roles.';
  end if;
  return new;
end;
$$;

revoke all on function public.prevent_profile_role_change() from public;

drop trigger if exists trg_prevent_profile_role_change on public.profiles;
create trigger trg_prevent_profile_role_change
  before update on public.profiles
  for each row execute function public.prevent_profile_role_change();

create or replace function public.prevent_vendor_self_approval()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select auth.uid()) is not null and not public.is_admin() then
    if tg_op = 'INSERT' and new.approval_status <> 'pending' then
      new.approval_status := 'pending';
    elsif tg_op = 'UPDATE' and new.approval_status is distinct from old.approval_status then
      raise exception 'Only administrators can change vendor approval status.';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.prevent_vendor_self_approval() from public;

drop trigger if exists trg_prevent_vendor_self_approval on public.vendor_profiles;
create trigger trg_prevent_vendor_self_approval
  before insert or update on public.vendor_profiles
  for each row execute function public.prevent_vendor_self_approval();

create or replace function public.prevent_product_self_approval()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select auth.uid()) is not null and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.approval_status := 'pending';
      new.rejection_reason := null;
    elsif tg_op = 'UPDATE' then
      if new.approval_status is distinct from old.approval_status
         or new.rejection_reason is distinct from old.rejection_reason then
        -- Editing a product may reset it back to pending for admin re-review
        if new.approval_status = 'pending' and new.rejection_reason is null then
          return new;
        end if;
        raise exception 'Only administrators can approve or reject products.';
      end if;
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.prevent_product_self_approval() from public;

drop trigger if exists trg_prevent_product_self_approval on public.products;
create trigger trg_prevent_product_self_approval
  before insert or update on public.products
  for each row execute function public.prevent_product_self_approval();

-- -----------------------------------------------------------------------------
-- 4. Enable Row Level Security on EVERY Client-Accessible Table
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.vendor_profiles enable row level security;
alter table public.pets enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.ai_recommendations enable row level security;

-- -----------------------------------------------------------------------------
-- 5. RLS Policies — profiles
-- -----------------------------------------------------------------------------
create policy "Users can view own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id or public.is_admin());

create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id or public.is_admin())
  with check ((select auth.uid()) = id or public.is_admin());

-- -----------------------------------------------------------------------------
-- 6. RLS Policies — vendor_profiles
-- Split anon and authenticated so anon never executes helper functions
-- -----------------------------------------------------------------------------
create policy "Anon can view approved vendor profiles"
  on public.vendor_profiles for select
  to anon
  using (approval_status = 'approved');

create policy "Authenticated view approved, own, or admin vendor profiles"
  on public.vendor_profiles for select
  to authenticated
  using (
    approval_status = 'approved'
    or user_id = (select auth.uid())
    or public.is_admin()
  );

create policy "Vendor users can create their own vendor profile"
  on public.vendor_profiles for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and approval_status = 'pending'
    and exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and role in ('vendor', 'admin')
    )
  );

create policy "Vendors can update own vendor profile"
  on public.vendor_profiles for update
  to authenticated
  using (user_id = (select auth.uid()) or public.is_admin())
  with check (user_id = (select auth.uid()) or public.is_admin());

create policy "Admins can delete vendor profiles"
  on public.vendor_profiles for delete
  to authenticated
  using (public.is_admin());

-- -----------------------------------------------------------------------------
-- 7. RLS Policies — pets
-- -----------------------------------------------------------------------------
create policy "Owners view own pets"
  on public.pets for select
  to authenticated
  using (owner_id = (select auth.uid()) or public.is_admin());

create policy "Owners create own pets"
  on public.pets for insert
  to authenticated
  with check (owner_id = (select auth.uid()));

create policy "Owners update own pets"
  on public.pets for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "Owners delete own pets"
  on public.pets for delete
  to authenticated
  using (owner_id = (select auth.uid()) or public.is_admin());

-- -----------------------------------------------------------------------------
-- 8. RLS Policies — categories
-- -----------------------------------------------------------------------------
create policy "Anyone can view categories"
  on public.categories for select
  to anon, authenticated
  using (true);

create policy "Admins manage categories (insert)"
  on public.categories for insert
  to authenticated
  with check (public.is_admin());

create policy "Admins manage categories (update)"
  on public.categories for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Admins manage categories (delete)"
  on public.categories for delete
  to authenticated
  using (public.is_admin());

-- -----------------------------------------------------------------------------
-- 9. RLS Policies — products
-- Public/owners ONLY see approved products; split anon/authenticated cleanly
-- -----------------------------------------------------------------------------
create policy "Anon sees approved products"
  on public.products for select
  to anon
  using (approval_status = 'approved');

create policy "Authenticated sees approved, own vendor, or admin products"
  on public.products for select
  to authenticated
  using (
    approval_status = 'approved'
    or vendor_id = public.current_vendor_id()
    or public.is_admin()
  );

create policy "Vendors can submit own products"
  on public.products for insert
  to authenticated
  with check (
    vendor_id = public.current_vendor_id()
    and approval_status = 'pending'
  );

create policy "Vendors can update own products; admins can update all"
  on public.products for update
  to authenticated
  using (vendor_id = public.current_vendor_id() or public.is_admin())
  with check (vendor_id = public.current_vendor_id() or public.is_admin());

create policy "Vendors can delete own products; admins can delete all"
  on public.products for delete
  to authenticated
  using (vendor_id = public.current_vendor_id() or public.is_admin());

-- -----------------------------------------------------------------------------
-- 10. RLS Policies — orders
-- Order creation happens via server-validated RPC (create_order_cod)
-- -----------------------------------------------------------------------------
create policy "Owners view own orders; vendors view relevant orders; admins view all"
  on public.orders for select
  to authenticated
  using (
    owner_id = (select auth.uid())
    or public.vendor_has_order(id)
    or public.is_admin()
  );

create policy "Admins can update any order"
  on public.orders for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- 11. RLS Policies — order_items
-- -----------------------------------------------------------------------------
create policy "Owners, relevant vendors, and admins can view order items"
  on public.order_items for select
  to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_id and o.owner_id = (select auth.uid())
    )
    or exists (
      select 1 from public.products p
      where p.id = product_id and p.vendor_id = public.current_vendor_id()
    )
    or public.is_admin()
  );

-- -----------------------------------------------------------------------------
-- 12. RLS Policies — ai_recommendations
-- Inserts are performed by the trusted ai-recommendation Edge Function
-- -----------------------------------------------------------------------------
create policy "Owners view own AI recommendations; admins view all"
  on public.ai_recommendations for select
  to authenticated
  using (owner_id = (select auth.uid()) or public.is_admin());
