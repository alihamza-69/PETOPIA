-- One order per vendor, linked by a checkout ID. Existing order IDs stay valid.
alter table products add column species text check(species in ('Cat','Dog')), add column expires_on date,
 add column pack_grams integer check(pack_grams>0), add column gallery text[] default '{}';
alter table orders add column checkout_id uuid, add column discount numeric(12,2) default 0;
create table coupons(code text primary key check(code ~ '^[A-Z0-9]{3,24}$'),percent integer not null check(percent between 1 and 80), valid_until date not null);
alter table coupons enable row level security;
create policy manage on coupons for all to authenticated using(is_admin()) with check(is_admin());
create policy usable on coupons for select to authenticated using(valid_until>=current_date);
grant select,insert,delete on coupons to authenticated;
create table order_events(id uuid primary key default gen_random_uuid(),order_id uuid not null references orders on delete cascade,status text not null, created_at timestamptz default clock_timestamp());
alter table order_events enable row level security;
create policy visible on order_events for select to authenticated using(exists(select 1 from orders o where o.id=order_id));
grant select on order_events to authenticated;
create table return_requests(order_id uuid primary key references orders on delete cascade, reason text check(length(trim(reason)) between 1 and 500) not null,status text default 'Requested' not null check(status in('Requested','Accepted','Declined')));
alter table return_requests enable row level security;
create policy view_returns on return_requests for select to authenticated using(exists(select 1 from orders o where o.id=order_id));
create policy request_return on return_requests for insert to authenticated with check(status='Requested' and exists(select 1 from orders o where o.id=order_id and o.owner_id=auth.uid() and o.order_status='Delivered'));
create policy decide on return_requests for update to authenticated using(is_admin()) with check(is_admin());
grant select,insert,update(status) on return_requests to authenticated;

-- Grant only the intended operations even on projects with permissive defaults.
revoke update on appointments,vet_profiles,notifications,return_requests from authenticated;
grant update(status) on appointments,return_requests to authenticated;
grant update(approved) on vet_profiles to authenticated;
grant update(seen) on notifications to authenticated;
revoke insert,delete on notifications from authenticated;
revoke update on orders from authenticated;

alter function create_order_cod(text,jsonb) rename to internal_vendor_checkout;
revoke all on function internal_vendor_checkout(text,jsonb) from public,anon,authenticated;
create function checkout_v2(p_delivery_address text,p_items jsonb,p_coupon text default '') returns uuid
language plpgsql security definer set search_path=public as $$
declare batch uuid:=gen_random_uuid(); part record; oid uuid; first_id uuid; pct integer:=0;
begin
 if auth.uid() is null or jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 100 then raise exception 'Invalid cart'; end if;
 if trim(coalesce(p_coupon,''))<>'' then
  select percent into pct from coupons where code=upper(trim(p_coupon)) and valid_until>=current_date;
  if not found then raise exception 'Invalid or expired coupon';end if;
 end if;
 perform p.id from products p join jsonb_array_elements(p_items) x on p.id=(x->>'product_id')::uuid order by p.id for update of p;
 if exists(select 1 from jsonb_array_elements(p_items) x left join products p on p.id=(x->>'product_id')::uuid left join vendor_profiles v on p.vendor_id=v.id
 where p.id is null or p.expires_on<current_date or v.approval_status is distinct from 'approved') then raise exception 'Unavailable or expired item';end if;
 for part in select p.vendor_id,jsonb_agg(x) items from jsonb_array_elements(p_items) x join products p on p.id=(x->>'product_id')::uuid group by p.vendor_id loop
  oid:=internal_vendor_checkout(p_delivery_address,part.items);
  first_id:=coalesce(first_id,oid);
  update orders set checkout_id=batch,discount=round(total_amount*pct/100,2),total_amount=total_amount-round(total_amount*pct/100,2) where id=oid;
  insert into notifications(recipient,message) select user_id,'New order · '||left(oid::text,8) from vendor_profiles where id=part.vendor_id;
 end loop;
 return first_id;
end $$;
create function create_order_cod(p_delivery_address text,p_items jsonb) returns uuid language sql security definer set search_path=public as $$
 select checkout_v2(p_delivery_address,p_items,'')
$$;
revoke all on function checkout_v2(text,jsonb,text),create_order_cod(text,jsonb) from public,anon;
grant execute on function checkout_v2(text,jsonb,text),create_order_cod(text,jsonb) to authenticated;

create function log_status() returns trigger language plpgsql security definer set search_path=public as $$
begin
 insert into order_events(order_id,status)values(new.id,new.order_status);
 if tg_op='UPDATE' and new.order_status='Cancelled' and old.order_status<>'Cancelled' then
 update products p set stock_quantity=p.stock_quantity+t.qty from (select product_id,sum(quantity) qty from order_items where order_id=new.id group by product_id)t where t.product_id=p.id;
 end if;
 return new;
end $$;
create trigger order_history after insert or update of order_status on orders for each row execute function log_status();
create or replace function update_order_status_by_vendor(p_order_id uuid,p_new_status text) returns void
language plpgsql security definer set search_path=public as $$
declare current_order orders; sequence text[]:=array['Pending','Confirmed','Processing','Shipped','Delivered'];
begin
 select * into current_order from orders where id=p_order_id for update;
 if not found or auth.uid() is null or current_order.order_status in ('Delivered','Cancelled') then raise exception 'Order cannot be changed';end if;
 if p_new_status='Cancelled' then
 if not is_admin() and not(current_order.owner_id=auth.uid() and current_order.order_status='Pending') then raise exception 'Cancellation not allowed';end if;
 elsif not is_admin() then
 if not vendor_has_order(p_order_id) or exists(select 1 from order_items i join products p on p.id=i.product_id where i.order_id=p_order_id and p.vendor_id is distinct from current_vendor_id())
 or p_new_status is distinct from sequence[array_position(sequence,current_order.order_status)+1] then raise exception 'Invalid order transition';end if;
 elsif array_position(sequence,p_new_status)<=array_position(sequence,current_order.order_status) then raise exception 'Cannot move order backwards';end if;
 update orders set order_status=p_new_status where id=p_order_id;
end $$;
