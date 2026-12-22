// Data Claw3D per akun: satu baris per berkas JSON yang aslinya disimpan
// Claw3D di ~/.openclaw/claw3d.

import type { JSONValue } from 'postgres';
import { db } from './db.ts';

export const STATE_FILES: ReadonlySet<string> = new Set([
  'settings.json',
  'tasks.json',
  'standup-store.json',
  'retro-office-layouts.json',
  'office-store.json',
  'chats.json',
]);

let ready: Promise<unknown> | null = null;

async function table() {
  const sql = await db();
  ready ??= sql`
    create table if not exists claw3d_state (
      email      text not null,
      name       text not null,
      value      jsonb not null,
      updated_at timestamptz not null default now(),
      primary key (email, name)
    )`.catch((e) => {
    ready = null;
    throw e;
  });
  await ready;
  return sql;
}

export async function loadState(email: string): Promise<Record<string, unknown>> {
  const sql = await table();
  const rows = await sql<{ name: string; value: unknown }[]>`select name, value from claw3d_state where email = ${email}`;
  return Object.fromEntries(rows.map((r) => [r.name, r.value]));
}

export async function saveState(email: string, name: string, value: unknown): Promise<void> {
  const sql = await table();
  await sql`
    insert into claw3d_state (email, name, value) values (${email}, ${name}, ${sql.json(value as JSONValue)})
    on conflict (email, name) do update set value = excluded.value, updated_at = now()`;
}
