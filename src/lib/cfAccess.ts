// Menambahkan email member ke Cloudflare Access saat admin menyetujui.
//
// Mode utama: langsung ke policy reusable (mis. "Masuk") lewat CF_ACCESS_POLICY_ID.
// Token butuh izin Account → Access: Apps and Policies → Edit.
// Alternatif: Access Group lewat CF_ACCESS_GROUP_ID (policy meng-include grup itu);
// token butuh Access: Organizations, Identity Providers, and Groups → Edit.
//
// Env: CF_API_TOKEN, CF_ACCOUNT_ID, dan CF_ACCESS_POLICY_ID atau CF_ACCESS_GROUP_ID.

const API = 'https://api.cloudflare.com/client/v4';
const env = (k: string) => (process.env[k] ?? '').trim();

export function accessSyncConfigured(): boolean {
  return Boolean(env('CF_API_TOKEN') && env('CF_ACCOUNT_ID') && (env('CF_ACCESS_POLICY_ID') || env('CF_ACCESS_GROUP_ID')));
}

type Rule = Record<string, unknown>;
type CfResp<T> = { success?: boolean; result?: T; errors?: { message: string }[] };

// Kolom yang boleh dikirim balik saat mengubah policy; kolom lain (id, tanggal,
// jumlah aplikasi) hanya-baca. Hanya kolom yang ada di hasil GET yang dikirim.
const POLICY_FIELDS = [
  'name',
  'decision',
  'include',
  'exclude',
  'require',
  'session_duration',
  'approval_required',
  'approval_groups',
  'purpose_justification_required',
  'purpose_justification_prompt',
  'isolation_required',
  'mfa_config',
  'connection_rules',
] as const;

const errs = (j: CfResp<unknown>) => j.errors?.map((e) => e.message).join('; ') ?? '';

export async function addEmailToAccess(email: string): Promise<void> {
  const policyId = env('CF_ACCESS_POLICY_ID');
  const kind = policyId ? 'policies' : 'groups';
  const url = `${API}/accounts/${env('CF_ACCOUNT_ID')}/access/${kind}/${policyId || env('CF_ACCESS_GROUP_ID')}`;
  const headers = { authorization: `Bearer ${env('CF_API_TOKEN')}`, 'content-type': 'application/json' };
  const what = policyId ? 'policy' : 'grup';

  const g = await fetch(url, { headers, signal: AbortSignal.timeout(10000) });
  const gj = (await g.json().catch(() => ({}))) as CfResp<Record<string, unknown> & { include: Rule[] }>;
  if (!g.ok || !gj.success || !gj.result) throw new Error(`baca ${what} gagal (${g.status}) ${errs(gj)}`);
  const cur = gj.result;

  const has = (cur.include ?? []).some((r) => (r.email as { email?: string } | undefined)?.email?.toLowerCase() === email);
  if (has) return;

  const body: Record<string, unknown> = {};
  const fields: readonly string[] = policyId ? POLICY_FIELDS : ['name', 'include', 'exclude', 'require', 'is_default'];
  for (const f of fields) if (cur[f] !== undefined && cur[f] !== null) body[f] = cur[f];
  body.include = [...(cur.include ?? []), { email: { email } }];

  const p = await fetch(url, { method: 'PUT', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(10000) });
  const pj = (await p.json().catch(() => ({}))) as CfResp<unknown>;
  if (!p.ok || !pj.success) throw new Error(`ubah ${what} gagal (${p.status}) ${errs(pj)}`);
}
