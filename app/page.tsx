'use client';

import { useState, useEffect, useMemo } from 'react';
import { Activity, Database, Scan, Clock } from 'lucide-react';
import { MapView } from '@/components/Map';
import { Timeline } from '@/components/Timeline';
import { Compass } from '@/components/Compass';
import { EventDetails } from '@/components/EventDetails';
import { INITIAL_EVENTS } from '@/lib/data';
import { formatYear } from '@/lib/utils';
import type { HistoricalEvent, MapBounds } from '@/types';

export default function Home() {
  const [events, setEvents] = useState<HistoricalEvent[]>(INITIAL_EVENTS);
  const [pinnedIds, setPinnedIds] = useState<Set<string>>(new Set());
  
  const [centerYear, setCenterYear] = useState(1700);
  const [zoomLevel, setZoomLevel] = useState(2); 
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number }>({ lat: 20, lng: 0 });
  const [mapBounds, setMapBounds] = useState<MapBounds | null>(null);
  const [mapInstance, setMapInstance] = useState<any>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  
  const [selectedEvent, setSelectedEvent] = useState<HistoricalEvent | null>(null);
  const [liveMode, setLiveMode] = useState(false);
  const [lensActive, setLensActive] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Event cleanup (remove old events that aren't pinned)
  useEffect(() => {
    const interval = setInterval(() => {
      setEvents(current => {
        const now = Date.now();
        if (current.length < 100) return current; 
        return current.filter(e => {
          if (pinnedIds.has(e.id)) return true;
          if (now - e.lastSeen < 120000) return true; // Keep for 2 minutes
          return false;
        });
      });
    }, 10000);
    return () => clearInterval(interval);
  }, [pinnedIds]);

  // Background Fetch (Debounced)
  useEffect(() => {
    if (!liveMode || !mapBounds) return;

    const timer = setTimeout(async () => {
      if (lensActive) return; // Don't fetch in background when lens is active
      
      const timeWindow = 1500 * zoomLevel;
      console.log('[Frontend] Starting background fetch...', { centerYear, timeWindow, mapBounds });
      
      try {
        const response = await fetch('/api/history/fetch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            minYear: centerYear - timeWindow/2,
            maxYear: centerYear + timeWindow/2,
            bounds: mapBounds,
            isDeepScan: false
          })
        });
        
        const data = await response.json();
        console.log('[Frontend] Background fetch response:', data.events?.length || 0, 'events');
        
        if (data.events && data.events.length > 0) {
          console.log('[Frontend] Adding', data.events.length, 'new events');
          setEvents(prev => {
            const existing = new Set(prev.map(e => e.id));
            const uniqueNew = data.events.filter((e: HistoricalEvent) => !existing.has(e.id));
            return [...prev, ...uniqueNew];
          });
        } else {
          console.log('[Frontend] No new events found');
        }
      } catch (error) {
        console.error('Failed to fetch events:', error);
      }
    }, 2000); 

    return () => clearTimeout(timer);
  }, [centerYear, mapBounds, liveMode, zoomLevel, lensActive]);

  const handleLensScan = async (bounds: MapBounds) => {
    if (!lensActive) return;
    console.log('[Frontend] Lens scan triggered:', bounds);
    setIsLoading(true);
    
    try {
      const response = await fetch('/api/history/lens-scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bounds,
          centerYear
        })
      });
      
      const data = await response.json();
      console.log('[Frontend] Lens scan response:', data.events?.length || 0, 'events');
      
      if (data.events && data.events.length > 0) {
        console.log('[Frontend] Adding', data.events.length, 'lens scan events');
        setEvents(prev => {
          const existing = new Set(prev.map(e => e.id));
          const uniqueNew = data.events.filter((e: HistoricalEvent) => !existing.has(e.id));
          return [...prev, ...uniqueNew];
        });
      } else {
        console.log('[Frontend] No events found in lens scan');
      }
    } catch (error) {
      console.error('Lens scan failed:', error);
    }
    
    setIsLoading(false);
  };

  const togglePin = (id: string) => {
    setPinnedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const deleteEvent = (id: string) => {
    setEvents(prev => prev.filter(e => e.id !== id));
    setSelectedEvent(null);
  };

  const handleEventClick = (event: HistoricalEvent) => {
    setSelectedEvent(event);
    setCenterYear(event.start);
    if (mapInstance) {
      mapInstance.flyTo([event.lat, event.lng], 8, {
        animate: true,
        duration: 1.5
      });
    }
  };

  const pinnedEvents = useMemo(() => 
    events.filter(e => pinnedIds.has(e.id)), 
  [events, pinnedIds]);

  const mapEvents = useMemo(() => {
    const timeWindow = 1500 * zoomLevel;
    return events.filter(e => {
       const isVisibleTime = Math.abs(e.start - centerYear) < (timeWindow / 2);
       return isVisibleTime || pinnedIds.has(e.id);
    }).map(e => ({...e, isPinned: pinnedIds.has(e.id)}));
  }, [events, centerYear, zoomLevel, pinnedIds]);

  return (
    <div className="flex flex-col h-screen w-full bg-slate-950 text-slate-200 font-sans overflow-hidden">
      
      <header className="h-14 bg-slate-900/80 backdrop-blur border-b border-slate-800 flex items-center px-4 justify-between z-50 relative">
        <div className="flex items-center space-x-2">
          <Activity className="text-blue-500" />
          <h1 className="font-bold text-lg tracking-wide">Chrono<span className="text-blue-500">Map</span> <span className="text-xs font-normal text-slate-500 ml-2">PRO</span></h1>
        </div>

        <div className="flex items-center space-x-4">
          {/* Lens Toggle */}
          <button 
            onClick={() => setLensActive(!lensActive)}
            className={`flex items-center space-x-2 px-3 py-1.5 rounded-full text-xs border transition-all ${lensActive ? 'bg-blue-500/20 border-blue-500 text-blue-400' : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700'}`}
            title="Activate Scanning Lens"
          >
            <Scan size={14} />
            <span>{lensActive ? 'LENS ACTIVE' : 'LENS TOOL'}</span>
          </button>

          <button 
            onClick={() => setLiveMode(!liveMode)}
            className={`flex items-center space-x-2 px-3 py-1.5 rounded-full text-xs border transition-all ${liveMode ? 'bg-red-500/10 border-red-500 text-red-400 animate-pulse' : 'bg-slate-800 border-slate-700 text-slate-400'}`}
          >
            <Database size={14} />
            <span>{liveMode ? 'LIVE' : 'OFFLINE'}</span>
            {!lensActive && isLoading && <span className="w-2 h-2 bg-red-500 rounded-full animate-ping"/>}
          </button>

          <div className="text-sm font-mono text-blue-400 bg-blue-900/20 px-3 py-1 rounded border border-blue-500/30 min-w-[100px] text-center">
            {formatYear(centerYear)}
          </div>
        </div>
      </header>

      <div className="flex-1 flex flex-col relative">
        
        <div className="flex-1 relative min-h-[50%] border-b-4 border-slate-800">
          <MapView 
            events={mapEvents}
            centerYear={centerYear} 
            onEventClick={handleEventClick}
            onMapMove={(center, bounds) => {
              setMapCenter(center);
              setMapBounds(bounds);
            }}
            setMapInstance={setMapInstance}
            hoveredId={hoveredId}
            setHoveredId={setHoveredId}
            lensActive={lensActive}
            onLensScan={handleLensScan}
            isScanning={isLoading && lensActive}
          />
          
          {/* Compass (Top Right) */}
          <Compass 
            centerYear={centerYear} 
            mapCenter={mapCenter} 
            pinnedEvents={pinnedEvents} 
            onPinClick={handleEventClick}
          />

          {/* Info Card (Top Left) */}
          <EventDetails 
            event={selectedEvent} 
            isPinned={selectedEvent ? pinnedIds.has(selectedEvent.id) : false}
            onClose={() => setSelectedEvent(null)} 
            onPin={togglePin}
            onDelete={deleteEvent}
          />
          
        </div>

        <div className="h-64 relative flex-shrink-0 shadow-[0_-10px_30px_rgba(0,0,0,0.6)] z-30 bg-slate-900">
           <div className="absolute -top-6 left-4 bg-slate-900 text-slate-400 px-4 py-1 rounded-t-lg text-xs border-t border-x border-slate-700 font-bold flex items-center space-x-2">
            <Clock size={12} />
            <span>TIMELINE</span>
          </div>

          <Timeline 
            centerYear={centerYear} 
            setCenterYear={setCenterYear}
            zoomLevel={zoomLevel}
            setZoomLevel={setZoomLevel}
            events={events}
            pinnedIds={pinnedIds}
            hoveredId={hoveredId}
            setHoveredId={setHoveredId}
            onEventClick={handleEventClick}
          />
        </div>

      </div>
    </div>
  );
}
