import { PGlite } from '@electric-sql/pglite'
import { readdirSync, readFileSync } from 'node:fs'
const db = new PGlite()
const run = async (sql) => {
  try {
    await db.exec(sql)
  } catch (e) {
    console.error(e.message, e.where, e.position)
    process.exit(1)
  }
}
await run(`
create role authenticated;create role anon;create role service_role;
create schema auth;create schema storage;
create publication supabase_realtime;
grant usage on schema auth,storage to authenticated,anon;
create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb,aud text,role text);
create function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid $$;
create table storage.objects(bucket_id text,name text);
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create function storage.foldername(text) returns text[] language sql as $$ select string_to_array($1,'/') $$;
`)
const root = new URL('../../supabase/', import.meta.url)
for (const file of [
  ...readdirSync(new URL('migrations/', root))
    .sort()
    .map((x) => 'migrations/' + x),
  'seed.sql',
  'tests/rls_and_rpc_tests.sql',
  'tests/workspace.sql',
  'tests/boarding.sql',
]) {
  console.log(file)
  await run(
    readFileSync(new URL(file, root), 'utf8').replace('create extension if not exists "pgcrypto";', ''),
  )
}
// Run the showcase against disposable accounts only.
await run(`
do $$
declare ids uuid[]:='{}'; k uuid;
begin
 for i in 1..16 loop
  k:=gen_random_uuid(); ids:=array_append(ids,k);
  insert into auth.users(id,email,raw_user_meta_data)values(k,'showcase.local.'||i||'@example.com',jsonb_build_object('role',case when i<4 or i>13 then 'owner' else 'vendor' end,'showcase','petopia-fyp-v1'));
 end loop;
 perform set_config('petopia.demo_ids',ids::text,false);
end $$;`)
await run(readFileSync(new URL('demo/showcase.sql', root), 'utf8'))
await run(readFileSync(new URL('demo/services.sql', root), 'utf8'))
await run(`do $$ begin
 if exists(select 1 from vet_profiles v join profiles p using(id) where p.role<>'vendor')
 or exists(select 1 from pets t join profiles p on p.id=t.owner_id where p.role<>'owner')
 or (select count(*) from stays)<>9 then raise exception 'Unexpected service fixture';end if;
end $$;`)
const { rows } = await db.query(
  "select (select count(*) from products where approval_status=\'approved\') as products,(select count(*) from orders) as orders,(select count(*) from pets) as pets",
)
console.log('Demo', rows)
await db.close()
