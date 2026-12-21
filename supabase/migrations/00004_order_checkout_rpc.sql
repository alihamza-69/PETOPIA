-- =============================================================================
-- PETOPIA — Migration 00004: Server-Side Order Checkout & Status RPCs
-- Validates prices, stock, approval status & totals strictly on PostgreSQL
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. create_order_cod
-- Accepts JSONB array: [{"product_id": "<uuid>", "quantity": 2}, ...]
-- Atomically checks approval & stock, deducts stock, snapshots price, creates order
-- -----------------------------------------------------------------------------
create or replace function public.create_order_cod(
  p_delivery_address text,
  p_items jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner_id uuid;
  v_order_id uuid;
  v_item jsonb;
  v_product_id uuid;
  v_quantity integer;
  v_product record;
  v_subtotal numeric(12, 2);
  v_total numeric(12, 2) := 0;
begin
  v_owner_id := (select auth.uid());
  if v_owner_id is null then
    raise exception 'Authentication required to place an order.';
  end if;

  if nullif(trim(coalesce(p_delivery_address, '')), '') is null then
    raise exception 'Delivery address is required.';
  end if;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Order must contain at least one item.';
  end if;

  -- Create shell order row (total updated after authoritative calculation)
  insert into public.orders (
    owner_id,
    total_amount,
    delivery_address,
    payment_method,
    payment_status,
    order_status
  )
  values (
    v_owner_id,
    0,
    trim(p_delivery_address),
    'COD',
    'unpaid',
    'Pending'
  )
  returning id into v_order_id;

  -- Validate each item strictly against approved products & stock with row lock
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_product_id := (v_item ->> 'product_id')::uuid;
    v_quantity := (v_item ->> 'quantity')::integer;

    if v_product_id is null or v_quantity is null or v_quantity <= 0 then
      raise exception 'Invalid product or quantity in order.';
    end if;

    select id, name, price, stock_quantity, approval_status
    into v_product
    from public.products
    where id = v_product_id
    for update;

    if not found then
      raise exception 'Product not found: %', v_product_id;
    end if;

    if v_product.approval_status <> 'approved' then
      raise exception 'Product is not approved for purchase: %', v_product.name;
    end if;

    if v_product.stock_quantity < v_quantity then
      raise exception 'Insufficient stock for % (available: %)', v_product.name, v_product.stock_quantity;
    end if;

    -- Deduct stock atomically
    update public.products
    set stock_quantity = stock_quantity - v_quantity
    where id = v_product_id;

    -- Compute authoritative subtotal & snapshot unit price
    v_subtotal := round(v_product.price * v_quantity, 2);
    v_total := v_total + v_subtotal;

    insert into public.order_items (
      order_id,
      product_id,
      quantity,
      unit_price_snapshot,
      subtotal
    )
    values (
      v_order_id,
      v_product_id,
      v_quantity,
      v_product.price,
      v_subtotal
    );
  end loop;

  update public.orders
  set total_amount = v_total
  where id = v_order_id;

  return v_order_id;
end;
$$;

revoke all on function public.create_order_cod(text, jsonb) from public;
grant execute on function public.create_order_cod(text, jsonb) to authenticated;

-- -----------------------------------------------------------------------------
-- 2. update_order_status_by_vendor
-- Allows vendors to advance orders containing their own products only
-- -----------------------------------------------------------------------------
create or replace function public.update_order_status_by_vendor(
  p_order_id uuid,
  p_new_status text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_allowed text[] := array['Confirmed', 'Processing', 'Shipped', 'Delivered'];
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required.';
  end if;

  if not public.is_admin() and not public.vendor_has_order(p_order_id) then
    raise exception 'Not authorized to update this order.';
  end if;

  if not public.is_admin() and not (p_new_status = any(v_allowed)) then
    raise exception 'Vendors can only set status to Confirmed, Processing, Shipped, or Delivered.';
  end if;

  if p_new_status not in ('Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled') then
    raise exception 'Invalid order status.';
  end if;

  update public.orders
  set order_status = p_new_status
  where id = p_order_id;
end;
$$;

revoke all on function public.update_order_status_by_vendor(uuid, text) from public;
grant execute on function public.update_order_status_by_vendor(uuid, text) to authenticated;
