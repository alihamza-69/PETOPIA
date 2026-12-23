-- Optional, one-time v1 showcase upgrade only. Run AFTER backing up the scoped rows and files.
-- Supply exactly 3 verified demo vet IDs and 3 fresh demo owner IDs. Never called by migrations.
begin;
do $$
declare
 old_users uuid[]:=current_setting('petopia.old_vets')::uuid[];
 new_users uuid[]:=current_setting('petopia.new_owners')::uuid[];
 old_id uuid;new_id uuid;new_pet uuid;new_order uuid;z int:=0;
 p pets; o orders; remaining int;
begin
 if cardinality(old_users)<>3 or cardinality(new_users)<>3 or
 (select count(*) from auth.users u join profiles p0 on u.id=p0.id where u.id=any(old_users||new_users)
 and u.email like 'showcase.%@example.com' and u.raw_user_meta_data->>'showcase'='petopia-fyp-v1' and p0.role='owner')<>6
 or (select count(*) from vet_profiles where id=any(old_users))<>3
 or (select count(*) from pets where owner_id=any(old_users))<>6
 or (select count(*) from orders where owner_id=any(old_users))<>51
 or (select count(*) from appointments where owner_id=any(old_users))<>6
 or exists(select 1 from pets where owner_id=any(new_users))
 or exists(select 1 from orders where owner_id=any(new_users))
 or exists(select 1 from order_items i join orders ord on ord.id=i.order_id where ord.owner_id=any(old_users) and i.product_id::text not like 'dec02126-0001-4000-8000-%')
 or exists(select 1 from stays where owner_id=any(old_users)) then raise exception 'Unexpected demo data. No reset.';end if;
 select count(*) into remaining from appointments where owner_id<>all(old_users);
 for i in 1..3 loop
 old_id:=old_users[i];new_id:=new_users[i];
 for p in select * from pets where owner_id=old_id order by species loop
 z:=z+1;
 insert into pets(owner_id,name,species,breed,age,weight,gender,allergies,dietary_preferences,image_url)
 values(new_id,(array['Mochi','Rio','Peach','Teddy','Miso','Copper'])[z],p.species,p.breed,p.age,p.weight,p.gender,p.allergies,p.dietary_preferences,p.image_url)
 returning id into new_pet;
 insert into care_entries(owner_id,pet_id,kind,title,day,at_time,amount,done)
 select new_id,new_pet,kind,title,day,at_time,amount,done from care_entries where pet_id=p.id;
 with previous as (delete from appointments where owner_id=old_id and pet_id=p.id returning slot_id,status)
 insert into appointments(slot_id,owner_id,pet_id,reason,status)
 select slot_id,new_id,new_pet,'Sample visit · routine check',status from previous;
 end loop;
 for o in select * from orders where owner_id=old_id loop
 insert into orders(owner_id,total_amount,delivery_address,payment_status,order_status,created_at,checkout_id)
 values(new_id,o.total_amount,'Demo house '||i||', Garden Road, Islamabad',o.payment_status,o.order_status,o.created_at,gen_random_uuid()) returning id into new_order;
 insert into order_items(order_id,product_id,quantity,unit_price_snapshot,subtotal)
 select new_order,product_id,quantity,unit_price_snapshot,subtotal from order_items where order_id=o.id;
 delete from order_events where order_id=new_order;
 insert into order_events(order_id,status,created_at) select new_order,status,created_at from order_events where order_id=o.id;
 insert into return_requests(order_id,reason,status)select new_order,'Sample packaging issue',status from return_requests where order_id=o.id;
 end loop;
 insert into personal_products(user_id,product_id,kind) select new_id,product_id,kind from personal_products where user_id=old_id;
 insert into product_reviews(user_id,product_id,rating,body) select new_id,product_id,rating,'Sample review · Pack size matched the listing.' from product_reviews where user_id=old_id;
 delete from product_reviews where user_id=old_id;
 delete from personal_products where user_id=old_id;
 delete from orders where owner_id=old_id;
 delete from pets where owner_id=old_id;
 delete from notifications where recipient=old_id and (message like 'Order %' or message like 'Appointment %');
 update profiles set role='vendor' where id=old_id;
 update auth.users set raw_user_meta_data=jsonb_set(raw_user_meta_data-'demo_cart','{role}','"vendor"'::jsonb) where id=old_id;
 end loop;
 if (select count(*) from appointments where owner_id<>all(new_users))<>remaining or (select count(*) from appointments where owner_id=any(new_users))<>6
 then raise exception 'Unexpected appointment change';end if;
end $$;
commit;
