# ChronoMap - Google Earth for History

An interactive history explorer featuring synchronized map and timeline visualization. Navigate through space and time to discover historical events from prehistory to modern day.

![ChronoMap Interface](https://via.placeholder.com/800x400?text=ChronoMap+Interface)

## Features

- 🗺️ **Interactive Map**: Leaflet-based map with dynamic event markers
- ⏱️ **Custom Timeline**: Drag and zoom through millions of years of history
- 🧭 **Compass System**: Track pinned events that are off-screen
- 🔍 **Lens Tool**: Deep scan specific geographic regions for hidden events
- 🔴 **Live Mode**: Automatic background fetching of historical events
- 📌 **Event Pinning**: Keep important events visible and tracked
- 🌐 **Backend Proxy**: Server-side API handling to avoid CORS issues

## Tech Stack

- **Framework**: Next.js 14+ (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **Mapping**: Leaflet.js with React-Leaflet
- **Data Fetching**: TanStack Query
- **Icons**: Lucide React
- **Deployment**: Docker + Google Cloud Run

## Getting Started

### Prerequisites

- Node.js 20+
- npm or yarn
- (Optional) Docker for containerization
- (Optional) Google Cloud account for deployment

### Local Development

1. **Clone the repository**

   ```bash
   git clone <your-repo-url>
   cd ChronoMap
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Set up environment variables** (optional)

   ```bash
   cp .env.example .env
   ```

   Edit `.env` and add your API keys if you have them.

4. **Run the development server**

   ```bash
   npm run dev
   ```

5. **Open your browser**
   Navigate to [http://localhost:3000](http://localhost:3000)

### Building for Production

```bash
npm run build
npm start
```

## Docker Deployment

### Build and Run Locally

```bash
# Build the Docker image
docker build -t chronomap .

# Run the container
docker run -p 8080:8080 chronomap
```

Or use Docker Compose:

```bash
docker-compose up
```

Access at [http://localhost:3000](http://localhost:3000)

## Google Cloud Run Deployment

### Manual Deployment

1. **Set up Google Cloud Project**

   ```bash
   gcloud config set project YOUR_PROJECT_ID
   ```

2. **Enable required APIs**

   ```bash
   gcloud services enable run.googleapis.com
   gcloud services enable containerregistry.googleapis.com
   ```

3. **Build and deploy**
   ```bash
   gcloud builds submit --config cloudbuild.yaml
   ```

### Automated Deployment with GitHub Actions

1. **Create a Google Cloud Service Account**

   - Go to Google Cloud Console
   - Create a service account with Cloud Run Admin and Storage Admin roles
   - Create and download a JSON key

2. **Set up GitHub Secrets**

   - Go to your GitHub repository settings
   - Add the following secrets:
     - `GCP_PROJECT_ID`: Your Google Cloud project ID
     - `GCP_SA_KEY`: The JSON key file content

3. **Push to main branch**
   ```bash
   git add .
   git commit -m "Deploy ChronoMap"
   git push origin main
   ```

The GitHub Action will automatically build and deploy to Cloud Run!

## Environment Variables

The application supports the following environment variables:

- `HISTORYLABS_API_KEY`: (Optional) API key for HistoryLabs
- `GEONAMES_USERNAME`: (Optional) Username for GeoNames API
- `MAPBOX_TOKEN`: (Optional) Token for Mapbox tiles
- `NEXT_PUBLIC_APP_URL`: Your application URL

For Cloud Run deployment, set these via:

```bash
gcloud run services update chronomap \
  --set-env-vars "HISTORYLABS_API_KEY=your_key"
```

## Project Structure

```
ChronoMap/
├── app/
│   ├── api/
│   │   └── history/
│   │       ├── fetch/route.ts       # Main data fetching endpoint
│   │       └── lens-scan/route.ts   # Deep scan endpoint
│   ├── globals.css                   # Global styles
│   ├── layout.tsx                    # Root layout
│   └── page.tsx                      # Main application
├── components/
│   ├── Map.tsx                       # Leaflet map component
│   ├── Timeline.tsx                  # Custom timeline
│   ├── Compass.tsx                   # Off-screen indicators
│   └── EventDetails.tsx              # Event info panel
├── lib/
│   ├── data.ts                       # Initial mock data
│   └── utils.ts                      # Utility functions
├── types/
│   └── index.ts                      # TypeScript definitions
├── Dockerfile                        # Docker configuration
├── docker-compose.yml                # Local Docker setup
├── cloudbuild.yaml                   # Cloud Build config
└── .github/
    └── workflows/
        └── deploy.yml                # GitHub Actions CI/CD
```

## API Endpoints

### POST `/api/history/fetch`

Fetch historical events for a time range and geographic area.

**Request Body:**

```json
{
  "minYear": -1000,
  "maxYear": 1000,
  "bounds": {
    "north": 60,
    "south": 30,
    "east": 40,
    "west": -10
  },
  "isDeepScan": false
}
```

### POST `/api/history/lens-scan`

Perform a deep scan of a specific region.

**Request Body:**

```json
{
  "bounds": {
    "north": 52,
    "south": 48,
    "east": 2,
    "west": -2
  },
  "centerYear": 1066
}
```

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## Future Enhancements

- [ ] Integration with HistoryLabs API for enhanced data
- [ ] GeoNames integration for location context
- [ ] Mapbox integration for better maps
- [ ] 3D terrain visualization
- [ ] Historical map overlays
- [ ] User accounts and saved timelines
- [ ] Export/share functionality

## License

MIT License - See LICENSE file for details

## Acknowledgments

- Historical data from Wikidata
- Map tiles from CartoDB
- Built with Next.js and Leaflet
