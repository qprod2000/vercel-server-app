import React from 'react';
import { Globe, HardDrive } from 'lucide-react';
import type { ServerFacility } from '../data/serverFacilities.ts';

export function categoryIcon(category: ServerFacility['category']) {
  return category === 'storage' ? (
    <HardDrive className="w-4 h-4 text-cyan-400" />
  ) : (
    <Globe className="w-4 h-4 text-indigo-400" />
  );
}
