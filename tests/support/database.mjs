// A real Postgres in memory with the shop's real migrations, plus the few things Supabase provides.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

export const ADMIN = "00000000-0000-0000-0000-0000000000ff";

export async function newDatabase() {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create schema storage;
    create table auth.users (id uuid primary key);
    create table auth.sessions (id uuid primary key, user_id uuid not null);
    create function auth.jwt() returns jsonb language sql stable as
      $$ select jsonb_build_object('session_id', nullif(current_setting('test.session', true), '')) $$;
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    create table storage.buckets (id text primary key, name text, public boolean,
      file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id serial, bucket_id text);
    alter table storage.objects enable row level security;
    grant usage on schema public, auth, storage to anon, authenticated, service_role;
    grant select, insert, update, delete on storage.objects to anon, authenticated, service_role;
    grant usage on all sequences in schema storage to anon, authenticated, service_role;
  `);
  const dir = new URL("../../supabase/migrations/", import.meta.url);
  for (const file of readdirSync(dir).sort()) await db.exec(readFileSync(new URL(file, dir), "utf8"));
  return db;
}
