import React from 'react';
import { Server } from 'lucide-react';

// Logo CloudHub. compact = ikon saja (rel sidebar yang dilipat).
export const Brand: React.FC<{ compact?: boolean }> = ({ compact }) => (
  <a href="#" title="CloudHub · adua.my.id" className="flex items-center gap-2.5 group shrink-0">
    <span className="w-8 h-8 rounded-lg bg-indigo-600 border border-indigo-400/40 flex items-center justify-center shadow-lg shadow-indigo-600/20 group-hover:bg-indigo-500 transition-colors">
      <Server className="w-4 h-4 text-white" />
    </span>
    {!compact && (
      <span className="flex flex-col">
        <span className="leading-none text-lg font-bold text-white tracking-tight">CloudHub</span>
        <span className="text-[10px] text-slate-400 font-mono leading-tight mt-0.5">adua.my.id</span>
      </span>
    )}
  </a>
);
