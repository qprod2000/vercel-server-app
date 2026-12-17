/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Brand } from './components/Brand.tsx';
import { Hero } from './components/Hero.tsx';
import { FacilitiesCatalog } from './components/FacilitiesCatalog.tsx';
import { LockedCatalog } from './components/LockedCatalog.tsx';
import { AccessRequestModal } from './components/AccessRequestModal.tsx';
import { Footer } from './components/Footer.tsx';
import { ServicesSidebar } from './components/ServicesSidebar.tsx';
import { ServiceLaunchpadModal } from './components/ServiceLaunchpadModal.tsx';
import { ServerFacility } from './data/serverFacilities.ts';
import { SessionButton } from './components/SessionButton.tsx';
import { useSession } from './hooks/useSession.ts';

const SIDEBAR_KEY = 'cloudhub:sidebar-collapsed';

export default function App() {
  const session = useSession();
  // Hanya member yang sudah masuk melihat layanan, status, dan tautannya.
  // Pengunjung lain diarahkan ke formulir minta akses.
  const member = session.state === 'in';
  const [selectedFacility, setSelectedFacility] = useState<ServerFacility | null>(null);
  // Formulir minta akses; bisa juga dibuka lewat tautan #minta-akses.
  const [requestOpen, setRequestOpen] = useState(() => location.hash === '#minta-akses');
  const openRequest = useCallback(() => setRequestOpen(true), []);
  const closeRequest = useCallback(() => {
    setRequestOpen(false);
    if (location.hash === '#minta-akses') history.replaceState(null, '', location.pathname + location.search);
  }, []);
  useEffect(() => {
    const onHash = () => location.hash === '#minta-akses' && setRequestOpen(true);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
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

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-indigo-600 selection:text-white">
      {/* Di mobile sidebar tersembunyi, jadi logo tampil di kiri atas halaman */}
      <div className="lg:hidden absolute top-4 left-4 z-30">
        <Brand />
      </div>

      {/* Kanan atas: Login admin sebelum masuk, chip akun setelah masuk */}
      <div className="fixed top-4 right-4 z-40">
        <SessionButton session={session} />
      </div>

      {/* Menu layanan yang sedang berjalan (khusus member) */}
      {member && <ServicesSidebar collapsed={sidebarCollapsed} onToggle={toggleSidebar} />}

      <div
        className={`flex-1 flex flex-col transition-[padding] duration-200 ${member ? (sidebarCollapsed ? 'lg:pl-16' : 'lg:pl-72') : ''}`}
      >
        <main className="flex-1">
          {!member && (
            <div className="hidden lg:block absolute top-4 left-6 z-30">
              <Brand />
            </div>
          )}
          <Hero session={session} onRequestAccess={openRequest} />
          {member ? (
            <FacilitiesCatalog onOpenLaunchpad={setSelectedFacility} />
          ) : session.state === 'out' ? (
            <LockedCatalog onRequestAccess={openRequest} />
          ) : (
            <div className="py-16 text-center text-sm text-slate-500">Memeriksa sesi…</div>
          )}
        </main>
        <Footer onRequestAccess={openRequest} member={member} />
      </div>

      <AccessRequestModal isOpen={requestOpen} onClose={closeRequest} />

      <ServiceLaunchpadModal
        isOpen={member && selectedFacility !== null}
        facility={selectedFacility}
        onClose={() => setSelectedFacility(null)}
      />
    </div>
  );
}
