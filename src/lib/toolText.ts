// Model gratis kadang menulis panggilan tool sebagai teks biasa, bukan lewat tool_calls:
//   <tool_call>cari_web<arg_key>query</arg_key><arg_value>BRIS</arg_value></tool_call>
//   <tool_call>{"name":"cari_web","arguments":{"query":"BRIS"}}</tool_call>
// Tanpa ini teks itu tampil sebagai jawaban agen.

const BLOCK = /<tool_call>([\s\S]*?)(?:<\/tool_call>|$)/gi;

export const hasToolText = (text: string) => /<tool_call>/i.test(text);

export const withoutToolText = (text: string) => text.replace(BLOCK, '').trim();

function value(raw: string): unknown {
  try {
    const v: unknown = JSON.parse(raw);
    // Kata kunci "2026" harus tetap teks.
    return typeof v === 'boolean' || (typeof v === 'object' && v !== null) ? v : raw;
  } catch {
    return raw;
  }
}

/** Panggilan tool di dalam teks, dalam bentuk tool_calls OpenAI. */
export function toolCallsIn(text: string) {
  return [...text.matchAll(BLOCK)].flatMap(([, body], i) => {
    let name = '';
    let args: unknown = {};
    if (body.trim().startsWith('{')) {
      const call = value(body.trim());
      if (typeof call === 'object' && call !== null && 'name' in call) {
        name = String(call.name);
        args = 'arguments' in call ? (typeof call.arguments === 'string' ? value(call.arguments) : call.arguments) : {};
      }
    } else {
      name = body.split('<')[0].trim();
      args = Object.fromEntries(
        [...body.matchAll(/<arg_key>([\s\S]*?)<\/arg_key>\s*<arg_value>([\s\S]*?)<\/arg_value>/gi)].map(([, k, v]) => [k.trim(), value(v.trim())]),
      );
    }
    return /^\w+$/.test(name) ? [{ id: `teks_${i}`, type: 'function', function: { name, arguments: JSON.stringify(args) } }] : [];
  });
}
