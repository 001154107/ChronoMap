export enum EventType {
  POINT = 'point',
  SPAN = 'span',
}

export interface HistoricalEvent {
  id: string;
  title: string;
  description: string;
  start: number;
  end?: number;
  lat: number;
  lng: number;
  type: EventType;
  color: string;
  category: string;
  lastSeen: number;
  isPinned?: boolean;
}

export interface MapBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface TimelineConfig {
  centerYear: number;
  zoomLevel: number;
}

export interface FetchEventsParams {
  minYear: number;
  maxYear: number;
  bounds: MapBounds;
  isDeepScan?: boolean;
}

export interface LensScanParams {
  centerLat: number;
  centerLng: number;
  radiusKm: number;
  centerYear: number;
}
