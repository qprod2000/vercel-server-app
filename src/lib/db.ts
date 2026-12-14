// Database Postgres CloudHub (Neon). Satu database untuk semua keperluan
// server.adua.my.id; tabel dibuat otomatis saat pertama dipakai.
//
// Env: DATABASE_URL (terisi otomatis bila Neon dihubungkan lewat Vercel Storage).

import postgres from 'postgres';

let client: postgres.Sql | null = null;
let ready: Promise<void> | null = null;

export function dbConfigured(): boolean {
  return Boolean((process.env.DATABASE_URL ?? '').trim());
}

export async function db(): Promise<postgres.Sql> {
  if (!client) {
    // prepare:false agar aman lewat connection pooler Neon (pgbouncer).
    client = postgres((process.env.DATABASE_URL ?? '').trim(), { max: 1, prepare: false, idle_timeout: 20, connect_timeout: 10, onnotice: () => {} });
  }
  if (!ready) {
    const sql = client;
    ready = (async () => {
      await sql`
        create table if not exists cloudhub_members (
          id            uuid primary key default gen_random_uuid(),
          name          text not null,
          email         text not null unique,
          services      text[] not null default '{}',
          note          text not null default '',
          status        text not null default 'pending'
                          check (status in ('pending', 'approved', 'rejected')),
          country       text,
          requested_at  timestamptz not null default now(),
          decided_at    timestamptz,
          access_synced boolean not null default false,
          last_error    text
        )`;
    })().catch((e) => {
      ready = null;
      throw e;
    });
  }
  await ready;
  return client;
}
