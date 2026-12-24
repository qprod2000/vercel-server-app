// Pencarian web untuk agen Claw3D lewat server MCP Exa, sumber yang sama dengan AI Chat.
// Tanpa kunci pun jalan, dengan batas pemakaian; EXA_API_KEY (opsional) menaikkan batasnya.

import { createMCPClient } from '@ai-sdk/mcp';

const EXA_URL = 'https://mcp.exa.ai/mcp';
const RESULTS = 5;
const MAX_RESULT_CHARS = 1800;
const MAX_PAGE_CHARS = 9000;

/** Galat Exa berisi iklan dan petunjuk untuk pengembang; pengguna cukup tahu sebab dan solusinya. */
function explain(message: string, hasKey: boolean): string {
  console.error('exa:', message.slice(0, 500));
  if (/rate limit|\b429\b/i.test(message)) {
    return hasKey ? 'batas pencarian Exa tercapai, coba lagi sebentar lagi' : 'batas pencarian gratis tanpa key habis, isi EXA_API_KEY di Vercel (project vercel-server-app)';
  }
  if (/\b(402|credits?)\b/i.test(message)) return 'kredit Exa habis';
  if (/\b(401|403)\b|api key/i.test(message)) return 'EXA_API_KEY ditolak Exa';
  if (/abort|time(d )?\s?out/i.test(message)) return 'Exa terlalu lama menjawab';
  return 'Exa sedang bermasalah';
}

async function callExa(name: string, args: Record<string, unknown>, signal: AbortSignal): Promise<string> {
  const key = (process.env.EXA_API_KEY ?? '').trim();
  const limit = AbortSignal.any([signal, AbortSignal.timeout(25_000)]);
  const client = await createMCPClient({
    name: 'cloudhub-claw3d',
    transport: {
      type: 'http',
      url: EXA_URL,
      ...(key ? { headers: { 'x-api-key': key } } : {}),
      redirect: 'error',
      fetch: (url, init) => fetch(url, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, limit]) : limit }),
    },
  });
  try {
    const result = await client.callTool({ name, arguments: args });
    const text = (Array.isArray(result.content) ? result.content : [])
      .map((p: { type: string; text?: string }) => (p.type === 'text' ? (p.text ?? '') : ''))
      .join('\n')
      .trim();
    if (result.isError) throw new Error(text || 'Exa menolak permintaan');
    return text;
  } catch (e) {
    throw new Error(explain(e instanceof Error ? e.message : String(e), Boolean(key)));
  } finally {
    await client.close().catch(() => {});
  }
}

export async function searchWeb(query: string, news: boolean, signal: AbortSignal): Promise<string> {
  const text = await callExa('web_search_exa', { query: news ? `category:news ${query}` : query, numResults: RESULTS }, signal);
  return text.split(/\n-{3,}\n/).map((r) => r.trim().slice(0, MAX_RESULT_CHARS)).join('\n\n---\n\n');
}

export async function readPage(url: string, signal: AbortSignal): Promise<string> {
  return (await callExa('web_fetch_exa', { urls: [url] }, signal)).slice(0, MAX_PAGE_CHARS);
}

export type Source = { title: string; url: string };

/** Hasil pencarian Exa berisi baris "Title: ..." dan "URL: ...". */
export function sourcesOf(text: string): Source[] {
  const out: Source[] = [];
  let title = '';
  for (const line of text.split('\n')) {
    title = /^Title:\s*(.+)$/.exec(line)?.[1]?.trim() ?? title;
    const url = /^URL:\s*(https?:\/\/\S+)$/.exec(line)?.[1];
    if (url) {
      out.push({ title: title && title !== 'N/A' ? title : url, url });
      title = '';
    }
  }
  return out;
}
