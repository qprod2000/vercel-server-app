// Data member CloudHub: permintaan akses, layanan yang diberikan, dan keputusan admin.

import { db } from './db.ts';

import { HOME_APPS } from '../data/homeApps.ts';

// Layanan cloud (Vercel) memakai grup dari env CF_GROUP_*, atau grup bernama
// "CloudHub <id>" bila env-nya tidak ada (emas-tracker, quant-lab); aplikasi home server
// memakai grup "CloudHub home-<id>" (lihat src/data/homeApps.ts).
export const CLOUD_SERVICES = ['ai-chat', 'nas-player', 'explorer', 'emas-tracker', 'quant-lab'] as const;
export const SERVICES: readonly string[] = [...CLOUD_SERVICES, ...HOME_APPS.map((a) => a.id)];

export const SERVICE_LABELS: Record<string, string> = {
  'ai-chat': 'AI Chat + Storyboard',
  'nas-player': 'NAS Player (Multi Media Cloud)',
  explorer: 'Explorer (Penyimpanan)',
  'emas-tracker': 'Emas Tracker (Harga Antam)',
  'quant-lab': 'Quant Lab (Backtest Strategi)',
  ...Object.fromEntries(HOME_APPS.map((a) => [a.id, `Home: ${a.label}`])),
};

export const onlyServices = (v: unknown[]): string[] => SERVICES.filter((s) => v.includes(s));
export const serviceNames = (ids: string[]) => ids.map((s) => SERVICE_LABELS[s] ?? s).join(', ');

export type MemberStatus = 'pending' | 'approved' | 'rejected' | 'revoked';
export type Member = {
  id: string;
  name: string;
  email: string;
  services: string[];
  granted: string[];
  note: string;
  status: MemberStatus;
  country: string | null;
  requested_at: Date;
  decided_at: Date | null;
  access_synced: boolean;
  last_error: string | null;
  notified_at: Date | null;
};

export async function pendingCount(): Promise<number> {
  const sql = await db();
  const [r] = await sql<{ n: number }[]>`select count(*)::int as n from cloudhub_members where status = 'pending'`;
  return r.n;
}

export async function listMembers(): Promise<Member[]> {
  const sql = await db();
  return sql<Member[]>`
    select * from cloudhub_members
    order by case status when 'pending' then 0 when 'approved' then 1 else 2 end, requested_at desc`;
}

export type RequestResult =
  | { kind: 'created' | 'renewed'; member: Member }
  | { kind: 'already_pending' | 'already_approved'; member: Member };

// Email sama tidak membuat baris baru. Permintaan yang pernah ditolak atau
// dicabut boleh diajukan ulang (kembali menunggu keputusan).
export async function requestAccess(input: {
  name: string;
  email: string;
  services: string[];
  note: string;
  country: string | null;
}): Promise<RequestResult> {
  const sql = await db();
  const [existing] = await sql<Member[]>`select * from cloudhub_members where email = ${input.email}`;
  if (existing?.status === 'approved') return { kind: 'already_approved', member: existing };
  if (existing?.status === 'pending') return { kind: 'already_pending', member: existing };
  if (existing) {
    const [m] = await sql<Member[]>`
      update cloudhub_members set
        name = ${input.name}, services = ${input.services}, note = ${input.note}, country = ${input.country},
        status = 'pending', requested_at = now(), decided_at = null, last_error = null, notified_at = null
      where id = ${existing.id} returning *`;
    return { kind: 'renewed', member: m };
  }
  const [m] = await sql<Member[]>`
    insert into cloudhub_members (name, email, services, note, country)
    values (${input.name}, ${input.email}, ${input.services}, ${input.note}, ${input.country})
    returning *`;
  return { kind: 'created', member: m };
}

export async function getMember(id: string): Promise<Member | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const sql = await db();
  const [m] = await sql<Member[]>`select * from cloudhub_members where id = ${id}`;
  return m ?? null;
}

export async function setStatus(id: string, status: MemberStatus, granted?: string[]): Promise<Member> {
  const sql = await db();
  const [m] = granted
    ? await sql<Member[]>`
        update cloudhub_members set status = ${status}, granted = ${granted}, decided_at = now(), access_synced = false
        where id = ${id} returning *`
    : await sql<Member[]>`
        update cloudhub_members set status = ${status}, decided_at = now(), access_synced = false, notified_at = null
        where id = ${id} returning *`;
  return m;
}

export async function setSync(id: string, synced: boolean, error: string | null): Promise<void> {
  const sql = await db();
  await sql`update cloudhub_members set access_synced = ${synced}, last_error = ${error} where id = ${id}`;
}

export async function markNotified(id: string): Promise<void> {
  const sql = await db();
  await sql`update cloudhub_members set notified_at = now() where id = ${id}`;
}

export async function findByEmail(email: string): Promise<Member | null> {
  const sql = await db();
  const [m] = await sql<Member[]>`select * from cloudhub_members where email = ${email}`;
  return m ?? null;
}

export async function updateProfile(id: string, p: { name: string; email: string; note: string }): Promise<Member> {
  const sql = await db();
  const [m] = await sql<Member[]>`
    update cloudhub_members set name = ${p.name}, email = ${p.email}, note = ${p.note}
    where id = ${id} returning *`;
  return m;
}

export async function deleteMember(id: string): Promise<void> {
  const sql = await db();
  await sql`delete from cloudhub_members where id = ${id}`;
}
