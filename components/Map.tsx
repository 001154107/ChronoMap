'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { HistoricalEvent, MapBounds } from '@/types';

// Define Leaflet types
declare global {
  interface Window {
    L: any;
  }
}

interface MapViewProps {
  events: HistoricalEvent[];
  centerYear: number;
  onEventClick: (event: HistoricalEvent) => void;
  onMapMove: (center: { lat: number; lng: number }, bounds: MapBounds) => void;
  setMapInstance: (map: any) => void;
  hoveredId: string | null;
  setHoveredId: (id: string | null) => void;
  lensActive: boolean;
  onLensScan: (bounds: MapBounds) => void;
  isScanning: boolean;
}

export const MapView: React.FC<MapViewProps> = ({ 
  events, 
  centerYear, 
  onEventClick, 
  onMapMove, 
  setMapInstance, 
  hoveredId, 
  setHoveredId, 
  lensActive, 
  onLensScan, 
  isScanning 
}) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const leafletMap = useRef<any>(null);
  const markersRef = useRef<Record<string, any>>({});
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  // Initialize Map
  useEffect(() => {
    if (!mapRef.current || leafletMap.current) return;

    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.appendChild(link);

    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.onload = () => {
      if (!mapRef.current) return;
      const L = window.L;
      
      const map = L.map(mapRef.current, {
        zoomControl: false,
        attributionControl: false
      }).setView([20, 0], 2);

      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        maxZoom: 19
      }).addTo(map);

      const getSafeBounds = (): MapBounds => {
        const b = map.getBounds();
        return {
          north: b.getNorth(),
          south: b.getSouth(),
          east: b.getEast(),
          west: b.getWest()
        };
      };

      map.on('moveend', () => onMapMove(map.getCenter(), getSafeBounds()));

      onMapMove(map.getCenter(), getSafeBounds());
      leafletMap.current = map;
      if(setMapInstance) setMapInstance(map);
    };
    document.head.appendChild(script);
  }, []);

  // Markers Update
  useEffect(() => {
    if (!leafletMap.current || !window.L) return;
    const L = window.L;
    const existingIds = new Set(Object.keys(markersRef.current));
    const currentEventsMap = new Map(events.map(e => [e.id, e]));
    
    existingIds.forEach(id => {
      if (!currentEventsMap.has(id)) {
        leafletMap.current.removeLayer(markersRef.current[id]);
        delete markersRef.current[id];
      }
    });

    events.forEach(event => {
      if (!markersRef.current[event.id]) {
        const isPinned = event.isPinned;
        const markerHtml = `
          <div id="marker-${event.id}" class="marker-pin transition-all duration-300" style="
            background-color: ${event.color};
            width: ${isPinned ? '18px' : '12px'};
            height: ${isPinned ? '18px' : '12px'};
            border-radius: 50%;
            border: ${isPinned ? '2px solid #fbbf24' : '2px solid white'};
            box-shadow: 0 0 ${isPinned ? '15px' : '8px'} ${event.color};
          "></div>
        `;

        const icon = L.divIcon({
          className: 'custom-marker-icon',
          html: markerHtml,
          iconSize: [20, 20],
          iconAnchor: [10, 10]
        });

        const marker = L.marker([event.lat, event.lng], { icon })
          .on('click', (e: any) => { 
             L.DomEvent.stopPropagation(e);
             onEventClick(event); 
          })
          .on('mouseover', () => setHoveredId(event.id))
          .on('mouseout', () => setHoveredId(null));
        
        marker.addTo(leafletMap.current);
        markersRef.current[event.id] = marker;
      }
    });
  }, [events, onEventClick]);

  // Hover Effects
  useEffect(() => {
    Object.keys(markersRef.current).forEach(id => {
      const el = document.getElementById(`marker-${id}`);
      if (el) {
        if (id === hoveredId) {
          el.style.transform = 'scale(1.8)';
          el.style.zIndex = '1000';
          el.style.boxShadow = `0 0 20px ${el.style.backgroundColor}`;
          el.style.borderColor = '#fff';
        } else {
          el.style.transform = 'scale(1)';
          el.style.zIndex = '1';
          el.style.boxShadow = `0 0 8px ${el.style.backgroundColor}`;
        }
      }
    });
  }, [hoveredId]);

  // Lens Mouse Logic
  const handleMouseMove = (e: React.MouseEvent) => {
    if (!lensActive || !leafletMap.current) return;
    const rect = mapRef.current!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setMousePos({ x, y });

    const map = leafletMap.current;
    const lensRadius = 100; // px

    // Scan existing events for visual hover
    events.forEach(event => {
      const latLng = window.L.latLng(event.lat, event.lng);
      const point = map.latLngToContainerPoint(latLng);
      const dx = point.x - x;
      const dy = point.y - y;
      const dist = Math.sqrt(dx*dx + dy*dy);
      
      if (dist < lensRadius) setHoveredId(event.id);
      else if (hoveredId === event.id) setHoveredId(null);
    });
  };

  const handleContainerClick = () => {
    if (lensActive && leafletMap.current) {
      const map = leafletMap.current;
      const centerPoint = window.L.point(mousePos.x, mousePos.y);
      const rimPoint = window.L.point(mousePos.x + 100, mousePos.y);
      
      const centerLatLng = map.containerPointToLatLng(centerPoint);
      const rimLatLng = map.containerPointToLatLng(rimPoint);
      
      const latDiff = Math.abs(centerLatLng.lat - rimLatLng.lat);
      const lngDiff = Math.abs(centerLatLng.lng - rimLatLng.lng);
      
      const bounds: MapBounds = {
        north: centerLatLng.lat + latDiff,
        south: centerLatLng.lat - latDiff,
        east: centerLatLng.lng + lngDiff,
        west: centerLatLng.lng - lngDiff
      };
      
      onLensScan(bounds);
    }
  };

  return (
    <div 
      className={`relative w-full h-full overflow-hidden ${lensActive ? 'cursor-crosshair' : ''}`}
      onMouseMove={handleMouseMove}
      onClick={handleContainerClick}
      onMouseLeave={() => setHoveredId(null)}
    >
      <div ref={mapRef} className="w-full h-full bg-gray-950" />
      
      {/* Lens Visual */}
      {lensActive && (
        <div 
          className="absolute pointer-events-none rounded-full border-2 border-blue-400/50 shadow-[0_0_30px_rgba(59,130,246,0.3)] z-[1000] backdrop-contrast-125"
          style={{
            width: '200px',
            height: '200px',
            left: mousePos.x - 100,
            top: mousePos.y - 100,
            background: 'radial-gradient(circle, rgba(59,130,246,0.1) 0%, rgba(0,0,0,0) 70%)'
          }}
        >
          {/* Crosshair */}
          <div className="absolute top-1/2 left-1/2 w-2 h-2 bg-blue-500 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-glow"></div>
          <div className="absolute top-0 bottom-0 left-1/2 w-px bg-blue-500/20 -translate-x-1/2"></div>
          <div className="absolute left-0 right-0 top-1/2 h-px bg-blue-500/20 -translate-y-1/2"></div>
          
          {/* Scan Animation */}
          {isScanning && (
            <div className="absolute inset-0 rounded-full border-t-2 border-blue-500 animate-spin opacity-70"></div>
          )}
          
          {/* Label */}
          <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 text-xs text-blue-300 bg-black/80 px-2 py-1 rounded whitespace-nowrap">
             {isScanning ? 'SCANNING REGION...' : 'CLICK TO SEARCH'}
          </div>
        </div>
      )}
    </div>
  );
};
