-- Host showcase. The same 16 verified demo accounts used by showcase.sql.
begin;
set local timezone='Asia/Karachi';
do $$
declare u uuid[]:=current_setting('petopia.demo_ids')::uuid[]; person uuid; host uuid; k uuid; pet pets;
docs jsonb; title text; amount int; city text; descr text; begin_day date; finish date; status_name text; v vet_profiles;
begin
 if cardinality(u)<>16 or (select count(distinct id) from auth.users where id=any(u) and raw_user_meta_data->>'showcase'='petopia-fyp-v1' and email like 'showcase.%@example.com')<>16
 or (select count(*) from profiles where (id=any(u[4:13]) and role='vendor') or (id=any(u[1:3]||u[14:16]) and role='owner'))<>16
 or exists(select 1 from service_applications where provider=any(u))
 then raise exception 'Check verified demo accounts and services';end if;
 for i in 1..8 loop
  person:=u[i+3];
  select jsonb_object_agg(label,person::text||'/documents/sample-'||replace(lower(label),' ','-')||'.png') into docs
    from unnest(array['ID front','ID back','Selfie','Address proof']) label;
  if i<=3 then
   select * into strict v from vet_profiles where id=person;
   title:=v.clinic;amount:=v.fee;city:=v.city;descr:=v.specialty;
   docs:=docs||jsonb_build_object('Registration',person::text||'/documents/sample-registration.png','Qualification',person::text||'/documents/sample-qualification.png');
  else
   title:=(array['Willow Cat Lodge','Maple House','Saffron Suites','Cedar Courtyard','The Nook'])[i-3];
   amount:=(array[850,1050,900,1200,750])[i-3];
   city:=(array['Islamabad','Islamabad','Lahore','Rawalpindi','Karachi'])[i-3];
   descr:=(array['Quiet cat room, sunny window beds, climbing trees and evening playtime.',
    'Indoor playroom, separate beds and supervised playtime. Cats and dogs stay in separate rooms.',
    'A quiet upstairs cat lounge with high shelves and daily brushing.',
    'Enclosed garden, supervised playtime and a covered courtyard for dogs.',
    'Small quiet room with one guest at a time.'])[i-3];
   docs:=docs||jsonb_build_object('Room photo','/showcase/stay-'||((i-4)%4)||'.jpg');
  end if;
  insert into service_applications(provider,kind,title,city,fee,summary,capacity,species,details,documents,status)
  values(person,case when i<=3 then 'vet' else 'host' end,title,city,amount,descr,case when i=8 then 1 else 3 end,
    case when i in(4,6) then 'Cat' when i=7 then 'Dog' else 'Both' end,
    jsonb_build_object('name',(select full_name from profiles where id=person),'address','Sample house '||i||', Demo Lane, '||city,'phone','000-000-0000'),
    docs,case when i in (3,8) then 'Pending' else 'Approved' end) returning id into host;
  if i between 4 and 7 then
   for j in 1..(case when i=4 then 3 else 2 end) loop
    select * into strict pet from pets where owner_id=u[case when j=1 then 2 when i=4 and j=3 then 3 else 1 end] and species=case when i in (5,7) then 'Dog' else 'Cat' end;
    begin_day:=case when j=1 or i>5 then current_date-15-i*3-j*5 when j=3 then current_date+5 else current_date-1 end;
    finish:=begin_day+4;
    status_name:=case when finish<current_date then 'Completed' when begin_day>current_date then 'Requested' else 'Active' end;
    insert into stays(host_id,host_user,owner_id,pet_id,pet_name,host_name,starts,ends,nightly,status,payment,rating,review,created_at)
    values(host,person,pet.owner_id,pet.id,pet.name,title,begin_day,finish,amount,status_name,
      case status_name when 'Completed' then 'Released' when 'Active' then 'Held' else 'Pending' end,
      case when status_name='Completed' then 4+(i+j)%2 end,case when status_name='Completed' then 'We appreciated the photo updates and clear pickup arrangements.' end,begin_day-7)
    returning id into k;
    insert into stay_notes values(k,'Usual meals at 8 am and 6 pm. Return the blue blanket at pickup.');
    insert into stay_events(stay_id,actor,action,at_time) values(k,pet.owner_id,'Requested',begin_day-7);
    if status_name<>'Requested' then
     insert into stay_events(stay_id,actor,action,at_time) values(k,person,'Accept',begin_day-6),(k,person,'Pet received',begin_day+time '09:00'),(k,pet.owner_id,'Confirm handover',begin_day+time '09:05');
     perform plan_stay_tasks(k);
     update stay_tasks set done_at=due_at,note=case task when 'Photo & mood' then 'Relaxed and settling in.' when 'Activity' then 'Indoor playtime' else 'Ate well, water refreshed' end,
       photo=case when task='Photo & mood' then '/showcase/'||split_part(pet.image_url,'/showcase/',2) end
       where stay_id=k and due_at::date<current_date;
     if status_name='Completed' then
      insert into stay_events(stay_id,actor,action,at_time) values(k,person,'Ready for pickup',finish+time '09:00'),(k,pet.owner_id,'Pet received back',finish+time '10:00');
     end if;
    end if;
   end loop;
  end if;
 end loop;
end $$;
commit;
