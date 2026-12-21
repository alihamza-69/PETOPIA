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
]) {
  console.log(file)
  await run(
    readFileSync(new URL(file, root), 'utf8').replace('create extension if not exists "pgcrypto";', ''),
  )
}
await db.close()
