import React from 'react';
import { CandlestickChart, FolderOpen, Globe, HardDrive, MessageSquare, Music, TrendingUp } from 'lucide-react';
import type { ServerFacility } from '../data/serverFacilities.ts';

// Ikon per layanan (cadangan: per kategori).
export function serviceIcon(f: Pick<ServerFacility, 'id' | 'category'>) {
  const cls = 'w-4 h-4';
  switch (f.id) {
    case 'ai-chat':
      return <MessageSquare className={`${cls} text-indigo-400`} />;
    case 'nas-player':
      return <Music className={`${cls} text-cyan-400`} />;
    case 'emas-tracker':
      return <TrendingUp className={`${cls} text-amber-400`} />;
    case 'quant-lab':
      return <CandlestickChart className={`${cls} text-emerald-400`} />;
    case 'explorer':
      return <FolderOpen className={`${cls} text-sky-400`} />;
  }
  return f.category === 'storage' ? <HardDrive className={`${cls} text-cyan-400`} /> : <Globe className={`${cls} text-indigo-400`} />;
}
