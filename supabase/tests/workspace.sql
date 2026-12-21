-- Isolated test run. No writes survive the transaction.
begin;
do $$
declare
 a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid();
 va uuid; vb uuid; cat uuid; pa uuid; pb uuid; pet uuid; slot uuid; oid uuid; second_id uuid;
 blocked boolean;
begin
 insert into auth.users(id,email,raw_user_meta_data,aud,role)
 select x,x::text||'@example.invalid',jsonb_build_object('role',case when x=a then 'owner' else 'vendor' end),'authenticated','authenticated' from unnest(array[a,b,c])x;
 select id into cat from categories limit 1;
 insert into vendor_profiles(user_id,business_name,approval_status) values(b,'Test B','approved') returning id into va;
 insert into vendor_profiles(user_id,business_name,approval_status) values(c,'Test C','approved') returning id into vb;
 insert into products(name,vendor_id,category_id,price,stock_quantity,approval_status) values('A',va,cat,100,5,'approved') returning id into pa;
 insert into products(name,vendor_id,category_id,price,stock_quantity,approval_status) values('B',vb,cat,200,3,'approved') returning id into pb;
 insert into coupons values('DEMO10',10,current_date);
 insert into vet_profiles(id,clinic,city,specialty,fee,approved) values(b,'Demo','City','Demo',100,true);
 insert into appointment_slots(vet_id,starts_at) values(b,now()+interval '1 day') returning id into slot;
 perform set_config('request.jwt.claims',json_build_object('sub',a)::text,true);
 set local role authenticated;
 insert into pets(owner_id,name,species,age,weight,gender)values(a,'Milo','Dog',3,8,'Male') returning id into pet;
 insert into care_entries(pet_id,title,kind,day)values(pet,'private','Meal',current_date);
 insert into appointments(slot_id,pet_id,reason)values(slot,pet,'visit');
 blocked:=false;
 begin
  insert into appointments(slot_id,pet_id,reason)values(slot,pet,'again');
 exception when unique_violation then blocked:=true;end;
 if not blocked or exists(select 1 from available_slots() where id=slot) then raise exception 'Double booking';end if;
 oid:=checkout_v2('Test street',jsonb_build_array(jsonb_build_object('product_id',pa,'quantity',2),jsonb_build_object('product_id',pb,'quantity',1)),'DEMO10');
 if (select count(*) from orders where owner_id=a and total_amount=180)<>2 then raise exception 'Checkout split or discount failed';end if;
 select order_id into oid from order_items where product_id=pa;
 select order_id into second_id from order_items where product_id=pb;
 perform update_order_status_by_vendor(second_id,'Cancelled');
 if (select stock_quantity from products where id=pb)<>3 then raise exception 'Stock not restored'; end if;
 perform set_config('request.jwt.claims',json_build_object('sub',b)::text,true);
 if exists(select 1 from care_entries where pet_id=pet) or exists(select 1 from orders where id=second_id) then raise exception 'Cross-account visibility';end if;
 update appointments set status='Confirmed' where slot_id=slot;
 perform update_order_status_by_vendor(oid,'Confirmed');
 perform update_order_status_by_vendor(oid,'Processing');
 perform update_order_status_by_vendor(oid,'Shipped');
 perform update_order_status_by_vendor(oid,'Delivered');
 perform set_config('request.jwt.claims',json_build_object('sub',a)::text,true);
 insert into product_reviews(product_id,rating,body)values(pa,5,'Delivered');
 insert into return_requests(order_id,reason)values(oid,'Test return');
 if (select count(*) from order_events where order_id=oid)<>5 or not exists(select 1 from notifications where recipient=a) then raise exception 'Missing history';end if;
 reset role;
end $$;
rollback;
