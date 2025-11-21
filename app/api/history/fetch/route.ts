import { NextRequest, NextResponse } from 'next/server';
import type { MapBounds } from '@/types';

// Wikidata SPARQL endpoint
const WIKIDATA_ENDPOINT = 'https://query.wikidata.org/sparql';

export async function POST(request: NextRequest) {
  try {
    const { minYear, maxYear, bounds, isDeepScan = false } = await request.json();
    
    console.log('[API] Fetch request:', { minYear, maxYear, bounds, isDeepScan });
    
    if (!bounds || typeof bounds.north === 'undefined') {
      console.log('[API] Missing bounds, returning empty');
      return NextResponse.json({ events: [] });
    }
    
    // Limits: General scan protects performance. Deep scan allows tighter scrutiny.
    if (!isDeepScan && maxYear - minYear > 10000) {
      return NextResponse.json({ events: [] });
    }
    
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

    const url = `${WIKIDATA_ENDPOINT}?query=${encodeURIComponent(query)}&format=json`;

    const res = await fetch(url, {
      method: 'GET',
      headers: { 
        'Accept': 'application/json',
        'User-Agent': 'ChronoMap/1.0'
      }
    });

    const contentType = res.headers.get("content-type");
    if (contentType && contentType.indexOf("application/json") === -1) {
      return NextResponse.json({ events: [] });
    }
    
    if (!res.ok) {
      console.error('[API] Wikidata response not OK:', res.status, res.statusText);
      return NextResponse.json({ events: [] });
    }
    
    const data = await res.json();
    console.log('[API] Wikidata response:', data.results.bindings.length, 'events');
    
    const events = data.results.bindings.map((r: any) => {
      const coords = r.coord.value.replace('Point(', '').replace(')', '').split(' ');
      return {
        id: r.item.value,
        title: r.itemLabel.value,
        description: r.itemDescription ? r.itemDescription.value : 'Historical Event',
        start: new Date(r.date.value).getFullYear(),
        lat: parseFloat(coords[1]),
        lng: parseFloat(coords[0]),
        type: 'point',
        color: r.typeLabel?.value === 'battle' ? '#ef4444' : '#3b82f6',
        category: r.typeLabel?.value || 'Event',
        lastSeen: Date.now()
      };
    });
    
    console.log('[API] Returning', events.length, 'events');
    return NextResponse.json({ events });
  } catch (error) {
    console.error('Error fetching history data:', error);
    return NextResponse.json({ events: [] });
  }
}
