// Menambahkan email member ke Access Group Cloudflare saat admin menyetujui.
// Policy "Masuk" cukup meng-include grup ini sekali; setelah itu setiap member
// yang disetujui otomatis bisa masuk.
//
// Env: CF_API_TOKEN (izin Account → Access: Organizations, Identity Providers,
// and Groups → Edit), CF_ACCOUNT_ID, CF_ACCESS_GROUP_ID.

const API = 'https://api.cloudflare.com/client/v4';

export function accessSyncConfigured(): boolean {
  return ['CF_API_TOKEN', 'CF_ACCOUNT_ID', 'CF_ACCESS_GROUP_ID'].every((k) => (process.env[k] ?? '').trim());
}

type Rule = Record<string, unknown>;
type Group = { name: string; include: Rule[]; exclude?: Rule[]; require?: Rule[]; is_default?: boolean };

export async function addEmailToAccessGroup(email: string): Promise<void> {
  const env = (k: string) => (process.env[k] ?? '').trim();
  const url = `${API}/accounts/${env('CF_ACCOUNT_ID')}/access/groups/${env('CF_ACCESS_GROUP_ID')}`;
  const headers = { authorization: `Bearer ${env('CF_API_TOKEN')}`, 'content-type': 'application/json' };

  const g = await fetch(url, { headers, signal: AbortSignal.timeout(10000) });
  const gj = (await g.json().catch(() => ({}))) as { success?: boolean; result?: Group; errors?: { message: string }[] };
  if (!g.ok || !gj.success || !gj.result) throw new Error(`baca grup gagal (${g.status}) ${gj.errors?.map((e) => e.message).join('; ') ?? ''}`);
  const group = gj.result;

  const has = group.include.some((r) => (r.email as { email?: string } | undefined)?.email?.toLowerCase() === email);
  if (has) return;

  const body = {
    name: group.name,
    include: [...group.include, { email: { email } }],
    exclude: group.exclude ?? [],
    require: group.require ?? [],
    ...(group.is_default !== undefined ? { is_default: group.is_default } : {}),
  };
  const p = await fetch(url, { method: 'PUT', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(10000) });
  const pj = (await p.json().catch(() => ({}))) as { success?: boolean; errors?: { message: string }[] };
  if (!p.ok || !pj.success) throw new Error(`ubah grup gagal (${p.status}) ${pj.errors?.map((e) => e.message).join('; ') ?? ''}`);
}
