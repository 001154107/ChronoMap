'use client';

import React from 'react';
import { ArrowUpRight, type LucideIcon } from 'lucide-react';
import { formatYear, getDistanceKm, getBearing } from '@/lib/utils';
import type { HistoricalEvent } from '@/types';

interface CompassProps {
  centerYear: number;
  mapCenter: { lat: number; lng: number } | null;
  pinnedEvents: HistoricalEvent[];
  onPinClick: (event: HistoricalEvent) => void;
}

export const Compass: React.FC<CompassProps> = ({ centerYear, mapCenter, pinnedEvents, onPinClick }) => {
  if (!mapCenter || pinnedEvents.length === 0) return null;

  const indicators = pinnedEvents.map(event => {
    const distKm = getDistanceKm(mapCenter.lat, mapCenter.lng, event.lat, event.lng);
    const bearing = getBearing(mapCenter.lat, mapCenter.lng, event.lat, event.lng);
    const timeDiff = centerYear - event.start;
    return { event, distKm, bearing, timeDiff };
  });

  return (
    <div className="absolute top-20 right-4 flex flex-col space-y-2 items-end z-[400] pointer-events-none">
         {indicators.map(({ event, distKm, bearing, timeDiff }) => (
           <div 
             key={event.id} 
             onClick={(e) => { e.stopPropagation(); onPinClick(event); }}
             className="bg-black/80 text-white p-2 rounded border border-yellow-500/50 text-xs flex items-center space-x-3 pointer-events-auto backdrop-blur-sm shadow-xl transition-all hover:scale-105 cursor-pointer hover:bg-slate-800"
           >
              <div className="flex flex-col items-end">
                <span className="font-bold text-yellow-400">{event.title}</span>
                <span className="text-slate-400">
                  {Math.abs(timeDiff).toFixed(0)} yrs {timeDiff > 0 ? 'ago' : 'future'}
                </span>
              </div>
              <div className="relative w-8 h-8 flex items-center justify-center border border-slate-600 rounded-full bg-slate-900">
                 <ArrowUpRight 
                    size={16} 
                    className="text-yellow-500" 
                    style={{ transform: `rotate(${bearing - 45}deg)` }} 
                 />
              </div>
              <div className="w-16 text-right text-slate-400 font-mono">
                {distKm > 1000 ? (distKm/1000).toFixed(1) + 'k km' : distKm.toFixed(0) + ' km'}
              </div>
           </div>
         ))}
    </div>
  );
};
