/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Navbar } from './components/Navbar.tsx';
import { Hero } from './components/Hero.tsx';
import { FacilitiesCatalog } from './components/FacilitiesCatalog.tsx';
import { AccessGuideSection } from './components/AccessGuideSection.tsx';
import { Footer } from './components/Footer.tsx';
import { ServicesSidebar } from './components/ServicesSidebar.tsx';
import { ServiceLaunchpadModal } from './components/ServiceLaunchpadModal.tsx';
import { ServerFacility } from './data/serverFacilities.ts';

const SIDEBAR_KEY = 'cloudhub:sidebar-collapsed';

export default function App() {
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
      <Navbar onOpenAccess={() => scrollTo('akses')} />

      {/* Menu layanan yang sedang berjalan */}
      <ServicesSidebar collapsed={sidebarCollapsed} onToggle={toggleSidebar} />

      <div className={`flex-1 flex flex-col transition-[padding] duration-200 ${sidebarCollapsed ? 'lg:pl-16' : 'lg:pl-72'}`}>
        <main className="flex-1">
          <Hero onAccessClick={() => scrollTo('akses')} onExploreFacilities={() => scrollTo('fasilitas')} />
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
