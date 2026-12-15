# ATLAS

ATLAS is an interactive 3D Earth explorer. Combine ten map layers, inspect a place, or ask a question about the data. Follow aircraft and satellites, compare earthquakes with plate boundaries, or explore the latest aurora forecast over either pole.

![ATLAS in Natural mode, looking over Europe and Africa](docs/atlas.png)

## Open on Windows

Install [Node.js 24](https://nodejs.org/) and use a current browser. WebGL 2 gives the best image quality. With WebGL disabled, ATLAS automatically uses a lower-resolution canvas renderer. Extract the ZIP if you downloaded a packaged copy. Double-click **Start ATLAS.cmd**. The launcher normally opens [ATLAS on this computer](http://127.0.0.1:4173). It checks ports 4173–4175 for a matching version and uses a free port if an older build is still running. Browser preferences and bookmarks are separate for each port. Keep its terminal open and press Ctrl+C to stop the server. If ATLAS is already running, the launcher just opens the page.

The packaged build includes compiled assets. From a source checkout, the launcher installs locked dependencies and builds the first time. After editing source files, run `npm run build` again or use development mode.

## Flight board and navigation

- Open **Flight board** under Map layers. This temporarily hides other data layers. Close the panel or choose **Flights only ×** to restore them. The list sorts the regional sample by distance from the centre of the globe. Filter by callsign or aircraft type. Select a row or click an aircraft to see its altitude, speed, track and last report.
- Select **Follow flight** to keep an aircraft centred. The selected plane and its altitude label turn gold. Drag the globe or choose **Stop following** to release it. Callsigns appear where space allows. Hover over a plane for its label.
- Click or drag the **Navigator** map to jump to another region. Its crosshair follows the centre of the main globe. On a phone, open it with the globe button.
- Press **M** or click the ruler and choose two points on Earth. The readout gives the great-circle distance and initial bearing on a spherical Earth. Press **Escape** to exit.

![Aircraft selected on the globe](docs/flight.png)

## Try the new layers

- Select **Explore aurora** below the six-hour space weather chart. Choose **South** to fly over Antarctica, then click the map for forecast strength at that point. The Kp chart describes global activity. Local darkness and cloud cover affect what you can see.
- Search **AKL** or **NZAA** to inspect Auckland Airport, then ask **What is the air quality in Auckland?** Select an air quality marker to inspect individual pollutants.
- Enable **Tectonic plates** alongside **Earthquakes**, or select an **Ocean stations** marker to see the latest available water temperature and wave height.
- Press **F** to hide or restore the desktop panels. Open **Data sources** to check timestamps and retry failed requests. A partial connection means some active feeds are missing, incomplete or cached.

![Northern aurora forecast and six hours of geomagnetic activity](docs/aurora.png)

## Explore

- Drag or use the arrow keys to turn Earth. Scroll, pinch or use + and − to zoom. The target button restores the opening view. The circular arrow toggles rotation.
- Press **/** and search for a city, a flight callsign in the sample, a satellite or a pair of coordinates such as `-36.85, 174.76`. Click any point for local time and weather. Use the bookmark on a location to save it in this browser.
- Toggle the ten layers independently. Counts show records in the loaded sample. The renderer hides overlapping markers at low zoom. Click a report under **Global activity** to see its location, time and source.
- Try **Where is the ISS?**, **What’s the weather in Tokyo?**, **Show the strongest earthquake today** or **Tell me about Auckland**. The first three use records directly. Open-ended answers use the local model if configured.
- Open **Settings** for compass markings, borders, grid, city names, motion and temperature units. Click the status indicator or **Data sources** for feed health. On a phone-sized screen use the buttons below the header to open the panels. [Mobile preview](docs/mobile.png).

## How it works

Three.js renders an orthographic Earth with a custom WebGL shader. The shader combines daytime imagery, night lights, clouds and a simulated atmosphere. Lighting and cloud textures are illustrative. Natural, Night and Terrain are visual treatments of the imagery. Terrain does not measure elevation. A separate projected canvas draws the moving layers and handles marker selection.

| Layer | Data source and limits |
| --- | --- |
| Airports | [OurAirports](https://ourairports.com/data/) public domain snapshot. Includes 1,148 large airports with scheduled service and an IATA code. Search by code, identifier, city or name. |
| Plate boundaries | [PB2002](https://github.com/fraxen/tectonicplates) by Peter Bird, processed by Hugo Ahlenius, Nordpil. 241 boundary lines with rounded coordinates, available under [ODC-By 1.0](https://opendatacommons.org/licenses/by/1-0/). The model shows plate boundaries at a global scale. |
| Ocean stations | [NOAA NDBC](https://www.ndbc.noaa.gov/) stations reporting waves or water temperature. Coverage and observation times vary. |
| Air quality | [Copernicus CAMS via Open-Meteo](https://open-meteo.com/en/docs/air-quality-api). Modelled US AQI, PM2.5, PM10, nitrogen dioxide and ozone near the map centre and sampled cities. |
| Aurora | [NOAA OVATION](https://www.swpc.noaa.gov/products/aurora-30-minute-forecast). A one-degree forecast grid. Strength is a relative value from 0 to 100, not a guarantee of visibility. |
| Space weather | [NOAA SWPC](https://www.swpc.noaa.gov/products/planetary-k-index). Estimated planetary Kp, with peaks in five-minute intervals and the most recent value shown separately. |
| Aircraft | [ADS-B.lol](https://www.adsb.lol/docs/open-data/free-adsb-api) · [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Samples around the view centre, filtered for airline-style callsigns. Incomplete coverage. Samples refresh on movement and roughly every three minutes while visible. Heading trails are illustrative. Positions extrapolate for at most 90 seconds and reports expire after four minutes. Anonymous API quotas apply. |
| Satellites | [CelesTrak](https://celestrak.org/NORAD/elements/) station, weather and science groups. [satellite.js](https://github.com/shashwatak/satellite-js) computes SGP4 positions and projected paths from orbital elements cached for 125 minutes. These are estimates, with the element date shown in each detail card. |
| Earthquakes | [USGS GeoJSON](https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php), magnitude 4.5 and above over the past 24 hours. |
| Natural events | [NASA EONET](https://eonet.gsfc.nasa.gov/docs/v3), latest available point for up to 100 open events. Observations can be older than the event feed refresh. |
| Places and weather | [Open-Meteo](https://open-meteo.com/) and [GeoNames](https://www.geonames.org/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Current modelled conditions are cached for 15 minutes. The weather layer samples nearby cities. Use the point inspector for a specific location. |

For exploration only. Reports can be delayed, incomplete or unavailable. Do not rely on ATLAS for navigation or emergency decisions. The default APIs are intended for low-volume personal use. Review provider licences and quotas before a public deployment.

## Local AI and privacy

The local Node server listens on 127.0.0.1. It serves the interface and requests data from the providers above. Search terms, coordinates and extracted place names may reach those providers. The assistant does not read other apps or local documents. Chat is held in this tab. Preferences and bookmarks are stored in the browser. The server caches selected public feeds, including satellite, event, ocean and space weather records under `.cache`.

For general questions, ATLAS detects a local MAGI installation with `Rei-v1/venv/Scripts/python.exe` and `Rei-v1/qwen.gguf` under the Windows user’s local app data folder. Alternatively set `ATLAS_PYTHON` to a Python interpreter with `llama-cpp-python` and `ATLAS_MODEL` to a compatible ChatML GGUF model before starting the server. Model weights are not bundled. The Python worker runs for one request at a time, has no action tools and does not execute model responses. Answers may be inaccurate. When no model is installed the data guide still supports direct record queries.

## Development and checks

Run these commands in the repository root.

```sh
npm ci
npm run build
npm start
```

Use `npm run dev` instead of `npm start` for Vite live reload. Both use port 4173 by default. A static-only file host cannot run the API or local model. Use a backend with appropriate access controls for a public deployment.

While the server is running, use `npm test` in a second terminal. This runs a Playwright smoke test against real feeds in headless Chrome. The test needs a working network and provider quota. Set `CHANNEL=msedge` for Edge. Run `npm run test:console` to check the navigator, distance tool and responsive layout. Run `npm run test:layers` for the additional layers, focus mode, feed recovery and phone layouts. Set the environment variable `SOFTWARE=1` to exercise the fallback renderer in that suite. Set `ATLAS_URL` to override the detected local server. Run `node scripts/preview.mjs` to capture desktop and mobile previews in `.cache`.

To refresh the bundled reference layers, run `python scripts/reference.py` and rebuild. The importer reuses `.cache/ports.raw` and `.cache/plates.raw` when available. Move those two cached files aside to fetch new snapshots. Review any record count changes in the tests and documentation before releasing.

## Imagery and licences

Daytime texture from [Blue Marble via three-globe](https://github.com/vasturiano/three-globe/tree/master/example/img), night lights from the [NASA Earth Observatory 2016 Black Marble maps](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/), and the [globe.gl cloud texture](https://github.com/vasturiano/globe.gl/tree/master/example/clouds). The borders use [Natural Earth](https://www.naturalearthdata.com/) via [world-atlas](https://github.com/topojson/world-atlas). The console uses IBM Plex Sans and IBM Plex Mono, with Inter on the globe. Icons are from Lucide. See [third-party notices](public/third-party-notices.txt).
