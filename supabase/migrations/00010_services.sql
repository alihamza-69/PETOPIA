-- Service permissions are independent of shop approval. Only RPCs write private applications.
create table public.service_applications(
 id uuid primary key default gen_random_uuid(), provider uuid not null references profiles,
 kind text not null check(kind in ('host','vet')), unique(provider,kind),
 title text not null check(length(trim(title)) between 2 and 90),
 city text not null check(length(trim(city)) between 2 and 60),
 fee int not null check(fee between 1 and 1000000),
 summary text not null check(length(trim(summary)) between 2 and 300),
 capacity int not null check(capacity between 1 and 20),
 species text not null check(species in ('Cat','Dog','Both')),
 details jsonb not null, documents jsonb not null,
 status text not null default 'Pending' check(status in ('Pending','Changes requested','Approved','Rejected','Suspended')),
 reason text not null default '',updated_at timestamptz not null default now()
);
alter table service_applications enable row level security;
revoke all on service_applications from anon,authenticated;
grant select on service_applications to authenticated;
create policy inspect_service on service_applications for select to authenticated using(provider=auth.uid() or is_admin());
create trigger admin_audit after insert or update on service_applications for each row execute function log_admin_action();

-- Old direct writes bypassed review. Clinic directory, history and Android booking reads stay compatible.
revoke insert,update on vet_profiles from authenticated;
revoke insert(clinic,city,specialty,fee),update(approved) on vet_profiles from authenticated;
drop policy apply on vet_profiles;
drop policy approve on vet_profiles;
alter policy schedule on appointment_slots with check(vet_id=auth.uid() and starts_at>now()
 and exists(select 1 from profiles where id=auth.uid() and role='vendor')
 and exists(select 1 from vet_profiles where id=auth.uid() and approved));
alter policy book on appointments with check(owner_id=auth.uid() and status='Requested'
 and exists(select 1 from profiles where id=auth.uid() and role='owner')
 and exists(select 1 from pets where id=pet_id and owner_id=auth.uid())
 and exists(select 1 from appointment_slots s join vet_profiles v on s.vet_id=v.id
 where s.id=slot_id and s.starts_at>now() and s.vet_id<>auth.uid() and v.approved));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('service-files','service-files',false,5242880,array['image/jpeg','image/png','application/pdf']);
create policy upload_service on storage.objects for insert to authenticated with check(
 bucket_id='service-files' and split_part(name,'/',1)=auth.uid()::text and
 exists(select 1 from profiles where id=auth.uid() and role='vendor'));

create function submit_service(p_kind text,p_info jsonb,p_docs jsonb) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid:=auth.uid(); k text; keys text[]:=array['ID front','ID back','Selfie','Address proof'];
begin
 if not exists(select 1 from profiles where id=u and role='vendor') then raise exception 'Vendor account required';end if;
 if p_kind='host' then keys:=keys||array['Room photo'];
 else keys:=keys||array['Qualification','Registration'];end if;
 foreach k in array keys loop
  if not exists(select 1 from storage.objects where bucket_id='service-files' and name=p_docs->>k
   and split_part(name,'/',1)=u::text and split_part(name,'/',2)=case when k='Room photo' then 'rooms' else 'documents' end)
   then raise exception 'Missing upload: %',k;end if;
 end loop;
 if length(trim(coalesce(p_info->>'address','')))<4 or length(trim(coalesce(p_info->>'phone','')))<7
 or length(trim(coalesce(p_info->>'name','')))<2 then raise exception 'Complete your contact details'; end if;
 insert into service_applications(provider,kind,title,city,summary,fee,capacity,species,details,documents)
 values(u,p_kind,p_info->>'title',p_info->>'city',p_info->>'summary',(p_info->>'fee')::int,
 coalesce((p_info->>'capacity')::int,1),coalesce(p_info->>'species','Both'),p_info,p_docs)
 on conflict(provider,kind) do update set title=excluded.title,city=excluded.city,summary=excluded.summary,
 fee=excluded.fee,capacity=excluded.capacity,species=excluded.species,details=excluded.details,documents=excluded.documents,
 status='Pending',reason='',updated_at=now() where service_applications.status in ('Changes requested','Rejected');
 if not found then raise exception 'Already submitted or suspended';end if;
 insert into notifications(recipient,message) select id,'New '||p_kind||' application awaiting review' from profiles where role='admin';
end $$;

create function review_service(p_id uuid,p_status text,p_reason text) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare a service_applications;
begin
 if not coalesce(is_admin(),false) then raise exception 'Admin only';end if;
 select * into strict a from service_applications where id=p_id for update;
 if not exists(select 1 from profiles where id=a.provider and role='vendor') or a.provider=auth.uid() then raise exception 'Invalid provider';end if;
 if not ((a.status='Pending' and p_status in ('Approved','Rejected','Changes requested'))
 or (a.status='Approved' and p_status='Suspended') or (a.status='Suspended' and p_status='Approved'))
 then raise exception 'Review already processed';end if;
 if p_status<>'Approved' and coalesce(length(trim(p_reason)),0)<3 then raise exception 'Give a reason';end if;
 update service_applications set status=p_status,reason=left(coalesce(p_reason,''),500),updated_at=now() where id=p_id;
 if a.kind='vet' and p_status in ('Approved','Suspended') then
 insert into vet_profiles(id,clinic,city,specialty,fee,approved)
 values(a.provider,a.title,a.city,left(a.summary,100),a.fee,p_status='Approved')
 on conflict(id) do update set approved=excluded.approved,clinic=excluded.clinic,city=excluded.city,specialty=excluded.specialty,fee=excluded.fee;
 end if;
 insert into notifications(recipient,message) values(a.provider,a.title||' · '||p_status||' '||left(coalesce(p_reason,''),240));
end $$;

create table host_breaks(
 id uuid primary key default gen_random_uuid(), host_id uuid not null references service_applications,
 starts date not null, ends date not null check(ends>starts)
);
create table stays(
 id uuid primary key default gen_random_uuid(),host_id uuid not null references service_applications,host_user uuid not null references profiles,
 owner_id uuid not null references profiles,pet_id uuid not null references pets,pet_name text not null,host_name text not null,
 starts date not null,ends date not null,extra_until date,
 nightly int not null check(nightly>0),total int generated always as ((ends-starts)*nightly) stored,
 status text not null default 'Requested' check(status in ('Requested','Confirmed','Received','Active','Ready','Completed','Cancelled')),
 payment text not null default 'Pending' check(payment in ('Pending','Held','Released','Refunded')),
 issue text, resolution text, rating int check(rating between 1 and 5),review text,
 created_at timestamptz default now(),check(ends-starts between 1 and 90),check(owner_id<>host_user)
);
create index stays_host_days on stays(host_id,starts,ends);
create index stays_pet on stays(pet_id);
create table stay_notes(stay_id uuid primary key references stays on delete cascade, instructions text not null);
create table stay_events(id uuid primary key default gen_random_uuid(),stay_id uuid not null references stays on delete cascade,
 actor uuid,action text not null,at_time timestamptz default clock_timestamp());
create table stay_tasks(id uuid primary key default gen_random_uuid(),stay_id uuid not null references stays on delete cascade,
 task text not null,due_at timestamptz not null,done_at timestamptz,alerted boolean default false,
 note text,photo text,unique(stay_id,task,due_at));
alter table stays enable row level security;
alter table host_breaks enable row level security;
alter table stay_events enable row level security;
alter table stay_tasks enable row level security;
alter table stay_notes enable row level security;
revoke all on stays,stay_notes,host_breaks,stay_tasks,stay_events from authenticated,anon;
grant select on stays,host_breaks,stay_tasks,stay_events,stay_notes to authenticated;
create policy participants on stays for select to authenticated using(auth.uid() in (owner_id,host_user) or is_admin());
create policy private_notes on stay_notes for select to authenticated using(exists(select 1 from stays where id=stay_id and
 (owner_id=auth.uid() or (host_user=auth.uid() and status in ('Confirmed','Received','Active','Ready')))));
create policy own_calendar on host_breaks for select to authenticated using(exists(select 1 from service_applications where id=host_id and provider=auth.uid()));
create policy timeline on stay_events for select to authenticated using(exists(select 1 from stays where id=stay_id));
create policy care_log on stay_tasks for select to authenticated using(exists(select 1 from stays where id=stay_id and
 (owner_id=auth.uid() or is_admin() or status in ('Active','Ready'))));
create trigger admin_audit after update on stays for each row execute function log_admin_action();

create function can_read_stay_file(p_path text) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select 1 from service_applications where status='Approved' and kind='host' and documents->>'Room photo'=p_path and
 split_part(p_path,'/',2)='rooms') or exists(select 1 from stay_tasks t join stays s on s.id=t.stay_id where t.photo=p_path
 and (s.owner_id=auth.uid() or (s.host_user=auth.uid() and s.status in ('Active','Ready'))))
$$;
create policy service_download on storage.objects for select to authenticated using(bucket_id='service-files' and
 (is_admin() or (split_part(name,'/',1)=auth.uid()::text and split_part(name,'/',2) in ('documents','rooms')) or can_read_stay_file(name)));

-- Minimum number of free spaces across every night, with checkout day excluded.
create function free_spaces(h uuid,d date,e date,skip_id uuid default null) returns int
language sql stable security definer set search_path=public,pg_temp as $$
 select case when e-d not between 1 and 90 or exists(select 1 from host_breaks where host_id=h and starts<e and ends>d)
 then 0 else (select capacity from service_applications where id=h) -
 (select coalesce(max(used),0)::int from (select count(*) used from stays s cross join generate_series(0,least(89,e-d-1)) n
 where s.host_id=h and s.id is distinct from skip_id and s.status in ('Confirmed','Received','Active','Ready')
 and s.starts<=d+n and s.ends>d+n group by n) nights) end
$$;
create function host_directory(p_start date,p_end date) returns table(id uuid,title text,city text,fee int,summary text,capacity int,species text,
 room text,spaces int,reviews jsonb) language sql stable security definer set search_path=public,pg_temp as $$
 select a.id,a.title,a.city,a.fee,a.summary,a.capacity,a.species,a.documents->>'Room photo',free_spaces(a.id,p_start,p_end),
 coalesce((select jsonb_agg(jsonb_build_object('stars',s.rating,'body',s.review)) from stays s where s.host_id=a.id and s.rating is not null),'[]'::jsonb)
 from service_applications a where a.status='Approved' and a.kind='host' and p_end-p_start between 1 and 90
$$;
create function host_calendar(p_host uuid,p_start date,p_end date,p_remove uuid default null) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 perform 1 from service_applications where id=p_host and kind='host' and status='Approved' and provider=auth.uid() for update;
 if not found then raise exception 'Approved host required';end if;
 if p_remove is not null then delete from host_breaks where id=p_remove and host_id=p_host;return;end if;
 if p_end<=p_start or exists(select 1 from stays where host_id=p_host and status in ('Confirmed','Received','Active','Ready')
 and starts<p_end and ends>p_start) then raise exception 'Invalid dates or existing reservation';end if;
 insert into host_breaks(host_id,starts,ends)values(p_host,p_start,p_end);
end $$;
create function stay_contact(p_stay uuid) returns table(address text,phone text,allergies text)
language sql stable security definer set search_path=public,pg_temp as $$
 select a.details->>'address',a.details->>'phone',p.allergies from stays s join pets p on s.pet_id=p.id
 join service_applications a on s.host_id=a.id where s.id=p_stay and auth.uid() in(s.owner_id,s.host_user)
 and s.status in ('Confirmed','Received','Active','Ready')
$$;

create function request_stay(p_host uuid,p_pet uuid,p_start date,p_end date,p_notes text) returns uuid
language plpgsql security definer set search_path=public,pg_temp as $$
declare a service_applications; p pets; k uuid;
begin
 select * into strict p from pets where id=p_pet and owner_id=auth.uid() for update;
 select * into strict a from service_applications where id=p_host and kind='host' and status='Approved';
 if not exists(select 1 from profiles where id=auth.uid() and role='owner') or a.species not in ('Both',p.species)
 or p_start<(now() at time zone 'Asia/Karachi')::date or p_end-p_start not between 1 and 90
 or length(trim(p_notes)) not between 2 and 800 or free_spaces(a.id,p_start,p_end)<1
 then raise exception 'Check pet, availability and dates (1–90 nights)';end if;
 if exists(select 1 from stays where pet_id=p.id and status not in ('Cancelled','Completed')
 and starts<p_end and ends>p_start) then raise exception 'This pet already has an overlapping stay or request';end if;
 insert into stays(host_id,host_user,host_name,owner_id,pet_id,pet_name,starts,ends,nightly)
 values(a.id,a.provider,a.title,p.owner_id,p.id,p.name,p_start,p_end,a.fee) returning id into k;
 insert into stay_notes values(k,p_notes);
 insert into stay_events(stay_id,actor,action) values(k,auth.uid(),'Requested');
 insert into notifications(recipient,message) values(a.provider,'New boarding request · '||p.name);
 return k;
end $$;

create function plan_stay_tasks(k uuid) returns void language sql security definer set search_path=public,pg_temp as $$
 insert into stay_tasks(stay_id,task,due_at)
 select s.id,t.label,(s.starts+n+t.due) at time zone 'Asia/Karachi'
 from stays s cross join lateral generate_series(0,s.ends-s.starts-1)n
 cross join (values ('Meal & water',time '18:00'),('Activity',time '19:00'),('Photo & mood',time '20:00')) t(label,due)
 where s.id=k on conflict do nothing
$$;

create function stay_action(p_id uuid,p_action text,p_note text default '',p_until date default null,p_stars int default null)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare s stays; a service_applications; u uuid:=auth.uid(); own boolean; host boolean; until_day date;
 today date:=(now() at time zone 'Asia/Karachi')::date;
begin
 select * into strict s from stays where id=p_id and (u in(owner_id,host_user) or is_admin()) for update;
 own:=u=s.owner_id;host:=u=s.host_user;
 -- Lock the pet and provider before checking appointment conflicts and calendar capacity.
 if p_action in ('Accept','Approve extension') then
  perform 1 from pets where id=s.pet_id for update;
  select * into strict a from service_applications where id=s.host_id and status='Approved' for update;
  until_day:=case when p_action='Accept' then s.ends else s.extra_until end;
  if until_day is null or until_day<=today or free_spaces(s.host_id,s.starts,until_day,s.id)<1
  or exists(select 1 from stays where pet_id=s.pet_id and id<>s.id and status in ('Confirmed','Received','Active','Ready')
   and starts<until_day and ends>s.starts) then raise exception 'Dates unavailable';end if;
 end if;
 if host and p_action='Accept' and s.status='Requested' and s.starts>=today then
  s.status:='Confirmed';s.payment:='Held';
 elsif p_action='Cancel' and (host or own) and s.status in ('Requested','Confirmed') and s.issue is null then
  s.status:='Cancelled';s.payment:='Refunded';
 elsif host and p_action='Pet received' and s.status='Confirmed' and today>=s.starts and today<s.ends then
  s.status:='Received';
 elsif own and p_action='Confirm handover' and s.status='Received' then
  s.status:='Active';
 elsif host and p_action='Ready for pickup' and s.status='Active' then
  s.status:='Ready';s.extra_until:=null;
 elsif own and p_action='Pet received back' and s.status='Ready' then
  s.status:='Completed';if s.issue is null and s.payment='Held' then s.payment:='Released';end if;
 elsif own and p_action='Extend' and s.status='Active' and p_until>s.ends and p_until-s.starts<=90 and s.extra_until is null then
  s.extra_until:=p_until;
 elsif host and p_action in ('Approve extension','Decline extension') and s.status='Active' and s.extra_until is not null then
  if p_action='Approve extension' then s.ends:=s.extra_until;end if;s.extra_until:=null;
 elsif (own or host) and p_action='Report' and s.status in ('Confirmed','Received','Active','Ready')
  and s.issue is null and length(trim(p_note)) between 3 and 600 then
  s.issue:=p_note;
  insert into notifications(recipient,message) select id,'Boarding issue · '||s.host_name from profiles where role='admin';
 elsif is_admin() and p_action in ('Resolve','Refund') and s.issue is not null and length(trim(p_note)) between 3 and 600 then
  s.resolution:=p_note;s.issue:=null;
  if p_action='Refund' then s.payment:='Refunded';
  elsif s.status='Completed' then s.payment:='Released';end if;
 elsif own and p_action='Review' and s.status='Completed' and s.rating is null and p_stars between 1 and 5 then
  s.rating:=p_stars;s.review:=left(p_note,400);
 else raise exception 'Action unavailable. Refresh the stay and check its status.';end if;
 update stays set status=s.status,payment=s.payment,ends=s.ends,extra_until=s.extra_until,issue=s.issue,
 resolution=s.resolution,rating=s.rating,review=s.review where id=s.id;
 if p_action in ('Confirm handover','Approve extension') then perform plan_stay_tasks(s.id);end if;
 insert into stay_events(stay_id,actor,action)values(s.id,u,p_action||case when p_action in ('Report','Resolve','Refund') then ' · '||p_note else '' end);
 insert into notifications(recipient,message)values(s.owner_id,s.pet_name||' · '||p_action),(s.host_user,s.pet_name||' · '||p_action);
end $$;

create function complete_stay_task(p_task uuid,p_note text,p_photo text default null) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare t stay_tasks;s stays;
begin
 select * into strict t from stay_tasks where id=p_task and done_at is null for update;
 select * into strict s from stays where id=t.stay_id and host_user=auth.uid() and status='Active' for update;
 if (t.due_at at time zone 'Asia/Karachi')::date>(now() at time zone 'Asia/Karachi')::date then raise exception 'Future task';end if;
 if (t.task='Photo & mood' and p_photo is null) or (p_photo is not null and not exists(select 1 from storage.objects
 where bucket_id='service-files' and name=p_photo and split_part(name,'/',1)=auth.uid()::text and split_part(name,'/',2)='updates'
 and split_part(name,'/',3)=s.id::text)) then raise exception 'Attach a photo for this stay';end if;
 update stay_tasks set done_at=now(),note=left(p_note,400),photo=p_photo where id=t.id;
 insert into notifications(recipient,message)values(s.owner_id,s.pet_name||' · '||t.task||' updated');
end $$;

create function alert_late_care() returns void language sql security definer set search_path=public,pg_temp as $$
 with late as (
 update stay_tasks t set alerted=true from stays s where s.id=t.stay_id and s.status='Active' and not t.alerted
 and t.done_at is null and t.due_at<now()-interval '30 minutes'
 returning s.owner_id,s.host_user,s.pet_name,t.task)
 insert into notifications(recipient,message)
 select recipient,pet_name||' · '||task||' update overdue' from late cross join lateral unnest(array[owner_id,host_user]) recipient
$$;
do $$
declare f regprocedure;
begin
 for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname in
 ('submit_service','review_service','can_read_stay_file','free_spaces','host_directory','host_calendar','request_stay',
 'plan_stay_tasks','stay_action','complete_stay_task','alert_late_care','stay_contact') loop
  execute format('revoke all on function %s from public,anon,authenticated',f);
  if (select proname from pg_proc where oid=f) not in ('free_spaces','plan_stay_tasks','alert_late_care') then
   execute format('grant execute on function %s to authenticated',f);
  end if;
 end loop;
end $$;
do $$ begin
 if exists(select 1 from pg_available_extensions where name='pg_cron') then
  create extension if not exists pg_cron;
  perform cron.schedule('petopia-stay-reminders','*/5 * * * *','select public.alert_late_care()');
 end if;
end $$;
