-- Owner records and scheduled tasks. Dates are local calendar days, not UTC instants.
create table public.care_entries (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null default auth.uid() references profiles on delete cascade,
 pet_id uuid not null references pets on delete cascade,
 kind text not null check(kind in ('Weight','Expense','Meal','Vaccination','Medication','Visit','Refill','Grooming','Record','Scan')),
 title text not null check(length(trim(title)) between 1 and 4000), day date not null, at_time time,
 amount numeric(12,2) check(amount>0), done boolean not null default false,
 document_path text, created_at timestamptz default now(),
 check(kind not in ('Weight','Expense') or amount is not null)
);
create index care_history on care_entries(owner_id,pet_id,day);
alter table care_entries enable row level security;
create policy personal_care on care_entries for all to authenticated using(owner_id=auth.uid())
 with check(owner_id=auth.uid() and exists(select 1 from pets where id=pet_id and owner_id=auth.uid()));
grant select,insert,update,delete on care_entries to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('pet-records','pet-records',false,5242880,array['application/pdf','image/jpeg','image/png']);
create policy own_records on storage.objects for all to authenticated
using(bucket_id='pet-records' and (storage.foldername(name))[1]=auth.uid()::text)
with check(bucket_id='pet-records' and (storage.foldername(name))[1]=auth.uid()::text);

create table public.vet_profiles(
 id uuid primary key default auth.uid() references profiles on delete cascade,
 clinic text not null check(length(trim(clinic)) between 2 and 120),
 city text not null, specialty text not null, fee integer not null check(fee>=0),
 approved boolean not null default false
);
alter table vet_profiles enable row level security;
create policy directory on vet_profiles for select to authenticated using(approved or id=auth.uid() or is_admin());
create policy apply on vet_profiles for insert to authenticated with check(id=auth.uid() and not approved);
create policy approve on vet_profiles for update to authenticated using(is_admin()) with check(is_admin());
grant select,insert,update(approved) on vet_profiles to authenticated;

create table public.appointment_slots(
 id uuid primary key default gen_random_uuid(), vet_id uuid not null default auth.uid() references vet_profiles on delete cascade,
 starts_at timestamptz not null, unique(vet_id,starts_at)
);
alter table appointment_slots enable row level security;
create policy available on appointment_slots for select to authenticated using(exists(select 1 from vet_profiles where id=vet_id and approved));
create policy schedule on appointment_slots for insert to authenticated with check(vet_id=auth.uid() and starts_at>now() and exists(select 1 from vet_profiles where id=auth.uid() and approved));
grant select,insert on appointment_slots to authenticated;
create table appointments(
 id uuid primary key default gen_random_uuid(), slot_id uuid not null references appointment_slots on delete cascade,
 owner_id uuid not null default auth.uid() references profiles on delete cascade,
 pet_id uuid not null references pets on delete cascade, reason text not null check(length(trim(reason)) between 1 and 500),
 status text not null default 'Requested' check(status in('Requested','Confirmed','Cancelled','Completed'))
);
create unique index one_visit on appointments(slot_id) where status<>'Cancelled';
alter table appointments enable row level security;
create policy visits on appointments for select to authenticated using(owner_id=auth.uid() or exists(select 1 from appointment_slots s where s.id=slot_id and s.vet_id=auth.uid()));
create policy book on appointments for insert to authenticated with check(owner_id=auth.uid() and status='Requested'
 and exists(select 1 from pets p where p.id=pet_id and p.owner_id=auth.uid())
 and exists(select 1 from appointment_slots s where s.id=slot_id and s.starts_at>now() and s.vet_id<>auth.uid()));
create policy cancel_booking on appointments for update to authenticated using(owner_id=auth.uid() and status in ('Requested','Confirmed')) with check(owner_id=auth.uid() and status='Cancelled');
create policy manage_booking on appointments for update to authenticated using(status in ('Requested','Confirmed') and exists(select 1 from appointment_slots s where s.id=slot_id and s.vet_id=auth.uid())) with check(status in ('Confirmed','Cancelled','Completed') and exists(select 1 from appointment_slots s where s.id=slot_id and s.vet_id=auth.uid()));
grant select,insert,update(status) on appointments to authenticated;
create function available_slots() returns setof appointment_slots language sql stable security definer set search_path=public as $$
 select s.* from appointment_slots s join vet_profiles v on v.id=s.vet_id where v.approved and s.starts_at>now()
 and not exists(select 1 from appointments a where a.slot_id=s.id and a.status<>'Cancelled') order by starts_at;
$$;
revoke all on function available_slots() from public;
grant execute on function available_slots() to authenticated;

create table posts(
 id uuid primary key default gen_random_uuid(),author uuid not null default auth.uid() references profiles on delete cascade,
 body text not null check(length(trim(body)) between 1 and 1500), parent_id uuid references posts on delete cascade,
 category text not null default 'Story',created_at timestamptz not null default now()
);
create table post_likes(post_id uuid references posts on delete cascade, user_id uuid default auth.uid() references profiles on delete cascade,primary key(post_id,user_id));
create table post_reports(post_id uuid references posts on delete cascade,user_id uuid default auth.uid() references profiles on delete cascade,primary key(post_id,user_id));
alter table posts enable row level security;
alter table post_likes enable row level security;
alter table post_reports enable row level security;
create policy read_feed on posts for select to authenticated using(true);
create policy publish on posts for insert to authenticated with check(author=auth.uid() and (category<>'Article' or is_admin()));
create policy moderate on posts for delete to authenticated using(author=auth.uid() or is_admin());
create policy read_likes on post_likes for select to authenticated using(true);
create policy like_post on post_likes for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy report on post_reports for insert to authenticated with check(user_id=auth.uid());
create policy resolve on post_reports for all to authenticated using(is_admin()) with check(is_admin());
grant select,insert,delete on posts,post_likes,post_reports to authenticated;

create table personal_products(
 user_id uuid default auth.uid() references profiles on delete cascade,product_id uuid references products on delete cascade,
 kind text check(kind in ('saved','helpful','unhelpful')),primary key(user_id,product_id,kind)
);
create unique index one_vote on personal_products(user_id,product_id) where kind<>'saved';
alter table personal_products enable row level security;
create policy personal on personal_products for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
grant select,insert,delete on personal_products to authenticated;

create table product_reviews(
 user_id uuid default auth.uid() references profiles on delete cascade, product_id uuid references products on delete cascade,
 rating int not null check(rating between 1 and 5), body text not null check(length(trim(body)) between 1 and 500),primary key(user_id,product_id)
);
alter table product_reviews enable row level security;
create policy read_reviews on product_reviews for select to authenticated using(true);
create policy purchase on product_reviews for insert to authenticated with check(user_id=auth.uid() and exists(
 select 1 from orders o join order_items i on o.id=i.order_id where o.owner_id=auth.uid() and o.order_status='Delivered' and i.product_id=product_reviews.product_id));
create policy moderate_reviews on product_reviews for delete to authenticated using(user_id=auth.uid() or is_admin());
grant select,insert,delete on product_reviews to authenticated;

create table notifications(
 id uuid primary key default gen_random_uuid(),recipient uuid not null references profiles on delete cascade,
 message text not null,created_at timestamptz default now(),seen boolean default false
);
alter table notifications enable row level security;
create policy own_notifications on notifications for all to authenticated using(recipient=auth.uid()) with check(recipient=auth.uid());
grant select,update(seen) on notifications to authenticated;
alter publication supabase_realtime add table notifications;
create function notify_change() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if tg_table_name='appointments' then
 insert into notifications(recipient,message) select id,'Appointment · '||new.status from profiles where id in(new.owner_id,(select vet_id from appointment_slots where id=new.slot_id));
 elsif tg_table_name='orders' then
 insert into notifications(recipient,message) values(new.owner_id,'Order '||left(new.id::text,8)||' · '||new.order_status);
 elsif tg_table_name='products' then
 insert into notifications(recipient,message) select user_id,new.name||' · '||new.approval_status from vendor_profiles where id=new.vendor_id;
 end if;
 return new;
end $$;
create trigger visit_notice after insert or update of status on appointments for each row execute function notify_change();
create trigger order_notice after insert or update of order_status on orders for each row execute function notify_change();
create trigger product_notice after update of approval_status on products for each row when (new.approval_status<>old.approval_status) execute function notify_change();
