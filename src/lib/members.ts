// Data member CloudHub: permintaan akses dan keputusan admin.

import { db } from './db.ts';

export type MemberStatus = 'pending' | 'approved' | 'rejected';
export type Member = {
  id: string;
  name: string;
  email: string;
  services: string[];
  note: string;
  status: MemberStatus;
  country: string | null;
  requested_at: Date;
  decided_at: Date | null;
  access_synced: boolean;
  last_error: string | null;
};

export const SERVICE_LABELS: Record<string, string> = {
  'ai-chat': 'AI Chat + Storyboard',
  'nas-player': 'NAS Player (Musik Cloud)',
  explorer: 'Explorer (Penyimpanan)',
};

export async function pendingCount(): Promise<number> {
  const sql = await db();
  const [r] = await sql<{ n: number }[]>`select count(*)::int as n from cloudhub_members where status = 'pending'`;
  return r.n;
}

export type RequestResult =
  | { kind: 'created' | 'renewed'; member: Member }
  | { kind: 'already_pending' | 'already_approved'; member: Member };

// Email sama tidak membuat baris baru. Permintaan yang pernah ditolak boleh
// diajukan ulang (kembali menunggu keputusan).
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
        status = 'pending', requested_at = now(), decided_at = null, access_synced = false, last_error = null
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

export async function setDecision(id: string, status: 'approved' | 'rejected'): Promise<Member> {
  const sql = await db();
  const [m] = await sql<Member[]>`
    update cloudhub_members set status = ${status}, decided_at = now()
    where id = ${id} returning *`;
  return m;
}

export async function setSync(id: string, synced: boolean, error: string | null): Promise<void> {
  const sql = await db();
  await sql`update cloudhub_members set access_synced = ${synced}, last_error = ${error} where id = ${id}`;
}
