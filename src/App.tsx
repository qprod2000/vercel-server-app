/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { Brand } from './components/Brand.tsx';
import { Hero } from './components/Hero.tsx';
import { FacilitiesCatalog } from './components/FacilitiesCatalog.tsx';
import { AccessGuideSection } from './components/AccessGuideSection.tsx';
import { Footer } from './components/Footer.tsx';
import { ServicesSidebar } from './components/ServicesSidebar.tsx';
import { ServiceLaunchpadModal } from './components/ServiceLaunchpadModal.tsx';
import { ServerFacility } from './data/serverFacilities.ts';
import { SessionButton } from './components/SessionButton.tsx';
import { useSession } from './hooks/useSession.ts';

const SIDEBAR_KEY = 'cloudhub:sidebar-collapsed';

export default function App() {
  const session = useSession();
  const [selectedFacility, setSelectedFacility] = useState<ServerFacility | null>(null);
  // Sidebar desktop dilipat/dibuka; pilihan disimpan di browser.
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_KEY) === '1';
    } catch {
      return false;
    }
  });
  const toggleSidebar = () =>
    setSidebarCollapsed((v) => {
      try {
        localStorage.setItem(SIDEBAR_KEY, v ? '0' : '1');
      } catch {
        // abaikan: pilihan hanya berlaku sampai halaman ditutup
      }
      return !v;
    });

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-indigo-600 selection:text-white">
      {/* Di mobile sidebar tersembunyi, jadi logo tampil di kiri atas halaman */}
      <div className="lg:hidden absolute top-4 left-4 z-30">
        <Brand />
      </div>

      {/* Kanan atas: Masuk (atau email + Keluar) dan Cara Akses */}
      <div className="fixed top-4 right-4 z-40 flex items-start gap-2">
        <SessionButton session={session} />
        <button
          type="button"
          onClick={() => scrollTo('akses')}
          className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 active:scale-95 rounded-lg shadow-lg shadow-indigo-600/30 transition-all flex items-center gap-1.5"
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>Cara Akses</span>
        </button>
      </div>

      {/* Menu layanan yang sedang berjalan */}
      <ServicesSidebar collapsed={sidebarCollapsed} onToggle={toggleSidebar} />

      <div className={`flex-1 flex flex-col transition-[padding] duration-200 ${sidebarCollapsed ? 'lg:pl-16' : 'lg:pl-72'}`}>
        <main className="flex-1">
          <Hero session={session} />
          <FacilitiesCatalog onOpenLaunchpad={setSelectedFacility} />
          <AccessGuideSection />
        </main>
        <Footer />
      </div>

      <ServiceLaunchpadModal
        isOpen={selectedFacility !== null}
        facility={selectedFacility}
        onClose={() => setSelectedFacility(null)}
      />
    </div>
  );
}
