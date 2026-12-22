// Backend Claw3D (/masuk/claw3d/api/*, lewat rewrite di vercel.json).
//   GET/PUT /state    data Claw3D per akun (setelan, tata letak, kanban, chat)
//   POST    /runtime  runtime agen: health, state, registry, chat lewat OpenRouter
// Khusus admin, karena chat memakai saldo OpenRouter pemilik.
//
// Env: OPENROUTER_API_KEY, CLAW3D_MODELS (opsional, dipisah koma, urut cadangan).

import { CLAW3D_AGENTS } from '../src/data/claw3dAgents.ts';
import { verifyAccess } from '../src/lib/access.ts';
import { loadState, saveState, STATE_FILES } from '../src/lib/claw3dState.ts';
import { sameOrigin } from '../src/lib/htmlPage.ts';
import { isAdmin } from '../src/lib/mail.ts';

const MAX_STATE_BYTES = 2_000_000;
const MAX_CHAT_CHARS = 200_000;
const MAX_TOKENS = 4000;

const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'private, no-store' } });
const fail = (error: string, status: number) => reply({ error }, status);

const models = () => {
  const list = (process.env.CLAW3D_MODELS ?? '').split(',').map((m) => m.trim()).filter(Boolean);
  return list.length ? list : ['openrouter/free'];
};

async function guard(req: Request): Promise<{ email: string } | Response> {
  const a = await verifyAccess(req);
  if (!a.ok) return fail(a.status === 503 ? 'Login belum dikonfigurasi di server.' : 'Perlu masuk lewat server.adua.my.id/masuk.', a.status);
  if (!isAdmin(a.email)) return fail('Claw3D khusus admin.', 403);
  return { email: a.email.toLowerCase() };
}

const routeOf = (req: Request) => {
  const url = new URL(req.url);
  return url.searchParams.get('route') ?? url.pathname.split('/').pop() ?? '';
};

export async function GET(req: Request): Promise<Response> {
  const g = await guard(req);
  if (g instanceof Response) return g;
  if (routeOf(req) !== 'state') return fail('Tidak ditemukan.', 404);
  return reply({ files: await loadState(g.email) });
}

export async function PUT(req: Request): Promise<Response> {
  const g = await guard(req);
  if (g instanceof Response) return g;
  if (!sameOrigin(req)) return fail('Asal permintaan ditolak.', 403);
  if (routeOf(req) !== 'state') return fail('Tidak ditemukan.', 404);
  const text = await req.text();
  if (Buffer.byteLength(text) > MAX_STATE_BYTES) return fail('Data terlalu besar.', 413);
  const body = parse(text);
  if (!body || !STATE_FILES.has(String(body.name)) || body.value === undefined) return fail('Data tidak valid.', 400);
  await saveState(g.email, String(body.name), body.value);
  return reply({ ok: true });
}

export async function POST(req: Request): Promise<Response> {
  const g = await guard(req);
  if (g instanceof Response) return g;
  if (!sameOrigin(req)) return fail('Asal permintaan ditolak.', 403);
  if (routeOf(req) !== 'runtime') return fail('Tidak ditemukan.', 404);
  const body = parse(await req.text());
  switch (body?.pathname) {
    case '/health':
      return reply({ ok: true, status: 'ok' });
    case '/state':
      return reply({
        runtime: { name: 'CloudHub', vendor: 'OpenRouter', active_model: models()[0] },
        agents: CLAW3D_AGENTS.map(({ id, name, role }) => ({ id, name, role })),
      });
    case '/registry':
      return reply({ models: Object.fromEntries(models().map((m) => [m, {}])) });
    case '/v1/chat/completions':
      return chat(body.body, req.signal);
  }
  return fail('Tidak ditemukan.', 404);
}

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
function parse(text: string): Json | null {
  try {
    const v: unknown = JSON.parse(text);
    return isObj(v) ? v : null;
  } catch {
    return null;
  }
}

async function chat(input: unknown, signal: AbortSignal): Promise<Response> {
  const key = (process.env.OPENROUTER_API_KEY ?? '').trim();
  if (!key) return fail('OPENROUTER_API_KEY belum diisi di Vercel (project vercel-server-app).', 503);
  if (!isObj(input) || !Array.isArray(input.messages)) return fail('Pesan tidak valid.', 400);

  // session_id berbentuk "agent:<id>:main".
  const agentId = /^agent:([^:]+):/.exec(String(input.session_id ?? ''))?.[1];
  const agent = CLAW3D_AGENTS.find((a) => a.id === agentId);
  if (!agent) return fail('Agen tidak dikenal.', 400);

  const messages = input.messages.flatMap((m) =>
    isObj(m) && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' ? [{ role: m.role, content: m.content }] : [],
  );
  if (messages.at(-1)?.role !== 'user') return fail('Pesan tidak valid.', 400);
  if (messages.reduce((n, m) => n + m.content.length, 0) > MAX_CHAT_CHARS) return fail('Percakapan terlalu panjang. Mulai sesi baru.', 413);

  // Hanya model dari CLAW3D_MODELS; yang dipilih dicoba dulu, sisanya cadangan
  // (OpenRouter menerima paling banyak 3).
  const allowed = models();
  const picked = allowed.find((m) => m === input.model) ?? allowed[0];
  const order = [picked, ...allowed.filter((m) => m !== picked)].slice(0, 3);

  let res: Response;
  try {
    res = await fetch(`${process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1'}/chat/completions`, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', 'x-title': 'CloudHub Claw3D' },
      body: JSON.stringify({
        ...(order.length > 1 ? { models: order } : { model: order[0] }),
        max_tokens: MAX_TOKENS,
        messages: [{ role: 'system', content: agent.prompt }, ...messages],
      }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(120_000)]),
    });
  } catch (e) {
    console.error('claw3d: openrouter gagal:', e instanceof Error ? e.message : e);
    return fail('OpenRouter tidak merespons. Coba lagi.', 502);
  }
  const data = parse(await res.text().catch(() => ''));
  if (!res.ok || !data || data.error) {
    const detail = isObj(data?.error) && typeof data.error.message === 'string' ? data.error.message : `HTTP ${res.status}`;
    console.error('claw3d: openrouter menolak:', res.status, detail);
    return fail(`OpenRouter: ${detail}`, 502);
  }
  return reply({ model: data.model, choices: data.choices });
}
