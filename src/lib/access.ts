// Verifikasi login Cloudflare Access untuk jalur /masuk di halaman muka.
// Access menjaga server.adua.my.id/masuk dan meneruskan JWT di header
// cf-access-jwt-assertion; header itu tetap diverifikasi di sini (tanda tangan,
// issuer, audience) agar tidak bisa dipalsukan lewat URL *.vercel.app.
//
// Env (Vercel): CF_ACCESS_TEAM_DOMAIN (mis. aduaaithanaya.cloudflareaccess.com)
//               CF_ACCESS_AUD (Application Audience tag aplikasi Access "/masuk")

import { createRemoteJWKSet, jwtVerify } from 'jose';

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

export type AccessResult = { ok: true; email: string } | { ok: false; status: 401 | 503; error: string };

export async function verifyAccess(req: Request): Promise<AccessResult> {
  const team = (process.env.CF_ACCESS_TEAM_DOMAIN ?? '').trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const aud = (process.env.CF_ACCESS_AUD ?? '').trim();
  if (!team || !aud) return { ok: false, status: 503, error: 'not_configured' };
  const token = req.headers.get('cf-access-jwt-assertion');
  if (!token) {
    // Tanpa token = permintaan tidak melewati Cloudflare Access (jalur belum dijaga
    // aplikasi Access, atau dibuka lewat URL *.vercel.app). Hanya dicatat ada/tidaknya.
    const cookie = /(?:^|;\s*)CF_Authorization=/.test(req.headers.get('cookie') ?? '');
    console.warn(`access: tanpa token di ${new URL(req.url).pathname} (cookie CF_Authorization ${cookie ? 'ada' : 'tidak ada'}, host ${req.headers.get('host')}, lewat Cloudflare: ${req.headers.has('cf-ray') ? 'ya' : 'tidak'})`);
    return { ok: false, status: 401, error: 'no_session' };
  }
  jwks ??= createRemoteJWKSet(new URL(`https://${team}/cdn-cgi/access/certs`));
  try {
    const { payload } = await jwtVerify(token, jwks, { issuer: `https://${team}`, audience: aud });
    return { ok: true, email: String(payload.email ?? '') };
  } catch (e) {
    console.warn('access jwt ditolak:', (e as { code?: string }).code ?? (e instanceof Error ? e.message : e));
    return { ok: false, status: 401, error: 'invalid_session' };
  }
}
