import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ChevronDown, Loader2, Send, X } from 'lucide-react';
import { HOME_APPS } from '../data/homeApps.ts';

// Formulir pendaftaran akses. Permintaan dikirim ke /api/minta-akses, disimpan
// di database member, dan admin menerima email untuk menyetujui atau menolak.
// Pemohon diberi tahu lewat email setelah ada keputusan.

const OPTIONS = [
  { id: 'ai-chat', label: 'AI Chat + Storyboard' },
  { id: 'nas-player', label: 'NAS Player (Multi Media Cloud)' },
  { id: 'explorer', label: 'Explorer (Penyimpanan)' },
  { id: 'emas-tracker', label: 'Emas Tracker (Harga Antam)' },
  { id: 'quant-lab', label: 'Quant Lab (Backtest Strategi)' },
] as const;

const ERRORS: Record<string, string> = {
  name: 'Isi nama Anda (minimal 2 huruf).',
  email: 'Alamat email belum benar.',
  services: 'Pilih minimal satu layanan.',
  rate_limited: 'Terlalu banyak permintaan dari jaringan ini. Coba lagi nanti.',
  full: 'Kotak permintaan sedang penuh. Coba lagi nanti.',
  not_configured: 'Formulir belum siap di server. Coba lagi nanti.',
};

export const AccessRequestModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [services, setServices] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [homeOpen, setHomeOpen] = useState(false);
  const [website, setWebsite] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [result, setResult] = useState<'pending' | 'approved'>('pending');
  const [error, setError] = useState<string | null>(null);
  const first = useRef<HTMLInputElement>(null);
  const edit = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setError(null);
  };

  useEffect(() => {
    if (!isOpen) return;
    first.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const toggle = (id: string) =>
    setServices((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) return setError(ERRORS.name);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setError(ERRORS.email);
    if (services.length === 0) return setError(ERRORS.services);
    setStatus('sending');
    try {
      const r = await fetch('/api/minta-akses', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name, email, services, note, website }),
      });
      const d = (await r.json().catch(() => ({}))) as { ok?: boolean; status?: string; error?: string; field?: string };
      if (r.ok && d.ok) {
        setResult(d.status === 'approved' ? 'approved' : 'pending');
        return setStatus('sent');
      }
      setError(ERRORS[d.field ?? ''] ?? ERRORS[d.error ?? ''] ?? 'Permintaan belum terkirim. Coba lagi sebentar lagi.');
    } catch {
      setError('Tidak bisa menghubungi server. Periksa koneksi lalu coba lagi.');
    }
    setStatus('idle');
  };

  const input =
    'w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-indigo-500';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="minta-akses-judul"
        className="w-full max-w-md max-h-[calc(100vh-2rem)] overflow-y-auto bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <span className="text-xs font-mono text-indigo-400 font-semibold">Pendaftaran</span>
            <h3 id="minta-akses-judul" className="text-lg font-bold text-white mt-0.5">Minta akses CloudHub</h3>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800" aria-label="Tutup">
            <X className="w-5 h-5" />
          </button>
        </div>

        {status === 'sent' ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-4 rounded-xl border border-emerald-500/30 bg-emerald-950/30">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-sm text-slate-200 leading-relaxed">
                {result === 'approved' ? (
                  <>
                    Email <span className="font-semibold text-white break-all">{email.trim()}</span> sudah punya akses. Klik{' '}
                    <span className="font-semibold">Masuk ke CloudHub</span> dan masukkan kode yang dikirim ke email itu.
                  </>
                ) : (
                  <>
                    Permintaan terkirim dan admin sudah diberi tahu. Kami akan mengirim email ke{' '}
                    <span className="font-semibold text-white break-all">{email.trim()}</span> begitu permintaan Anda disetujui.
                  </>
                )}
              </div>
            </div>
            <button onClick={onClose} className="w-full px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm font-semibold text-white">
              Tutup
            </button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-3.5">
            <p className="text-xs text-slate-400 leading-relaxed">
              Admin akan meninjau permintaan Anda. Setelah disetujui, Anda masuk dengan kode sekali pakai yang dikirim ke email, tanpa kata sandi.
            </p>
            <label className="block">
              <span className="block text-xs font-semibold text-slate-300 mb-1">Nama</span>
              <input ref={first} value={name} onChange={(e) => edit(setName)(e.target.value)} maxLength={80} autoComplete="name" className={input} />
            </label>
            <label className="block">
              <span className="block text-xs font-semibold text-slate-300 mb-1">Email untuk login</span>
              <input
                type="email"
                value={email}
                onChange={(e) => edit(setEmail)(e.target.value)}
                maxLength={120}
                autoComplete="email"
                placeholder="nama@contoh.com"
                className={input}
              />
            </label>
            <fieldset>
              <legend className="block text-xs font-semibold text-slate-300 mb-1.5">Layanan yang dibutuhkan</legend>
              <div className="space-y-1.5">
                {OPTIONS.map((o) => (
                  <label key={o.id} className="flex items-center gap-2.5 px-3 py-2 rounded-lg border border-slate-800 bg-slate-950/60 text-sm text-slate-200 cursor-pointer hover:border-slate-700">
                    <input type="checkbox" checked={services.includes(o.id)} onChange={() => edit(toggle)(o.id)} className="accent-indigo-500" />
                    {o.label}
                  </label>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setHomeOpen((v) => !v)}
                aria-expanded={homeOpen}
                className="mt-2 w-full flex items-center justify-between px-3 py-2 rounded-lg border border-slate-800 bg-slate-950/60 text-sm text-slate-200 hover:border-slate-700"
              >
                <span>
                  Aplikasi home server
                  {HOME_APPS.some((a) => services.includes(a.id)) && (
                    <span className="ml-1.5 text-xs text-indigo-300">({HOME_APPS.filter((a) => services.includes(a.id)).length} dipilih)</span>
                  )}
                </span>
                <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${homeOpen ? 'rotate-180' : ''}`} />
              </button>
              {homeOpen && (
                <div className="mt-1.5 space-y-1.5">
                  <p className="text-[11px] text-slate-500 leading-relaxed px-1">
                    Hanya bisa dibuka saat server di rumah menyala. Aplikasi bertanda <span className="text-amber-300">kendali server</span> memberi akses luas ke server dan hanya diberikan untuk keperluan yang jelas.
                  </p>
                  {HOME_APPS.map((a) => (
                    <label key={a.id} className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-950/60 text-sm text-slate-200 cursor-pointer hover:border-slate-700">
                      <input type="checkbox" checked={services.includes(a.id)} onChange={() => edit(toggle)(a.id)} className="accent-indigo-500" />
                      <span className="flex-1">{a.label}</span>
                      {a.full && <span className="text-[10px] px-1.5 py-0.5 rounded border border-amber-500/40 text-amber-300">kendali server</span>}
                    </label>
                  ))}
                </div>
              )}
            </fieldset>
            <label className="block">
              <span className="block text-xs font-semibold text-slate-300 mb-1">
                Keperluan <span className="font-normal text-slate-500">(opsional)</span>
              </span>
              <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={3} className={`${input} resize-none`} />
            </label>
            {/* Jebakan bot: tersembunyi dari pengguna */}
            <input
              type="text"
              name="website"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="hidden"
            />
            {error && (
              <div role="alert" className="text-xs text-rose-300">
                {error}
              </div>
            )}
            <button
              type="submit"
              disabled={status === 'sending'}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-sm font-semibold text-white"
            >
              {status === 'sending' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {status === 'sending' ? 'Mengirim…' : 'Kirim permintaan'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
