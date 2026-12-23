-- Petopia FYP fixture. The caller supplies the verified UUIDs of the new demo accounts
-- in signup order through petopia.demo_ids. No production login secrets belong here.
begin;
set local timezone='Asia/Karachi';
do $demo$
declare
 u uuid[]:=current_setting('petopia.demo_ids')::uuid[];
 vets uuid[]:=u[4:6];
 shops uuid[]:='{}'; animals uuid[]:='{}'; foods uuid[]:='{}';
 names text[]:=array['Pawloom','Purrvale','Tails & Tide','Nibblefolk','Little Meadow','Mellow Bowl','Bark & Bloom'];
 towns text[]:=array['Islamabad','Lahore','Karachi','Rawalpindi','Islamabad','Lahore','Peshawar'];
 blurbs text[]:=array['Small-batch dry recipes for dogs, packed in Islamabad.','Indoor cat kibble and resealable everyday blends.','Single-serve tins and slow-cooked recipes for cats and dogs.','Pocket-sized training rewards and crunchy bites.','A collection of smaller kibble shapes for growing pets.','Short ingredient lists and single-protein recipe collections.','A new neighbourhood pet pantry.'];
 category_names text[]:=array['Dog Dry Food','Cat Dry Food','Wet Food','Organic Treats','Puppy & Kitten','Sensitive Stomach'];
 flavors text[]:=array['Chicken','Salmon','Lamb','Beef','Tuna','Chicken','Salmon','Turkey','Tuna','Salmon','Beef','Chicken','Pumpkin','Beef','Fish','Chicken','Chicken','Salmon','Lamb','Turkey','Salmon','Chicken','Duck','Tuna'];
 sides text[]:=array['Brown rice, pumpkin, flaxseed','Oats, sweet potato, peas','Rice, rosemary, carrots','Barley, peas, sunflower oil','Rice, chicory, sunflower oil','Pumpkin, rice, flaxseed','Oats, peas, carrot','Brown rice, cranberry, peas','Tuna broth, rice, carrot','Salmon broth, peas, pumpkin','Beef broth, carrot, potato','Chicken broth, rice, peas','Oat flour, cinnamon, apple','Potato starch, parsley, carrot','Rice flour, pumpkin, salmon oil','Oat flour, rice, pumpkin','Rice, carrot, sunflower oil','Pumpkin, rice, salmon oil','Peas, rice, flaxseed','Rice, pumpkin, sunflower oil','Sweet potato, rice, flaxseed','Rice, peas, carrot','Brown rice, pumpkin, peas','Rice, sunflower oil, carrot'];
 prices int[]:=array[2890,3450,3690,3150,2490,2350,2750,2650,420,465,580,530,690,850,730,770,3200,3350,3650,3490,3850,3420,4100,3650];
 pet_names text[]:=array['Luna','Bruno','Milo','Koda','Oreo','Maple','Misty','Shadow','Snow','Simba','Ginger','Atlas'];
 breeds text[]:=array['Persian','Golden Retriever','Domestic Shorthair','Siberian Husky','Tuxedo','Beagle','British Shorthair','Labrador','Persian','Golden Retriever','Tabby','Siberian Husky'];
 weights numeric[]:=array[4.2,28,5,22,4.6,11,5.5,27,4.1,30,4.9,23];
 base text:='https://petopia-sandy.vercel.app/showcase/';
 pid uuid; v uuid; x uuid; y uuid; oid uuid; sid uuid; pm uuid; buyer uuid;
 cat_id uuid; sp text; label text; pack int; kind text; stat text; unit_cost numeric; qty int; steps int;
 dt timestamptz; stamp timestamptz:=now(); pt text; dayno int; idx int; ct int;
 phases text[]:=array['Pending','Confirmed','Processing','Shipped','Delivered'];
begin
 if cardinality(u)<>16 or (select count(distinct id) from auth.users where id=any(u) and raw_user_meta_data->>'showcase'='petopia-fyp-v1' and email like 'showcase.%@example.com')<>16
 or (select count(*) from profiles where (id=any(u[1:3]||u[14:16]) and role='owner') or (id=any(u[4:13]) and role='vendor'))<>16
 then raise exception 'Demo accounts missing or not verified';end if;
 if exists(select 1 from vendor_profiles where user_id=any(u)) or exists(select 1 from pets where owner_id=any(u)) then raise exception 'Showcase already initialized';end if;
 -- Map the three extra customer accounts to the second half of the owner dataset.
 u[4:6]:=u[14:16];
 for i in 1..13 loop
 update profiles set phone='0300-00000'||lpad(i::text,2,'0'),avatar_url=base||'pet-'||(1+(i-1)%8)||'.jpg' where id=u[i];
 end loop;
 for i in 1..7 loop
 insert into vendor_profiles(user_id,business_name,business_description,contact_information,approval_status,created_at)
 values(u[6+i],names[i],blurbs[i]||' FYP demonstration store.',towns[i]||' · Demo store '||i,case when i=7 then 'pending' else 'approved' end,stamp-(210-i)*interval '1 day') returning id into v;
 shops:=array_append(shops,v);
 end loop;
 for i in 1..24 loop
 idx:=(i-1)/4+1;
 select id into strict cat_id from categories where name=category_names[idx];
 sp:=case when i in (5,6,7,8,9,10,15,16,18,20,22,24) then 'Cat' else 'Dog' end;
 pack:=case when i in(9,10) then 85 when i in (11,12) then 400 when idx=4 then 100 when idx=2 then 1500 else 2000 end;
 kind:=(array['Dry Dog Food','Dry Cat Food','Stew for '||sp||'s','Crunchy '||sp||' Treats',case when sp='Cat' then 'Kitten Kibble' else 'Puppy Kibble' end,sp||' Dry Blend'])[idx];
 label:=names[idx]||' · '||flavors[i]||' '||kind;
 pid:=('dec02126-0001-4000-8000-'||lpad(i::text,12,'0'))::uuid;
 foods:=array_append(foods,pid);
 insert into products(id,vendor_id,category_id,name,species,description,ingredients,nutritional_information,price,stock_quantity,pack_grams,expires_on,image_url,approval_status,created_at)
 values(pid,shops[idx],cat_id,label,sp,flavors[i]||' with '||lower(sides[i])||'. '||
 (array['Crunchy bites in a resealable bag.','Small pieces for everyday bowls.','Tender chunks served in broth.','Bite-sized rewards in a pocket pouch.','Mini kibble in a family-size pack.','Simple recipe with a short ingredient list.'])[idx]||' '||pack||' g. Sample listing for academic demonstration only.',
 flavors[i]||', '||sides[i],
 'Illustrative label per 100 g · Protein '||(case idx when 3 then 9 when 4 then 15 else 25 end+i%5)||'% · Fat '||(case when idx=3 then 4 else 10 end+i%4)||'% · Fibre '||(1+i%3)||'% · Moisture '||(case when idx=3 then 77 else 9 end)||'%',
 prices[i],case when i%4=0 then 4 else 18+(i*11)%52 end,pack,current_date+case when i%4=0 then 19 else 180+i*3 end,base||'food-'||i||'.jpg','approved',
 stamp-interval '198 days'+(i*7%25)*interval '1 hour');
 update products set gallery=array[base||'label-'||i||'.png'] where id=pid;
 if i%4 in(1,2) then
 insert into products(vendor_id,category_id,name,species,description,ingredients,nutritional_information,price,stock_quantity,pack_grams,expires_on,image_url,approval_status,rejection_reason)
 select vendor_id,category_id,name||' · Twin pack',species,'Two sealed packs. '||description,ingredients,nutritional_information,price*1.85,12,pack_grams*2,expires_on,image_url,
 case when i%4=1 then 'pending' else 'rejected' end,case when i%4=2 then 'Add a photograph of both packs and confirm the total weight.' end from products where id=pid;
 end if;
 end loop;
 insert into coupons values ('PAWS10',10,current_date+60),('MEOW15',15,current_date+30),('FETCH5',5,current_date+90);
 for i in 1..12 loop
 buyer:=u[(i+1)/2];
 sp:=case when i%2=1 then 'Cat' else 'Dog' end;
 insert into pets(owner_id,name,species,breed,age,weight,gender,allergies,dietary_preferences,image_url,created_at)
 values(buyer,pet_names[i],sp,breeds[i],1+i%6,weights[i],case when i%2=1 then 'Female' else 'Male' end,
 case when i=1 then 'Chicken' when i%2=0 then 'Wheat' else 'Beef' end,
 case when i%2=1 then 'Salmon tuna rice' else 'Lamb rice pumpkin' end,base||'pet-'||(1+(i-1)%8)||'.jpg',stamp-(160-i)*interval '1 day')returning id into x;
 animals:=array_append(animals,x);
 insert into care_entries(owner_id,pet_id,kind,title,day,amount,done)
 select buyer,x,'Weight','Weekly weigh-in',current_date-j*7,weights[i]-j*case when sp='Dog' then .13 else .03 end,true from generate_series(0,7) j;
 insert into care_entries(owner_id,pet_id,kind,title,day,at_time,amount,done)values
 (buyer,x,'Meal','Breakfast · usual bowl',current_date,'08:30',null,true),
 (buyer,x,'Meal','Evening meal · check portions on pack',current_date,'18:30',null,false),
 (buyer,x,'Grooming','Brush coat and clean bedding',current_date+1,'10:00',null,false),
 (buyer,x,'Vaccination','Review vaccination card with clinic',current_date+3,'11:30',null,false),
 (buyer,x,'Medication','Review existing prescription with vet',current_date+4,'14:00',null,false),
 (buyer,x,'Visit','Routine checkup notes',current_date-16,'12:00',null,true),
 (buyer,x,'Refill','Check remaining food and reorder',current_date+2,'09:00',null,false),
 (buyer,x,'Record','Sample wellness record · weight logged, next appointment planned.',current_date-15,null,null,true),
 (buyer,x,'Scan',case when sp='Cat' then 'Tuna, rice, chicory, sunflower oil' else 'Lamb, rice, rosemary, carrots' end,current_date-1,null,null,true),
 (buyer,x,'Expense','Food and treats',current_date,null,2250+50*i,true),
 (buyer,x,'Expense','Grooming supplies',date_trunc('month',current_date)::date,null,650+i*10,true),
 (buyer,x,'Expense','Routine visit',current_date-30,null,1400+i*40,true);
 end loop;
 for i in 1..6 loop
 insert into personal_products(user_id,product_id,kind)select u[i],foods[j],'saved' from generate_series(1,24)j where (j+i)%4=0;
 insert into personal_products(user_id,product_id,kind)values(u[i],foods[5],'helpful'),(u[i],foods[3],'helpful');
 end loop;
 -- Create two delivered purchases per product and a recent queue for every shop.
 for i in 1..6 loop
 for j in 0..16 loop
 idx:=(i-1)*4+1+j%4;
 buyer:=u[1+(i+j)%6];
 unit_cost:=prices[idx];qty:=1+(i+j)%2;
 dayno:=case when j<12 then 6+j*15+(i*2)%10 else 16-j end;
 dt:=stamp-dayno*interval '1 day'-(i*45+j)*interval '1 minute';
 stat:=case when j<12 then 'Delivered' else (array['Cancelled','Shipped','Processing','Confirmed','Pending'])[j-11] end;
 insert into orders(owner_id,total_amount,delivery_address,payment_status,order_status,created_at,checkout_id)
 values(buyer,unit_cost*qty,'Demo address · Block '||chr(65+(i+j)%6)||', '||towns[1+(i+j)%6],
 case when stat='Delivered' then 'paid' else 'unpaid' end,stat,dt,gen_random_uuid())returning id into oid;
 insert into order_items(order_id,product_id,quantity,unit_price_snapshot,subtotal)values(oid,foods[idx],qty,unit_cost,unit_cost*qty);
 steps:=coalesce(array_position(phases,stat),2);
 update order_events set created_at=dt+(steps-1)*interval '3 hours' where order_id=oid;
 insert into order_events(order_id,status,created_at)select oid,phases[n],dt+(n-1)*interval '3 hours' from generate_series(1,steps-1)n;
 update notifications set created_at=dt+(steps-1)*interval '3 hours',seen=j<14 where recipient=buyer and message='Order '||left(oid::text,8)||' · '||stat;
 if stat='Delivered' then
 insert into product_reviews(user_id,product_id,rating,body) values(buyer,foods[idx],case when (i+j)%4=1 or j between 4 and 7 then 4 else 5 end,
 (array['The parcel arrived neatly packed. The size matched the listing.','The ingredients were easy to compare before checkout.','The packaging was intact and the weight matched the description.','Our reorder arrived on time. I would like more pack sizes.','Useful pack size for our two-pet household.','The seal held up well in transit. A bigger label would help.','Clear price and quick updates from the store.','The expiry date was easy to find on the pack.','Good packaging and the shop confirmed the order promptly.','The product photo matched the parcel.','A convenient size to keep in our kitchen cupboard.','The shop answered my question about pack weight before delivery.'])[(j+i)%12+1]);
 if j=0 then insert into return_requests(order_id,reason,status) values(oid,'Outer packaging dented on arrival · demo request','Requested');end if;
 end if;
 end loop;
 insert into notifications(recipient,message)values(u[i+6],'New COD order · ready for confirmation'),(u[i+6],'Inventory alert · one item has only 4 packs left'),(u[i+6],'Review requested for the twin pack');
 end loop;
 -- Clinic operations belong to dedicated vendor accounts.
 for i in 1..3 loop
 insert into vet_profiles(id,clinic,city,specialty,fee,approved)values(vets[i],(array['Hillside Pet Clinic','Canal Road Animal Care','Harbour Paws Clinic'])[i],towns[i],(array['Cat and dog wellness','Routine checkups and follow-ups','New pet consultations'])[i],1200+300*i,i<3);
 if i<3 then
 for j in 1..14 loop
 insert into appointment_slots(vet_id,starts_at)values(vets[i],(current_date+case when j<=3 then j-12 else j-3 end)+time '11:00'+i*interval '1 hour')returning id into sid;
 if j<=6 then
 idx:=(case when i=1 then (array[1,3,5,2,3,6]) else (array[2,4,6,1,4,5]) end)[j];
 insert into appointments(slot_id,owner_id,pet_id,reason,status)values(sid,u[idx],animals[2*idx-(i%2)],(array['Wellness review','Weight chart review','New pet visit','Routine follow-up','Vaccination card review','General checkup'])[j],case when j<=3 then 'Completed' when j=4 then 'Confirmed' else 'Requested' end);
 end if;
 end loop;
 end if;
 end loop;
 -- Posts and replies are fictional. Location links indicate general areas only.
 for i in 1..10 loop
 pm:=('dec02126-0004-4000-8000-'||lpad(i::text,12,'0'))::uuid;
 idx:=((i-1)%8)/2+1;
 insert into posts(id,author,body,category,area,created_at)values(pm,u[idx],
 (array['Luna finally chose the window hammock over the cardboard box. What is your cat’s favourite sunny spot?',
 'Bruno finished his first full loop of the walking trail this morning. We are keeping a little photo diary of each outing.',
 'I tried comparing three food labels side by side. Seeing pack weight next to price made it much easier to plan our monthly shop.',
 'Does anyone have a good way to organise grooming tools? Koda has taken over the entire drawer.',
 'Oreo’s blue collar is missing after a walk near the park. Demo lost-and-found exercise only.',
 'Found a red lead near the walking track. This is a simulated report for the FYP demo.',
 'Misty will sit through brushing if I leave her favourite blanket on the chair. What works for you?',
 'Shadow learned to bring his lead when he hears the word walk. We are practising putting it back now.',
 'A simple pet diary: record the date, the activity and one observation. The care journal keeps these entries together for the next clinic visit.',
 'How to compare pack prices: divide the total price by the weight in kilograms. A smaller sticker price can still mean a higher cost per kilogram.'])[i],
 (array['Story','Story','Nutrition','Grooming','Lost','Found','Grooming','Training','Article','Article'])[i],
 case i when 5 then 'F-9 Park, Islamabad' when 6 then 'Model Town Park, Lahore' end,stamp-i*interval '4 hours');
 insert into post_likes(user_id,post_id) select u[n],pm from generate_series(1,2+i%5)n;
 insert into posts(author,body,parent_id,category,created_at) values(u[1+(idx+2)%6],(array['The top shelf of the bookcase wins here!','I love the photo diary idea.','The price per kg view helped me too.','A hanging organiser keeps our brushes together.','Noted for the demo map.','The area link opens correctly.','We use an old towel by the window.','That deserves a spot in the photo diary!','I keep my reminders next to the visit notes.','Saved this for our next shopping trip.'])[i],pm,'Reply',stamp-i*interval '4 hours'+interval '1 hour');
 if i in(5,6) then insert into post_reports(post_id,user_id)values(pm,u[6]);end if;
 end loop;
 insert into notifications(recipient,message) select id,'FYP demo · shop and clinic approvals are waiting' from profiles where role='admin';
 insert into audit_log(resource,action,target) values ('showcase','DEMO IMPORT','Six stores and 24 approved product samples');
 update platform_settings set announcement='FYP demo · Try PAWS10 for 10% off. All orders, reviews and clinic bookings are simulated.' where id and announcement='';
 select count(*) into ct from product_reviews where product_id=any(foods);
 if ct<>72 then raise exception 'Incomplete review data';end if;
end $demo$;
commit;
