// Tautan keputusan admin (setuju / tolak) di email: ditandatangani HMAC dan
// punya masa berlaku, jadi tidak bisa ditebak atau diubah.
//
// Env: DECISION_SECRET (string acak panjang, mis. hasil `openssl rand -hex 32`).

export type Decision = 'approve' | 'reject';
const VALID_DAYS = 14;

async function hmac(data: string): Promise<string> {
  const secret = (process.env.DECISION_SECRET ?? '').trim();
  if (secret.length < 16) throw new Error('DECISION_SECRET belum diisi (minimal 16 karakter)');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function signDecision(id: string, action: Decision, now = Date.now()) {
  const exp = String(Math.floor(now / 1000) + VALID_DAYS * 86400);
  return { id, action, exp, sig: await hmac(`${id}.${action}.${exp}`) };
}

export async function verifyDecision(p: { id?: string | null; action?: string | null; exp?: string | null; sig?: string | null }) {
  const { id, action, exp, sig } = p;
  if (!id || !exp || !sig || (action !== 'approve' && action !== 'reject')) return { ok: false as const, reason: 'invalid' as const };
  const expected = await hmac(`${id}.${action}.${exp}`);
  if (expected.length !== sig.length) return { ok: false as const, reason: 'invalid' as const };
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  if (diff !== 0) return { ok: false as const, reason: 'invalid' as const };
  if (Number(exp) * 1000 < Date.now()) return { ok: false as const, reason: 'expired' as const };
  return { ok: true as const, id, action: action as Decision };
}
