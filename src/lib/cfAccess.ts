// Sinkron member ke Rule groups (Access Groups) Cloudflare.
//
// Grup dasar (CF_ACCESS_GROUP_ID, "CloudHub Members") dipakai policy "Masuk"
// untuk halaman muka dan App Launcher. Setiap layanan punya grup sendiri yang
// dipakai policy aplikasinya, jadi member hanya bisa membuka layanan yang
// diberikan admin. Layanan cloud: grup dari env CF_GROUP_*. Aplikasi home
// server: grup bernama "CloudHub home-<id>" (dicari lewat nama).
//
// Env: CF_API_TOKEN (Account → Access: Organizations, Identity Providers, and
// Groups → Edit), CF_ACCOUNT_ID, CF_ACCESS_GROUP_ID, CF_GROUP_AI_CHAT,
// CF_GROUP_NAS_PLAYER, CF_GROUP_EXPLORER.

import { CLOUD_SERVICES, SERVICES } from './members.ts';

const API = 'https://api.cloudflare.com/client/v4';
const env = (k: string) => (process.env[k] ?? '').trim();

// Layanan tanpa entri di sini memakai grup bernama "CloudHub <id>".
const SERVICE_GROUP_ENV: Partial<Record<(typeof CLOUD_SERVICES)[number], string>> = {
  'ai-chat': 'CF_GROUP_AI_CHAT',
  'nas-player': 'CF_GROUP_NAS_PLAYER',
  explorer: 'CF_GROUP_EXPLORER',
};

export function missingAccessEnv(): string[] {
  return ['CF_API_TOKEN', 'CF_ACCOUNT_ID', 'CF_ACCESS_GROUP_ID', ...Object.values(SERVICE_GROUP_ENV)].filter((k) => !env(k));
}

type Rule = Record<string, unknown>;
type Group = { id: string; name: string; include: Rule[]; exclude?: Rule[]; require?: Rule[]; is_default?: boolean };
type CfResp<T> = { success?: boolean; result?: T; errors?: { message: string }[] };
const errs = (j: CfResp<unknown>) => j.errors?.map((e) => e.message).join('; ') ?? '';
const ruleEmail = (r: Rule) => (r.email as { email?: string } | undefined)?.email?.toLowerCase();
const headers = () => ({ authorization: `Bearer ${env('CF_API_TOKEN')}`, 'content-type': 'application/json' });
const groupsUrl = () => `${API}/accounts/${env('CF_ACCOUNT_ID')}/access/groups`;

async function listGroups(): Promise<Group[]> {
  const r = await fetch(`${groupsUrl()}?per_page=500`, { headers: headers(), signal: AbortSignal.timeout(15000) });
  const j = (await r.json().catch(() => ({}))) as CfResp<Group[]>;
  if (!r.ok || !j.success || !j.result) throw new Error(`daftar grup gagal (${r.status}) ${errs(j)}`);
  return j.result;
}

async function setInGroup(group: Group, label: string, email: string, present: boolean): Promise<void> {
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
  const p = await fetch(`${groupsUrl()}/${group.id}`, { method: 'PUT', headers: headers(), body: JSON.stringify(body), signal: AbortSignal.timeout(10000) });
  const pj = (await p.json().catch(() => ({}))) as CfResp<unknown>;
  if (!p.ok || !pj.success) throw new Error(`grup ${label}: ubah gagal (${p.status}) ${errs(pj)}`);
}

// granted = layanan yang boleh dibuka; null = cabut dari semua grup.
export async function syncAccess(email: string, granted: string[] | null): Promise<void> {
  const missing = missingAccessEnv();
  if (missing.length) throw new Error(`env belum diisi: ${missing.join(', ')}`);
  const allowed = new Set(granted ?? []);
  const groups = await listGroups();
  const byId = new Map(groups.map((g) => [g.id, g]));
  const byName = new Map(groups.map((g) => [g.name, g]));
  const groupFor = (s: string) => {
    const key = SERVICE_GROUP_ENV[s as keyof typeof SERVICE_GROUP_ENV];
    return key ? byId.get(env(key)) : byName.get(`CloudHub ${s}`);
  };

  const jobs: [Group, string, boolean][] = [];
  for (const s of SERVICES) {
    const g = groupFor(s);
    // Grup yang hilang hanya jadi masalah bila layanan itu memang diberikan.
    if (!g) {
      if (allowed.has(s)) throw new Error(`grup untuk ${s} tidak ditemukan di Cloudflare`);
      continue;
    }
    jobs.push([g, s, allowed.has(s)]);
  }
  const base = byId.get(env('CF_ACCESS_GROUP_ID'));
  if (!base) throw new Error('grup CloudHub Members tidak ditemukan');
  jobs.push([base, 'CloudHub Members', allowed.size > 0]);

  // Hanya grup yang berubah yang ditulis; paling banyak 4 sekaligus.
  const queue = [...jobs];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let j = queue.shift(); j; j = queue.shift()) await setInGroup(j[0], j[1], email, j[2]);
    }),
  );
}
