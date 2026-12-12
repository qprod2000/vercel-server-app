/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Navbar } from './components/Navbar.tsx';
import { Hero } from './components/Hero.tsx';
import { ServerStatusWidget } from './components/ServerStatusWidget.tsx';
import { FacilitiesCatalog } from './components/FacilitiesCatalog.tsx';
import { AccessGuideSection } from './components/AccessGuideSection.tsx';
import { Footer } from './components/Footer.tsx';
import { ServicesSidebar } from './components/ServicesSidebar.tsx';
import { ServiceLaunchpadModal } from './components/ServiceLaunchpadModal.tsx';
import { ServerFacility } from './data/serverFacilities.ts';

export default function App() {
  const [selectedFacility, setSelectedFacility] = useState<ServerFacility | null>(null);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-indigo-600 selection:text-white">
      <Navbar onOpenAccess={() => scrollTo('akses')} />

      {/* Menu layanan yang sedang berjalan */}
      <ServicesSidebar />

      <div className="flex-1 flex flex-col lg:pl-72">
        <main className="flex-1">
          <Hero onAccessClick={() => scrollTo('akses')} onExploreFacilities={() => scrollTo('fasilitas')} />
          <ServerStatusWidget />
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
