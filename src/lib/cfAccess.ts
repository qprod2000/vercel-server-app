// Sinkron member ke Rule groups (Access Groups) Cloudflare.
//
// Grup dasar (CF_ACCESS_GROUP_ID, "CloudHub Members") dipakai policy "Masuk"
// untuk halaman muka dan App Launcher. Setiap layanan punya grup sendiri yang
// dipakai policy aplikasinya, jadi member hanya bisa membuka layanan yang
// diberikan admin.
//
// Env: CF_API_TOKEN (Account → Access: Organizations, Identity Providers, and
// Groups → Edit), CF_ACCOUNT_ID, CF_ACCESS_GROUP_ID, CF_GROUP_AI_CHAT,
// CF_GROUP_NAS_PLAYER, CF_GROUP_EXPLORER.

import { SERVICES, type ServiceId } from './members.ts';

const API = 'https://api.cloudflare.com/client/v4';
const env = (k: string) => (process.env[k] ?? '').trim();

const SERVICE_GROUP_ENV: Record<ServiceId, string> = {
  'ai-chat': 'CF_GROUP_AI_CHAT',
  'nas-player': 'CF_GROUP_NAS_PLAYER',
  explorer: 'CF_GROUP_EXPLORER',
};

export function missingAccessEnv(): string[] {
  return ['CF_API_TOKEN', 'CF_ACCOUNT_ID', 'CF_ACCESS_GROUP_ID', ...Object.values(SERVICE_GROUP_ENV)].filter((k) => !env(k));
}

type Rule = Record<string, unknown>;
type Group = { name: string; include: Rule[]; exclude?: Rule[]; require?: Rule[]; is_default?: boolean };
type CfResp<T> = { success?: boolean; result?: T; errors?: { message: string }[] };
const errs = (j: CfResp<unknown>) => j.errors?.map((e) => e.message).join('; ') ?? '';
const ruleEmail = (r: Rule) => (r.email as { email?: string } | undefined)?.email?.toLowerCase();

async function setInGroup(groupId: string, label: string, email: string, present: boolean): Promise<void> {
  const url = `${API}/accounts/${env('CF_ACCOUNT_ID')}/access/groups/${groupId}`;
  const headers = { authorization: `Bearer ${env('CF_API_TOKEN')}`, 'content-type': 'application/json' };

  const g = await fetch(url, { headers, signal: AbortSignal.timeout(10000) });
  const gj = (await g.json().catch(() => ({}))) as CfResp<Group>;
  if (!g.ok || !gj.success || !gj.result) throw new Error(`grup ${label}: baca gagal (${g.status}) ${errs(gj)}`);
  const group = gj.result;

  const has = group.include.some((r) => ruleEmail(r) === email);
  if (has === present) return;
  const include = present ? [...group.include, { email: { email } }] : group.include.filter((r) => ruleEmail(r) !== email);
  if (include.length === 0) throw new Error(`grup ${label}: tidak boleh kosong, tambahkan email admin ke grup ini`);

  const body = {
    name: group.name,
    include,
    exclude: group.exclude ?? [],
    require: group.require ?? [],
    ...(group.is_default !== undefined ? { is_default: group.is_default } : {}),
  };
  const p = await fetch(url, { method: 'PUT', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(10000) });
  const pj = (await p.json().catch(() => ({}))) as CfResp<unknown>;
  if (!p.ok || !pj.success) throw new Error(`grup ${label}: ubah gagal (${p.status}) ${errs(pj)}`);
}

// granted = layanan yang boleh dibuka; null = cabut dari semua grup.
export async function syncAccess(email: string, granted: string[] | null): Promise<void> {
  const missing = missingAccessEnv();
  if (missing.length) throw new Error(`env belum diisi: ${missing.join(', ')}`);
  const allowed = new Set(granted ?? []);
  for (const s of SERVICES) await setInGroup(env(SERVICE_GROUP_ENV[s]), s, email, allowed.has(s));
  await setInGroup(env('CF_ACCESS_GROUP_ID'), 'CloudHub Members', email, allowed.size > 0);
}
