import { EventType, type HistoricalEvent } from '@/types';

export const INITIAL_EVENTS: HistoricalEvent[] = [
  {
    id: 'trex',
    title: "T-Rex Roams North America",
    description: "The Tyrannosaurus rex lives throughout what is now western North America.",
    start: -68000000,
    end: -66000000,
    lat: 45.0,
    lng: -105.0,
    type: EventType.SPAN,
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
    type: EventType.SPAN,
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
    type: EventType.POINT,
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
    type: EventType.POINT,
    color: "#2563eb",
    category: "Colonization",
    lastSeen: Date.now()
  }
];
