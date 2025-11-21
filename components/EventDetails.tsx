'use client';

import React from 'react';
import { Clock, MapIcon, MapPin, Trash2 } from 'lucide-react';
import { formatYear } from '@/lib/utils';
import type { HistoricalEvent } from '@/types';

interface EventDetailsProps {
  event: HistoricalEvent | null;
  onClose: () => void;
  onPin: (id: string) => void;
  isPinned: boolean;
  onDelete: (id: string) => void;
}

export const EventDetails: React.FC<EventDetailsProps> = ({ event, onClose, onPin, isPinned, onDelete }) => {
  if (!event) return null;
  
  return (
    <div className="absolute top-20 left-4 w-80 bg-slate-900/95 text-slate-100 rounded-lg border border-slate-700 shadow-2xl backdrop-blur-md z-[1000] animate-in slide-in-from-left-10 fade-in duration-200">
      <div className="h-1 w-full" style={{ backgroundColor: event.color }}></div>
      <div className="p-4">
        <div className="flex justify-between items-start mb-2">
          <h3 className="text-lg font-bold leading-tight">{event.title}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 hover:bg-white/10 rounded">×</button>
        </div>
        
        <div className="text-xs text-yellow-500 font-mono mb-3 flex items-center">
           <Clock size={12} className="mr-1"/>
           {formatYear(event.start)} {event.end && `- ${formatYear(event.end)}`}
        </div>

        <p className="text-sm text-slate-300 leading-relaxed mb-4 max-h-40 overflow-y-auto">
          {event.description}
        </p>
        
        <div className="flex items-center justify-between pt-3 border-t border-slate-700/50">
          <div className="text-xs text-slate-500 flex items-center">
            <MapIcon size={12} className="mr-1" /> 
            {event.lat.toFixed(2)}, {event.lng.toFixed(2)}
          </div>
          
          <div className="flex space-x-2">
            <button 
              onClick={() => onPin(event.id)}
              className={`p-2 rounded-full transition-colors ${isPinned ? 'bg-yellow-500/20 text-yellow-500 hover:bg-yellow-500/30' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}
              title={isPinned ? "Unpin Event" : "Pin Event to Compass"}
            >
              <MapPin size={16} fill={isPinned ? "currentColor" : "none"} />
            </button>
            
            <button 
              onClick={() => onDelete(event.id)}
              className="p-2 rounded-full bg-slate-800 text-red-400 hover:bg-red-900/30 hover:text-red-300 transition-colors"
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
