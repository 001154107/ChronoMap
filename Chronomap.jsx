import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { 
  Calendar, Map as MapIcon, Search, ZoomIn, ZoomOut, Info, 
  ChevronRight, Layers, Clock, Radio, MapPin, Trash2, Navigation, 
  ArrowUpRight, Database, Activity, Scan, Target, Radar
} from 'lucide-react';

// --- Data & Types ---

const generateId = () => Math.random().toString(36).substr(2, 9);

const EVENT_TYPES = {
  POINT: 'point',
  SPAN: 'span'
};

// Mock Database (Preloaded)
const INITIAL_EVENTS = [
  {
    id: 'trex',
    title: "T-Rex Roams North America",
    description: "The Tyrannosaurus rex lives throughout what is now western North America.",
    start: -68000000,
    end: -66000000,
    lat: 45.0,
    lng: -105.0,
    type: EVENT_TYPES.SPAN,
    color: "#ef4444",
    category: "Prehistory",
    lastSeen: Date.now()
  },
  {
    id: 'pyramid',
    title: "Great Pyramid of Giza",
    description: "Built as a tomb for pharaoh Khufu.",
    start: -2560,
    end: -2540,
    lat: 29.9792,
    lng: 31.1342,
    type: EVENT_TYPES.SPAN,
    color: "#d97706",
    category: "Ancient History",
    lastSeen: Date.now()
  },
  {
    id: 'caesar',
    title: "Birth of Julius Caesar",
    description: "Roman general and statesman.",
    start: -100,
    lat: 41.9028,
    lng: 12.4964,
    type: EVENT_TYPES.POINT,
    color: "#7c3aed",
    category: "Rome",
    lastSeen: Date.now()
  },
  {
    id: 'fleet',
    title: "First Fleet Arrives",
    description: "Beginning of European settlement in Australia.",
    start: 1788,
    lat: -33.98,
    lng: 151.17,
    type: EVENT_TYPES.POINT,
    color: "#2563eb",
    category: "Colonization",
    lastSeen: Date.now()
  }
];

// --- Helper Functions ---

const formatYear = (year) => {
  if (year <= -1000000) return `${Math.abs(year / 1000000).toFixed(1)} MYA`;
  if (year < 0) return `${Math.abs(Math.floor(year))} BC`;
  return `${Math.floor(year)} AD`;
};

const getDistanceKm = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Radius of the earth in km
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

const deg2rad = (deg) => deg * (Math.PI / 180);

const getBearing = (startLat, startLng, destLat, destLng) => {
  const startLatRad = deg2rad(startLat);
  const startLngRad = deg2rad(startLng);
  const destLatRad = deg2rad(destLat);
  const destLngRad = deg2rad(destLng);

  const y = Math.sin(destLngRad - startLngRad) * Math.cos(destLatRad);
  const x = Math.cos(startLatRad) * Math.sin(destLatRad) -
    Math.sin(startLatRad) * Math.cos(destLatRad) * Math.cos(destLngRad - startLngRad);
  const brng = Math.atan2(y, x);
  return (brng * 180 / Math.PI + 360) % 360;
};

// --- Wikidata Fetcher ---

const fetchWikidataEvents = async (minYear, maxYear, bounds, isDeepScan = false) => {
  if (!bounds || typeof bounds.north === 'undefined') return [];
  
  // Limits: General scan protects performance. Deep scan allows tighter scrutiny.
  if (!isDeepScan && maxYear - minYear > 10000) return []; 
  
  const south = Math.max(-90, bounds.south);
  const north = Math.min(90, bounds.north);
  const west = Math.max(-180, bounds.west);
  const east = Math.min(180, bounds.east);

  // Types of events to look for
  let types = ['wd:Q178561']; // Battles (Default)
  
  if (isDeepScan) {
    // Deep Scan: Look for Historical Events, Disasters, Cities, Buildings, Discoveries
    types.push('wd:Q1190554'); // Occurrence
    types.push('wd:Q350604');  // Historical Event
    types.push('wd:Q570116');  // Tourist Attraction (often historical)
    types.push('wd:Q515');     // Cities
  } else {
    // General Scan: Just Battles and maybe Cities if zoomed in
    const latSpan = Math.abs(north - south);
    if (latSpan < 20) types.push('wd:Q515');
  }
  
  const typeString = types.join(' ');

  const query = `
    SELECT DISTINCT ?item ?itemLabel ?itemDescription ?date ?coord ?typeLabel WHERE {
      VALUES ?type { ${typeString} }
      ?item wdt:P31 ?type.
      ?item wdt:P625 ?coord.
      ?item wdt:P571|wdt:P585 ?date.
      
      FILTER(YEAR(?date) >= ${Math.floor(minYear)} && YEAR(?date) <= ${Math.ceil(maxYear)})
      
      SERVICE wikibase:box {
        ?item wdt:P625 ?coord.
        bd:serviceParam wikibase:cornerSouthWest "Point(${west} ${south})"^^geo:wktLiteral.
        bd:serviceParam wikibase:cornerNorthEast "Point(${east} ${north})"^^geo:wktLiteral.
      }
      
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    }
    LIMIT ${isDeepScan ? 50 : 20}
  `;

  const url = `https://query.wikidata.org/sparql?query=${encodeURIComponent(query)}&format=json`;

  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
      mode: 'cors'
    });

    const contentType = res.headers.get("content-type");
    if (contentType && contentType.indexOf("application/json") === -1) return [];
    if (!res.ok) return [];
    
    const data = await res.json();
    
    return data.results.bindings.map(r => {
      const coords = r.coord.value.replace('Point(', '').replace(')', '').split(' ');
      return {
        id: r.item.value,
        title: r.itemLabel.value,
        description: r.itemDescription ? r.itemDescription.value : 'Historical Event',
        start: new Date(r.date.value).getFullYear(),
        lat: parseFloat(coords[1]),
        lng: parseFloat(coords[0]),
        type: EVENT_TYPES.POINT,
        color: r.typeLabel?.value === 'battle' ? '#ef4444' : '#3b82f6',
        category: r.typeLabel?.value || 'Event',
        lastSeen: Date.now()
      };
    });
  } catch (e) { return []; }
};

// --- Components ---

const Compass = ({ centerYear, mapCenter, pinnedEvents, onPinClick }) => {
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

const MapView = ({ 
  events, centerYear, onEventClick, onMapMove, setMapInstance, 
  hoveredId, setHoveredId, lensActive, onLensScan, isScanning 
}) => {
  const mapRef = useRef(null);
  const leafletMap = useRef(null);
  const markersRef = useRef({});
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

      const getSafeBounds = () => {
        const b = map.getBounds();
        return {
          north: b.getNorth(),
          south: b.getSouth(),
          east: b.getEast(),
          west: b.getWest()
        };
      };

      map.on('moveend', () => onMapMove(map.getCenter(), getSafeBounds()));
      
      // Click Handler for Lens Search
      map.on('click', (e) => {
        // We can't easily access the latest state here due to closure
        // Dispatch a custom event or use ref?
        // Using a hacky global check or just relying on the container click below
      });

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
          .on('click', (e) => { 
             L.DomEvent.stopPropagation(e); // Prevent map click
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
  const handleMouseMove = (e) => {
    if (!lensActive || !leafletMap.current) return;
    const rect = mapRef.current.getBoundingClientRect();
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
      // Calculate Geo Bounds of the Lens
      const map = leafletMap.current;
      // We need two points: Center and a point on the rim
      const centerPoint = window.L.point(mousePos.x, mousePos.y);
      const rimPoint = window.L.point(mousePos.x + 100, mousePos.y); // 100px radius
      
      const centerLatLng = map.containerPointToLatLng(centerPoint);
      const rimLatLng = map.containerPointToLatLng(rimPoint);
      
      // Approximate bounding box
      const latDiff = Math.abs(centerLatLng.lat - rimLatLng.lat);
      const lngDiff = Math.abs(centerLatLng.lng - rimLatLng.lng);
      
      const bounds = {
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

const Timeline = ({ centerYear, setCenterYear, zoomLevel, setZoomLevel, events, onEventClick, pinnedIds, hoveredId, setHoveredId }) => {
  const containerRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [initialYear, setInitialYear] = useState(0);

  const handleWheel = (e) => {
    e.preventDefault();
    const newZoom = e.deltaY > 0 ? zoomLevel * 1.1 : zoomLevel * 0.9;
    setZoomLevel(Math.max(0.1, Math.min(newZoom, 5000000))); 
  };

  const handleMouseDown = (e) => {
    setIsDragging(true);
    setStartX(e.clientX);
    setInitialYear(centerYear);
  };

  const handleMouseMove = (e) => {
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
  
  const ticks = [];
  for (let y = startTick; y <= endTick; y += yearStep) {
    ticks.push({ year: y, left: (y - centerYear) / zoomLevel + halfWidth });
  }

  const visibleEvents = events.filter(e => {
    const screenStart = centerYear - (halfWidth * zoomLevel * 1.5);
    const screenEnd = centerYear + (halfWidth * zoomLevel * 1.5);
    return (e.type === EVENT_TYPES.POINT 
      ? (e.start >= screenStart && e.start <= screenEnd)
      : (Math.max(e.start, screenStart) <= Math.min(e.end, screenEnd))) || pinnedIds.has(e.id);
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
          let widthPx = e.type === EVENT_TYPES.POINT ? 14 : Math.max(4, (e.end - e.start) / zoomLevel);
          const isPinned = pinnedIds.has(e.id);
          const isHovered = hoveredId === e.id;
          
          return (
            <div
              key={e.id}
              onClick={(ev) => { ev.stopPropagation(); onEventClick(e); }}
              onMouseEnter={() => setHoveredId(e.id)}
              onMouseLeave={() => setHoveredId(null)}
              className={`absolute h-3 rounded-full cursor-pointer transition-all z-20 ${e.type === EVENT_TYPES.POINT ? '-ml-1.5' : ''}`}
              style={{
                left: left,
                top: 10 + (i % 8) * 18, 
                width: e.type === EVENT_TYPES.POINT ? '14px' : `${widthPx}px`,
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
    </div>
  );
};

const EventDetails = ({ event, onClose, onPin, isPinned, onDelete }) => {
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

export default function App() {
  const [events, setEvents] = useState(INITIAL_EVENTS);
  const [pinnedIds, setPinnedIds] = useState(new Set());
  
  const [centerYear, setCenterYear] = useState(2024);
  const [zoomLevel, setZoomLevel] = useState(2); 
  const [mapCenter, setMapCenter] = useState({ lat: 20, lng: 0 });
  const [mapBounds, setMapBounds] = useState(null);
  const [mapInstance, setMapInstance] = useState(null);
  const [hoveredId, setHoveredId] = useState(null);
  
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [liveMode, setLiveMode] = useState(false);
  const [lensActive, setLensActive] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setEvents(current => {
        const now = Date.now();
        if (current.length < 100) return current; 
        return current.filter(e => {
          if (pinnedIds.has(e.id)) return true;
          if (now - e.lastSeen < 120000) return true;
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
      // Only do background fetch if NOT using lens active, to save bandwidth
      if (lensActive) return; 
      
      const timeWindow = 1500 * zoomLevel;
      const newEvents = await fetchWikidataEvents(
        centerYear - timeWindow/2,
        centerYear + timeWindow/2,
        mapBounds
      );
      
      if (newEvents.length > 0) {
        setEvents(prev => {
          const existing = new Set(prev.map(e => e.id));
          const uniqueNew = newEvents.filter(e => !existing.has(e.id));
          return [...prev, ...uniqueNew];
        });
      }
    }, 2000); 

    return () => clearTimeout(timer);
  }, [centerYear, mapBounds, liveMode, zoomLevel, lensActive]);

  const handleLensScan = async (bounds) => {
    if (!lensActive) return;
    setIsLoading(true);
    
    // Deep scan the lens region
    // We look 1000 years either side of center year for context
    const newEvents = await fetchWikidataEvents(
      centerYear - 1000,
      centerYear + 1000,
      bounds,
      true // Is Deep Scan
    );
    
    if (newEvents.length > 0) {
      setEvents(prev => {
        const existing = new Set(prev.map(e => e.id));
        const uniqueNew = newEvents.filter(e => !existing.has(e.id));
        return [...prev, ...uniqueNew];
      });
    }
    setIsLoading(false);
  };

  const togglePin = (id) => {
    setPinnedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const deleteEvent = (id) => {
    setEvents(prev => prev.filter(e => e.id !== id));
    setSelectedEvent(null);
  };

  const handleEventClick = (event) => {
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
            {/* Global Loader */}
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
            isPinned={selectedEvent && pinnedIds.has(selectedEvent.id)}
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
          
          <div className="absolute bottom-2 right-2 text-[10px] text-slate-600">
            1px = {zoomLevel < 1 ? (1/zoomLevel).toFixed(0) + ' yrs' : zoomLevel.toFixed(2) + ' yrs'}
          </div>
        </div>

      </div>
    </div>
  );
}