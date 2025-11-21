import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const { bounds, centerYear } = await request.json();
    
    // This endpoint performs a deep scan for the lens tool
    // It queries within a smaller geographic area but with more event types
    
    // For now, we'll proxy to the main fetch endpoint with deep scan enabled
    const fetchUrl = new URL('/api/history/fetch', request.url);
    
    const response = await fetch(fetchUrl.toString(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        minYear: centerYear - 1000,
        maxYear: centerYear + 1000,
        bounds,
        isDeepScan: true
      })
    });
    
    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error in lens scan:', error);
    return NextResponse.json({ events: [] });
  }
}
