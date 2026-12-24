// Pencarian web untuk agen Claw3D lewat server MCP Exa, sumber yang sama dengan AI Chat.
// Tanpa kunci pun jalan, dengan batas pemakaian; EXA_API_KEY (opsional) menaikkan batasnya.

import { createMCPClient } from '@ai-sdk/mcp';

const EXA_URL = 'https://mcp.exa.ai/mcp';
const RESULTS = 5;
const MAX_RESULT_CHARS = 1800;
const MAX_PAGE_CHARS = 9000;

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
    if (result.isError) throw new Error(text.slice(0, 200) || 'Exa menolak permintaan');
    return text;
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
