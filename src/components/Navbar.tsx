import React, { useState } from 'react';
import { Server, KeyRound, Menu, X, Activity } from 'lucide-react';

interface NavbarProps {
  onOpenAccess: () => void;
}

const LINKS = [
  { href: '#status-server', label: 'Status Layanan' },
  { href: '#fasilitas', label: 'Detail Layanan' },
  { href: '#akses', label: 'Cara Akses' },
];

export const Navbar: React.FC<NavbarProps> = ({ onOpenAccess }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-800/90 bg-slate-950/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-8 px-6 py-4">
        <a href="#" className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 group">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 border border-indigo-400/40 flex items-center justify-center shadow-lg shadow-indigo-600/20 group-hover:bg-indigo-500 transition-colors">
            <Server className="w-4 h-4 text-white" />
          </div>
          <div className="flex flex-col">
            <span className="leading-none font-bold text-white tracking-tight">CloudHub</span>
            <span className="text-[10px] text-slate-400 font-mono tracking-normal leading-tight mt-0.5">adua.my.id</span>
          </div>
        </a>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
          {LINKS.map((l, i) => (
            <a key={l.href} href={l.href} className="hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5">
              {i === 0 && <Activity className="w-3.5 h-3.5 text-emerald-400" />}
              <span>{l.label}</span>
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={onOpenAccess}
            className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 active:scale-95 rounded-lg shadow-md shadow-indigo-600/30 transition-all whitespace-nowrap shrink-0 flex items-center gap-1.5"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Cara Akses</span>
          </button>

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-900 focus:outline-none"
            aria-label="Buka Menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-800 bg-slate-950 px-6 py-5 space-y-3">
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm font-medium text-slate-300 hover:text-white py-1"
            >
              {l.label}
            </a>
          ))}
        </div>
      )}
    </header>
  );
};
