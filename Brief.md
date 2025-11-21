## Prompt for AI Agent

**Context:**
I am migrating a "Single File React" prototype called **ChronoMap Explorer** to a production-grade environment. It is a "Google Earth for History"—a dual-pane visualization tool featuring a synchronized Map (Leaflet) and Timeline (Custom Canvas/Divs).

**The Goal:**
To create an interactive history explorer where moving through time (Timeline) updates the map, and moving through space (Map) updates the context. I need to fix the data layer, which currently relies on flaky browser-side SPARQL queries to Wikidata, and implement a robust backend proxy with proper API keys.

**Current Architecture (The Prototype):**

1.  **Tech Stack:** React, Leaflet.js, Tailwind CSS, Lucide Icons.
2.  **State Management:**
    - `centerYear` (float): The source of truth for time.
    - `zoomLevel` (float): Years per pixel (controls timeline scale).
    - `mapBounds`: The current geographic viewport.
3.  **The "Time Engine":** The timeline is a custom-built strip that calculates pixel positions based on `(eventYear - centerYear) / zoomLevel`.
4.  **Features:**
    - **Synchronized Nav:** Clicking an event on the map scrolls the timeline; clicking on the timeline flies the map to the location.
    - **Compass:** Calculates vector and distance to "Pinned" events that are off-screen.
    - **Lens Tool:** A UI element intended to perform a "Deep Scan" of a specific geographic radius for historical events.

**The Problem (Why we are refactoring):**

1.  **CORS & Stability:** Fetching Wikidata (SPARQL) directly from the client triggers CORS errors and 429 (Too Many Requests) errors.
2.  **Data Quality:** The current query is too generic. We need to access better APIs (like HistoryLabs, GeoNames, or Mapbox) that require `.env` API keys.
3.  **Performance:** The "Lens" tool tries to calculate geometry on the fly and fetch data, but fails silently due to network constraints.

**Your Task (The Roadmap):**
Please take the code provided below and refactor it into a modern **Next.js Application**.

1.  **Structure:** Break the massive `OneFile.jsx` into components (`/components/Map.tsx`, `/components/Timeline.tsx`, `/hooks/useHistoryData.ts`).
2.  **Backend Proxy:** Create an API route (e.g., `/api/history/fetch`) to handle data requests server-side. This will hide my API keys and solve CORS issues.
3.  **Better Data Sources:**
    - Set up a `.env` file structure.
    - Instead of raw Wikidata, prepare the code to use **HistoryLabs API** or **NinjaAPI** for historical data.
    - Use **Mapbox** or **Google Maps** for the base layer if possible (or stick to Leaflet if easier, but proxied).
4.  **Fix the Lens Tool:** Implement the "Deep Scan" logic on the server. When the user clicks the Lens, send the bounding box to the server, perform a heavy database/API query, and return the results.

**The Code so far**
Can be found in `/Chronomap.jsx`

---

### Recommended Next Steps for You

When you move to the new environment, you will likely need to install these specific packages to replace the CDN links used in the prototype:

1.  **Leaflet for React:** `npm install leaflet react-leaflet`
2.  **TanStack Query:** `npm install @tanstack/react-query` (This manages data fetching much better than `useEffect`).
3.  **Date Handling:** `npm install date-fns` (To handle historical dates better than standard JS Date objects).

**Which API should you use?**
For the "extended API options" you mentioned, here is what you should put in your `.env` file in the new environment:

- **HistoryLabs API:** Excellent for "What happened in [Year]?" queries.
- **GeoNames:** Best for "What is this place called historically?"
- **Mapbox:** For beautiful satellite imagery that changes based on the era (if you can find historical tilesets) or just high-quality modern maps.
