'use client';

import React, { useState, useRef } from 'react';
import { formatYear } from '@/lib/utils';
import { EventType, type HistoricalEvent } from '@/types';

interface TimelineProps {
  centerYear: number;
  setCenterYear: (year: number) => void;
  zoomLevel: number;
  setZoomLevel: (zoom: number) => void;
  events: HistoricalEvent[];
  onEventClick: (event: HistoricalEvent) => void;
  pinnedIds: Set<string>;
  hoveredId: string | null;
  setHoveredId: (id: string | null) => void;
}

export const Timeline: React.FC<TimelineProps> = ({ 
  centerYear, 
  setCenterYear, 
  zoomLevel, 
  setZoomLevel, 
  events, 
  onEventClick, 
  pinnedIds, 
  hoveredId, 
  setHoveredId 
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [initialYear, setInitialYear] = useState(0);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const newZoom = e.deltaY > 0 ? zoomLevel * 1.1 : zoomLevel * 0.9;
    setZoomLevel(Math.max(0.1, Math.min(newZoom, 5000000))); 
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setStartX(e.clientX);
    setInitialYear(centerYear);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    const delta = (startX - e.clientX) * zoomLevel;
    setCenterYear(initialYear + delta);
  };

  const width = containerRef.current?.clientWidth || 1000;
  const halfWidth = width / 2;
  const roughYearStep = (150 * zoomLevel); 
  const magnitude = Math.pow(10, Math.floor(Math.log10(roughYearStep)));
  const yearStep = Math.ceil(roughYearStep / magnitude) * magnitude;
  const startTick = Math.floor((centerYear - (halfWidth * zoomLevel)) / yearStep) * yearStep;
  const endTick = Math.ceil((centerYear + (halfWidth * zoomLevel)) / yearStep) * yearStep;
  
  const ticks: { year: number; left: number }[] = [];
  for (let y = startTick; y <= endTick; y += yearStep) {
    ticks.push({ year: y, left: (y - centerYear) / zoomLevel + halfWidth });
  }

  const visibleEvents = events.filter(e => {
    const screenStart = centerYear - (halfWidth * zoomLevel * 1.5);
    const screenEnd = centerYear + (halfWidth * zoomLevel * 1.5);
    return (e.type === EventType.POINT 
      ? (e.start >= screenStart && e.start <= screenEnd)
      : (Math.max(e.start, screenStart) <= Math.min(e.end || e.start, screenEnd))) || pinnedIds.has(e.id);
  });

  return (
    <div 
      ref={containerRef}
      className="relative w-full h-full bg-slate-900/95 border-t border-slate-700 cursor-col-resize select-none"
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={() => setIsDragging(false)}
      onMouseLeave={() => setIsDragging(false)}
    >
      <div className="absolute left-1/2 top-0 bottom-0 w-px bg-red-500/40 z-10 pointer-events-none" />
      
      {ticks.map(t => (
        <div key={t.year} className="absolute top-0 h-full border-l border-slate-800 text-slate-500 text-[10px] p-1" style={{ left: t.left }}>
          {formatYear(t.year)}
        </div>
      ))}

      <div className="absolute top-6 bottom-0 w-full">
        {visibleEvents.map((e, i) => {
          let left = (e.start - centerYear) / zoomLevel + halfWidth;
          let widthPx = e.type === EventType.POINT ? 14 : Math.max(4, ((e.end || e.start) - e.start) / zoomLevel);
          const isPinned = pinnedIds.has(e.id);
          const isHovered = hoveredId === e.id;
          
          return (
            <div
              key={e.id}
              onClick={(ev) => { ev.stopPropagation(); onEventClick(e); }}
              onMouseEnter={() => setHoveredId(e.id)}
              onMouseLeave={() => setHoveredId(null)}
              className={`absolute h-3 rounded-full cursor-pointer transition-all z-20 ${e.type === EventType.POINT ? '-ml-1.5' : ''}`}
              style={{
                left: left,
                top: 10 + (i % 8) * 18, 
                width: e.type === EventType.POINT ? '14px' : `${widthPx}px`,
                backgroundColor: e.color,
                border: isPinned ? '2px solid #fbbf24' : (isHovered ? '2px solid white' : 'none'),
                transform: isHovered ? 'scale(1.5) translateY(-2px)' : 'scale(1)',
                boxShadow: isHovered ? `0 0 15px ${e.color}` : 'none',
                zIndex: isHovered ? 100 : 20
              }}
            />
          );
        })}
      </div>
      
      <div className="absolute bottom-2 right-2 text-[10px] text-slate-600">
        1px = {zoomLevel < 1 ? (1/zoomLevel).toFixed(0) + ' yrs' : zoomLevel.toFixed(2) + ' yrs'}
      </div>
    </div>
  );
};
