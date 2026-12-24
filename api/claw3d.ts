// Backend Claw3D (/masuk/claw3d/api/*, lewat rewrite di vercel.json).
//   GET/PUT /state    data Claw3D per akun (setelan, tata letak, kanban, chat)
//   POST    /runtime  runtime agen: health, state, registry, chat lewat OpenRouter
//                     (dengan tool pencarian web; Analis juga membaca Quant Lab)
// Khusus admin, karena chat memakai saldo OpenRouter pemilik.
//
// Env: OPENROUTER_API_KEY, CLAW3D_MODELS (opsional, dipisah koma, urut cadangan),
//      EXA_API_KEY (opsional), QUANT_LAB_URL (opsional).

import { CLAW3D_AGENTS, type Claw3dAgent } from '../src/data/claw3dAgents.ts';
import { verifyAccess } from '../src/lib/access.ts';
import { loadState, saveState, STATE_FILES } from '../src/lib/claw3dState.ts';
import { sameOrigin } from '../src/lib/htmlPage.ts';
import { isAdmin } from '../src/lib/mail.ts';
import { loadQuantLab, quantContext, signalTable, type QuantItem } from '../src/lib/quantLab.ts';
import { readPage, searchWeb, sourcesOf } from '../src/lib/webSearch.ts';

const MAX_STATE_BYTES = 2_000_000;
const MAX_CHAT_CHARS = 200_000;
const MAX_TOKENS = 4000;
const MAX_TOOL_ROUNDS = 4;
const MAX_TOOL_CALLS = 8;
// Batas fungsi Vercel 300 detik; sisakan waktu untuk mengirim balasan.
const CHAT_TIMEOUT_MS = 240_000;
const HEARTBEAT_MS = 15_000;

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
      return chat(req, body.body, g.email);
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

class ChatError extends Error {}

async function chat(req: Request, input: unknown, email: string): Promise<Response> {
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

  return keepAlive((signal) => runAgent(req, { key, agent, messages, order, email, signal }), req.signal);
}

/**
 * Jawaban dengan pencarian bisa lebih lama dari batas tunggu Cloudflare (±100 detik), jadi spasi
 * dikirim berkala sebelum JSON-nya. Status sudah terkirim 200, maka galat dikirim sebagai { error }.
 */
function keepAlive(run: (signal: AbortSignal) => Promise<unknown>, clientSignal: AbortSignal): Response {
  const stop = new AbortController();
  const signal = AbortSignal.any([clientSignal, stop.signal, AbortSignal.timeout(CHAT_TIMEOUT_MS)]);
  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval> | undefined;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      controller.enqueue(encoder.encode(' '));
      timer = setInterval(() => controller.enqueue(encoder.encode(' ')), HEARTBEAT_MS);
      let body: unknown;
      try {
        body = await run(signal);
      } catch (e) {
        if (!(e instanceof ChatError)) console.error('claw3d: chat gagal:', e);
        body = { error: e instanceof ChatError ? e.message : signal.aborted ? 'Agen terlalu lama menjawab. Coba lagi.' : 'Chat gagal. Coba lagi.' };
      }
      clearInterval(timer);
      if (stop.signal.aborted) return;
      controller.enqueue(encoder.encode(JSON.stringify(body)));
      controller.close();
    },
    cancel() {
      clearInterval(timer);
      stop.abort();
    },
  });
  return new Response(stream, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store, no-transform' } });
}

const TOOLS = [
  {
    type: 'function',
    function: {
      name: 'cari_web',
      description: 'Cari informasi terbaru di web. Hasilnya judul, alamat, tanggal, dan cuplikan.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Kalimat pencarian yang spesifik, misalnya "berita BRIS Bank Syariah Indonesia laba Desember 2026"' },
          berita: { type: 'boolean', description: 'true untuk hanya mencari berita' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'baca_halaman',
      description: 'Baca isi satu halaman web dari alamatnya.',
      parameters: { type: 'object', properties: { url: { type: 'string' } }, required: ['url'] },
    },
  },
];

type Run = {
  key: string;
  agent: Claw3dAgent;
  messages: Json[];
  order: string[];
  email: string;
  signal: AbortSignal;
};

async function runAgent(req: Request, run: Run): Promise<unknown> {
  const { agent, signal } = run;
  const today = new Date().toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'full' });
  let system = `${agent.prompt}\n\nHari ini ${today} (WIB).`;

  let quant: QuantItem[] = [];
  if (agent.quantLab) {
    try {
      quant = await loadQuantLab(req, run.email, signal);
    } catch (e) {
      // Tanpa data asli, model akan mengarang angka. Lebih baik berhenti.
      const detail = e instanceof Error ? e.message : String(e);
      console.error('claw3d: quant-lab gagal:', detail);
      throw new ChatError(`Data quant-lab tidak bisa dibaca: ${detail}.`);
    }
    if (!quant.length) throw new ChatError('Belum ada aset di quant-lab. Tambahkan dulu di Kelola aset.');
    system += `\n\nData Quant Lab:\n${quantContext(quant)}`;
  }

  const messages: Json[] = [{ role: 'system', content: system }, ...run.messages];
  const sources = new Map<string, string>();
  const known = new Set<string>();
  let searched = 0;
  let calls = 0;
  let toolError = '';

  const useTool = async (call: Json): Promise<string> => {
    const fn = isObj(call.function) ? call.function : {};
    const args = parse(String(fn.arguments ?? '')) ?? {};
    if (++calls > MAX_TOOL_CALLS) return 'Batas pencarian tercapai. Jawab dengan informasi yang sudah ada.';
    try {
      if (fn.name === 'cari_web' && typeof args.query === 'string' && args.query.trim()) {
        const text = await searchWeb(args.query.trim().slice(0, 400), args.berita === true, signal);
        searched++;
        for (const s of sourcesOf(text)) sources.set(s.url, s.title);
        for (const url of urlsIn(text)) known.add(url);
        return text || 'Tidak ada hasil.';
      }
      if (fn.name === 'baca_halaman' && typeof args.url === 'string' && /^https?:\/\//.test(args.url)) {
        const text = await readPage(args.url, signal);
        for (const url of [args.url, ...urlsIn(text)]) known.add(url);
        return text || 'Halaman kosong.';
      }
      return 'Tool atau argumennya tidak valid.';
    } catch (e) {
      toolError = e instanceof Error ? e.message : String(e);
      console.error('claw3d: tool gagal:', fn.name, toolError);
      return 'Tool sedang tidak bisa dipakai. Lanjutkan jawaban tanpa berita dan jangan mengarang hasilnya. Penyebabnya sudah ditampilkan ke pengguna, jadi tidak perlu kamu jelaskan.';
    }
  };

  for (let round = 0; ; round++) {
    const last = round >= MAX_TOOL_ROUNDS;
    const data = await complete(run, messages, last);
    const choice = Array.isArray(data.choices) && isObj(data.choices[0]) ? data.choices[0] : {};
    const message = isObj(choice.message) ? choice.message : {};
    const toolCalls = Array.isArray(message.tool_calls) ? message.tool_calls.filter(isObj) : [];
    if (toolCalls.length && !last) {
      messages.push({ role: 'assistant', content: message.content ?? '', tool_calls: toolCalls });
      const results = await Promise.all(toolCalls.map(useTool));
      toolCalls.forEach((call, i) => messages.push({ role: 'tool', tool_call_id: call.id, content: results[i] }));
      continue;
    }

    const answer = typeof message.content === 'string' ? message.content.trim() : '';
    if (!answer) throw new ChatError('Model tidak memberi jawaban. Coba kirim lagi.');
    for (const m of run.messages) for (const url of urlsIn(String(m.content))) known.add(url);
    const cited = urlsIn(answer);
    const unknown = cited.filter((url) => !known.has(url));
    const footer = [
      signalTable(quant, answer),
      !cited.length && sources.size ? `**Hasil pencarian yang dibaca agen**\n${[...sources].slice(0, 6).map(([url, title]) => `- [${title.replace(/[[\]]/g, '')}](${url})`).join('\n')}` : '',
      unknown.length ? `**Perlu dicek:** tautan ini tidak berasal dari hasil pencarian: ${unknown.slice(0, 5).join(' , ')}` : '',
      toolError ? `**${searched ? 'Sebagian pencarian web gagal' : 'Jawaban ini tanpa berita'}:** ${toolError}.` : '',
      agent.quantLab && !searched && !toolError ? '_Jawaban ini dibuat tanpa mencari berita._' : '',
    ].filter(Boolean);
    return { model: data.model, choices: [{ message: { role: 'assistant', content: footer.length ? `${answer}\n\n---\n\n${footer.join('\n\n')}` : answer } }] };
  }
}

const urlsIn = (text: string) => [...new Set((text.match(/https?:\/\/[^\s<>()[\]"'`|*]+/g) ?? []).map((u) => u.replace(/[.,;:!?]+$/, '')))];

async function complete({ key, order, signal }: Run, messages: Json[], last: boolean): Promise<Json> {
  let res: Response;
  try {
    res = await fetch(`${process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1'}/chat/completions`, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', 'x-title': 'CloudHub Claw3D' },
      body: JSON.stringify({
        ...(order.length > 1 ? { models: order } : { model: order[0] }),
        max_tokens: MAX_TOKENS,
        messages,
        tools: TOOLS,
        tool_choice: last ? 'none' : 'auto',
      }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(120_000)]),
    });
  } catch (e) {
    console.error('claw3d: openrouter gagal:', e instanceof Error ? e.message : e);
    throw new ChatError('OpenRouter tidak merespons. Coba lagi.');
  }
  const data = parse(await res.text().catch(() => ''));
  if (!res.ok || !data || data.error) {
    const detail = isObj(data?.error) && typeof data.error.message === 'string' ? data.error.message : `HTTP ${res.status}`;
    console.error('claw3d: openrouter menolak:', res.status, detail);
    throw new ChatError(`OpenRouter: ${detail}`);
  }
  return data;
}
