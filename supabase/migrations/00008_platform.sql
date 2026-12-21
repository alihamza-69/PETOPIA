create table platform_settings(
 id boolean primary key default true check(id), announcement text not null default '' check(length(announcement)<=250),
 community_open boolean not null default true
);
insert into platform_settings default values;
alter table platform_settings enable row level security;
create policy read_settings on platform_settings for select to authenticated using(true);
create policy edit_settings on platform_settings for update to authenticated using(is_admin()) with check(is_admin());
grant select,update on platform_settings to authenticated;
alter policy publish on posts with check(author=auth.uid() and (is_admin() or (category<>'Article' and exists(select 1 from platform_settings where community_open))));
alter table posts add column area text check(length(area)<=90);
create table audit_log(id uuid primary key default gen_random_uuid(),actor uuid,resource text not null,action text not null,target text,created_at timestamptz default now());
alter table audit_log enable row level security;
create policy admin_history on audit_log for select to authenticated using(is_admin());
grant select on audit_log to authenticated;
create function log_admin_action() returns trigger language plpgsql security definer set search_path=public as $$
declare item jsonb;
begin
 if is_admin() then
 item:=case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end;
 insert into audit_log(actor,resource,action,target) values(auth.uid(),tg_table_name,tg_op,coalesce(item->>'id',item->>'order_id',item->>'code',item->>'post_id',item->>'product_id'));
 end if;
 return null;
end $$;
do $$
declare t text;
begin
 foreach t in array array['profiles','products','vendor_profiles','categories','vet_profiles','posts','post_reports','orders','product_reviews','platform_settings','return_requests','coupons'] loop
 execute format('create trigger admin_audit after insert or update or delete on public.%I for each row execute function public.log_admin_action()',t);
 end loop;
end $$;
-- Restrict inserts to user-entered fields. Supabase projects may supply wider default grants.
revoke insert on posts,product_reviews,appointments,vet_profiles,appointment_slots,care_entries,return_requests from authenticated;
grant insert(body,category,parent_id,area) on posts to authenticated;
grant insert(product_id,rating,body) on product_reviews to authenticated;
grant insert(slot_id,pet_id,reason) on appointments to authenticated;
grant insert(clinic,city,specialty,fee) on vet_profiles to authenticated;
grant insert(starts_at) on appointment_slots to authenticated;
grant insert(title,kind,amount,day,at_time,pet_id,document_path) on care_entries to authenticated;
grant insert(order_id,reason) on return_requests to authenticated;
revoke update on care_entries from authenticated;
grant update(done) on care_entries to authenticated;
revoke all on function notify_change(),log_admin_action(),log_status() from public,anon,authenticated;
-- Re-review modified listing claims. Stock-only movements retain the review.
create function recheck_listing() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.vendor_id<>old.vendor_id then raise exception 'Listing ownership is fixed';end if;
 if auth.uid() is not null and not is_admin() and
 (to_jsonb(new)-array['stock_quantity','updated_at']) is distinct from (to_jsonb(old)-array['stock_quantity','updated_at'])
 and new.approval_status='approved' then
 new.approval_status:='pending';new.rejection_reason:=null;
 end if;
 return new;
end $$;
create trigger verify_listing before update on products for each row execute function recheck_listing();
revoke all on function recheck_listing() from public,anon,authenticated;
