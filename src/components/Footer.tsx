import React from 'react';
import { Server } from 'lucide-react';
import { SERVER_FACILITIES } from '../data/serverFacilities.ts';
import { useServiceHealth } from '../hooks/useServiceHealth.ts';
import { ADMIN_URL } from '../hooks/useSession.ts';

export const Footer: React.FC<{ onRequestAccess: () => void; member: boolean }> = ({ onRequestAccess, member }) => {
  const { upIds } = useServiceHealth(member);

  return (
    <footer className="border-t border-slate-900 bg-slate-950 text-slate-400 py-12">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 mb-10">
          <div>
            <div className="flex items-center gap-2.5 text-base font-bold text-white mb-3">
              <div className="w-6 h-6 rounded bg-indigo-600 flex items-center justify-center">
                <Server className="w-3.5 h-3.5 text-white" />
              </div>
              <span>CloudHub · adua.my.id</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed mb-4">
              Halaman muka untuk aplikasi pribadi yang sedang berjalan. Status layanan diperiksa langsung setiap menit.
            </p>
            {member && upIds && (
              <div className="text-xs text-slate-300 font-mono flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span>
                  {upIds.size}/{SERVER_FACILITIES.length} layanan berjalan
                </span>
              </div>
            )}
          </div>

          <div>
            <div className="text-xs font-semibold text-slate-200 uppercase tracking-wider mb-3">Layanan</div>
            <ul className="space-y-2 text-xs">
              {SERVER_FACILITIES.map((f) => (
                <li key={f.id}>
                  {member ? (
                    <a href={f.loginUrlExample} className="hover:text-white transition-colors">
                      {f.name}
                    </a>
                  ) : (
                    <button type="button" onClick={onRequestAccess} className="hover:text-white transition-colors text-left">
                      {f.name} · terkunci
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <div className="text-xs font-semibold text-slate-200 uppercase tracking-wider mb-3">Bantuan</div>
            <ul className="space-y-2 text-xs">
              <li>
                <button type="button" onClick={onRequestAccess} className="hover:text-white transition-colors">
                  Minta akses
                </button>
              </li>
              <li>
                <a href={ADMIN_URL} className="hover:text-white transition-colors">
                  Admin · User member
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 border-t border-slate-900 text-xs text-slate-500">
          &copy; {new Date().getFullYear()} adua.my.id
        </div>
      </div>
    </footer>
  );
};
