import { HUB_API } from "@/hub/config";

// Pengganti berkas JSON di ~/.openclaw/claw3d. Isinya diambil sekali dari database
// CloudHub (per akun), dibaca/ditulis dari memori, lalu setiap perubahan dikirim
// balik ke server secara berurutan.

const files = new Map<string, string>();
const dirty = new Set<string>();
let hydrating: Promise<void> | null = null;
let flushing: Promise<void> | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

const FLUSH_DELAY_MS = 500;
const RETRY_DELAY_MS = 5_000;

export async function hubRequest(path: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(`${HUB_API}${path}`, { ...init, cache: "no-store", redirect: "manual" });
  // Sesi Cloudflare Access habis = pengalihan ke halaman login.
  if (response.type === "opaqueredirect") throw new Error("Sesi login habis. Muat ulang halaman untuk masuk lagi.");
  return response;
}

export function hydrateState(): Promise<void> {
  hydrating ??= (async () => {
    const response = await hubRequest("/state");
    const body = (await response.json().catch(() => null)) as { files?: Record<string, unknown>; error?: string } | null;
    if (!response.ok || !body?.files) throw new Error(body?.error ?? `Gagal memuat data (${response.status}).`);
    for (const [name, value] of Object.entries(body.files)) files.set(name, JSON.stringify(value));
  })().catch((error) => {
    hydrating = null;
    throw error;
  });
  return hydrating;
}

export const hasFile = (name: string) => files.has(name);
export const readFile = (name: string) => files.get(name) ?? "";

export function writeFile(name: string, json: string) {
  if (files.get(name) === json) return;
  files.set(name, json);
  dirty.add(name);
  schedule(FLUSH_DELAY_MS);
}

function schedule(delay: number) {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    void flush();
  }, delay);
}

function flush(): Promise<void> {
  // Tanpa ini, blok async di bawah selesai seketika, `finally` berjalan sebelum `flushing`
  // terisi, dan semua penyimpanan berikutnya macet.
  if (dirty.size === 0) return flushing ?? Promise.resolve();
  flushing ??= (async () => {
    try {
      while (dirty.size > 0) {
        const [name] = dirty;
        dirty.delete(name);
        try {
          await put(name);
        } catch (error) {
          dirty.add(name);
          throw error;
        }
      }
    } catch (error) {
      console.error("[hub] gagal menyimpan, dicoba lagi:", error);
      schedule(RETRY_DELAY_MS);
    } finally {
      flushing = null;
    }
  })();
  return flushing;
}

async function put(name: string, keepalive = false) {
  const response = await hubRequest("/state", {
    method: "PUT",
    keepalive,
    headers: { "content-type": "application/json" },
    body: `{"name":${JSON.stringify(name)},"value":${readFile(name)}}`,
  });
  // 4xx = isinya ditolak; mengulang tidak akan membantu.
  if (response.status >= 400 && response.status < 500) {
    console.error(`[hub] ${name} ditolak server (${response.status}).`);
  } else if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => {
    for (const name of dirty) void put(name, true).catch(() => undefined);
  });
}
