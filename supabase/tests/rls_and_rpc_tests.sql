-- =============================================================================
-- PETOPIA — Automated RLS & Business-Logic Integration Test Suite (12 Cases)
-- Run in Supabase SQL Editor. All test rows live inside an inner subtransaction
-- that automatically rolls back (SQLSTATE P9999), leaving the database clean.
-- =============================================================================

do $$
declare
  v_owner_a uuid := gen_random_uuid();
  v_owner_b uuid := gen_random_uuid();
  v_vendor_a_user uuid := gen_random_uuid();
  v_vendor_b_user uuid := gen_random_uuid();
  v_admin uuid := gen_random_uuid();
  v_fake_admin uuid := gen_random_uuid();

  v_vendor_a_id uuid;
  v_vendor_b_id uuid;
  v_cat_id uuid;
  v_pet_a_id uuid;
  v_prod_pending uuid;
  v_prod_approved uuid;
  v_order_id uuid;

  v_role text;
  v_status text;
  v_count integer;
  v_total numeric;
  v_snapshot numeric;
  v_stock integer;
  v_blocked boolean;
begin
  begin
    -- 1. Signup trigger blocks self-assigned 'admin'; permits 'owner' & 'vendor'
    insert into auth.users (id, email, raw_user_meta_data, aud, role)
    values
      (v_owner_a, 'owner_a_' || v_owner_a || '@test.local', '{"full_name":"Owner A","role":"owner"}'::jsonb, 'authenticated', 'authenticated'),
      (v_owner_b, 'owner_b_' || v_owner_b || '@test.local', '{"full_name":"Owner B"}'::jsonb, 'authenticated', 'authenticated'),
      (v_vendor_a_user, 'vendor_a_' || v_vendor_a_user || '@test.local', '{"full_name":"Vendor A","role":"vendor"}'::jsonb, 'authenticated', 'authenticated'),
      (v_vendor_b_user, 'vendor_b_' || v_vendor_b_user || '@test.local', '{"full_name":"Vendor B","role":"vendor"}'::jsonb, 'authenticated', 'authenticated'),
      (v_admin, 'admin_' || v_admin || '@test.local', '{"full_name":"Admin User","role":"owner"}'::jsonb, 'authenticated', 'authenticated'),
      (v_fake_admin, 'fake_' || v_fake_admin || '@test.local', '{"full_name":"Fake Admin","role":"admin"}'::jsonb, 'authenticated', 'authenticated');

    select role into v_role from public.profiles where id = v_fake_admin;
    if v_role <> 'owner' then
      raise exception 'FAIL #1a: handle_new_user allowed self-assigned role=%', v_role;
    end if;

    select role into v_role from public.profiles where id = v_vendor_a_user;
    if v_role <> 'vendor' then
      raise exception 'FAIL #1b: vendor signup got role=%', v_role;
    end if;

    -- Promote real admin via privileged context (auth.uid() is null)
    update public.profiles set role = 'admin' where id = v_admin;
    select id into v_cat_id from public.categories limit 1;
    if v_cat_id is null then
      raise exception 'FAIL: Seed categories missing — run supabase/seed.sql first';
    end if;

    -- 2. Owner A cannot escalate own role to admin
    perform set_config('request.jwt.claims', json_build_object('sub', v_owner_a, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_blocked := false;
    begin
      update public.profiles set role = 'admin' where id = v_owner_a;
    exception when others then
      v_blocked := true;
    end;
    if not v_blocked then
      raise exception 'FAIL #2: owner escalated role to admin';
    end if;

    -- 3. Owner A creates a pet profile
    insert into public.pets (owner_id, name, species, breed, age, weight, gender, allergies)
    values (v_owner_a, 'Buddy', 'Dog', 'Labrador', 3, 24.5, 'Male', 'chicken')
    returning id into v_pet_a_id;

    -- 4. Owner B cannot view or delete Owner A's pet (RLS isolation)
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', v_owner_b, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into v_count from public.pets where id = v_pet_a_id;
    if v_count <> 0 then
      raise exception 'FAIL #4a: Owner B viewed Owner A pet';
    end if;
    delete from public.pets where id = v_pet_a_id;
    get diagnostics v_count = row_count;
    if v_count <> 0 then
      raise exception 'FAIL #4b: Owner B deleted Owner A pet';
    end if;

    -- 5. Vendor A creates profile & submits products (cannot self-approve)
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', v_vendor_a_user, 'role', 'authenticated')::text, true);
    set local role authenticated;

    insert into public.vendor_profiles (user_id, business_name, business_description, contact_information, approval_status)
    values (v_vendor_a_user, 'PurePaws Test', 'Organic test vendor', 'test@local', 'pending')
    returning id into v_vendor_a_id;

    v_blocked := false;
    begin
      update public.vendor_profiles set approval_status = 'approved' where id = v_vendor_a_id;
    exception when others then
      v_blocked := true;
    end;
    if not v_blocked then
      raise exception 'FAIL #5a: Vendor A self-approved vendor_profile';
    end if;

    insert into public.products (vendor_id, category_id, name, description, ingredients, nutritional_information, price, stock_quantity)
    values (v_vendor_a_id, v_cat_id, 'Salmon Kibble', 'Test kibble', 'salmon, rice', 'Protein 28%', 2500.00, 10)
    returning id into v_prod_approved;

    insert into public.products (vendor_id, category_id, name, description, ingredients, nutritional_information, price, stock_quantity)
    values (v_vendor_a_id, v_cat_id, 'Pending Treat', 'Unapproved treat', 'oats', 'Protein 12%', 800.00, 5)
    returning id into v_prod_pending;

    v_blocked := false;
    begin
      update public.products set approval_status = 'approved' where id = v_prod_approved;
    exception when others then
      v_blocked := true;
    end;
    if not v_blocked then
      raise exception 'FAIL #5b: Vendor A self-approved product';
    end if;

    -- Unrelated Vendor B
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', v_vendor_b_user, 'role', 'authenticated')::text, true);
    set local role authenticated;
    insert into public.vendor_profiles (user_id, business_name, business_description, contact_information)
    values (v_vendor_b_user, 'OtherVendor Test', 'Other vendor', 'other@local')
    returning id into v_vendor_b_id;

    -- 6. Anon cannot see unapproved products
    reset role;
    perform set_config('request.jwt.claims', '{}', true);
    set local role anon;
    select count(*) into v_count from public.products where id in (v_prod_approved, v_prod_pending);
    if v_count <> 0 then
      raise exception 'FAIL #6: anon saw unapproved products';
    end if;

    -- 7. Admin approves vendor + one product, rejects the other with reason
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
    set local role authenticated;
    update public.vendor_profiles set approval_status = 'approved' where id = v_vendor_a_id;
    update public.products set approval_status = 'approved' where id = v_prod_approved;
    update public.products set approval_status = 'rejected', rejection_reason = 'Missing nutrition label' where id = v_prod_pending;

    -- 8. Anon sees ONLY the approved product
    reset role;
    perform set_config('request.jwt.claims', '{}', true);
    set local role anon;
    select count(*) into v_count from public.products where id = v_prod_approved;
    if v_count <> 1 then
      raise exception 'FAIL #8a: anon cannot see approved product';
    end if;
    select count(*) into v_count from public.products where id = v_prod_pending;
    if v_count <> 0 then
      raise exception 'FAIL #8b: anon can see rejected product';
    end if;

    -- 9. Server-side create_order_cod validation (rejects unapproved & oversell)
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', v_owner_a, 'role', 'authenticated')::text, true);
    set local role authenticated;

    v_blocked := false;
    begin
      perform public.create_order_cod('House 1, Lahore', jsonb_build_array(jsonb_build_object('product_id', v_prod_pending, 'quantity', 1)));
    exception when others then
      v_blocked := true;
    end;
    if not v_blocked then
      raise exception 'FAIL #9a: create_order_cod allowed rejected product';
    end if;

    v_blocked := false;
    begin
      perform public.create_order_cod('House 1, Lahore', jsonb_build_array(jsonb_build_object('product_id', v_prod_approved, 'quantity', 99)));
    exception when others then
      v_blocked := true;
    end;
    if not v_blocked then
      raise exception 'FAIL #9b: create_order_cod allowed insufficient stock';
    end if;

    v_order_id := public.create_order_cod(
      'House 1, Lahore',
      jsonb_build_array(jsonb_build_object('product_id', v_prod_approved, 'quantity', 2))
    );
    select total_amount into v_total from public.orders where id = v_order_id;
    if v_total <> 5000.00 then
      raise exception 'FAIL #9c: expected order total 5000.00, got %', v_total;
    end if;

    -- Owner B cannot view Owner A's order
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', v_owner_b, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into v_count from public.orders where id = v_order_id;
    if v_count <> 0 then
      raise exception 'FAIL #9d: Owner B viewed Owner A order';
    end if;

    -- 10. Stock deduction & immutable unit_price_snapshot after price change
    reset role;
    select stock_quantity into v_stock from public.products where id = v_prod_approved;
    if v_stock <> 8 then
      raise exception 'FAIL #10a: expected stock 8, got %', v_stock;
    end if;
    update public.products set price = 3000.00 where id = v_prod_approved;
    select unit_price_snapshot into v_snapshot from public.order_items where order_id = v_order_id;
    if v_snapshot <> 2500.00 then
      raise exception 'FAIL #10b: snapshot mutated to %', v_snapshot;
    end if;

    -- 11. Vendor A can advance order to Shipped, CANNOT cancel
    perform set_config('request.jwt.claims', json_build_object('sub', v_vendor_a_user, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_blocked := false;
    begin
      perform public.update_order_status_by_vendor(v_order_id, 'Shipped');
    exception when others then v_blocked := true;
    end;
    if not v_blocked then raise exception 'Skipped fulfillment steps'; end if;
    perform public.update_order_status_by_vendor(v_order_id, 'Confirmed');
    perform public.update_order_status_by_vendor(v_order_id, 'Processing');
    perform public.update_order_status_by_vendor(v_order_id, 'Shipped');
    select order_status into v_status from public.orders where id = v_order_id;
    if v_status <> 'Shipped' then
      raise exception 'FAIL #11a: Vendor A could not update order to Shipped';
    end if;

    v_blocked := false;
    begin
      perform public.update_order_status_by_vendor(v_order_id, 'Cancelled');
    exception when others then
      v_blocked := true;
    end;
    if not v_blocked then
      raise exception 'FAIL #11b: Vendor A was allowed to cancel order';
    end if;

    -- 12. Unrelated Vendor B cannot see or update Vendor A's order
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', v_vendor_b_user, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into v_count from public.orders where id = v_order_id;
    if v_count <> 0 then
      raise exception 'FAIL #12a: Vendor B viewed unrelated order';
    end if;

    v_blocked := false;
    begin
      perform public.update_order_status_by_vendor(v_order_id, 'Confirmed');
    exception when others then
      v_blocked := true;
    end;
    if not v_blocked then
      raise exception 'FAIL #12b: Vendor B updated unrelated order';
    end if;

    reset role;
    raise sqlstate 'P9999' using message = 'ROLLBACK_ALL_TESTS_PASSED';
  exception when sqlstate 'P9999' then
    null;
  end;
end;
$$;

select 'ALL_12_INTEGRATION_TESTS_PASSED_AND_ROLLED_BACK' as result;
