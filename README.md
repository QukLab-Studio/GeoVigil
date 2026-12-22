# GeoVigil — Global Weather, Air Quality & Hazard Reference Map

Copyright QukLab.Studio. Third-party components remain under their own licences.

GeoVigil is a free global weather, air quality and hazard reference map for web and Android, published by **QukLab.Studio** (Republic of Singapore) and developed by **CLaw**.

- **Web App:** [https://geovigil.netlify.app/](https://geovigil.netlify.app/)
- **Website:** [https://quklabstudio.netlify.app/](https://quklabstudio.netlify.app/)
- **Privacy Policy:** [https://quklabstudio.netlify.app/privacy-policy.html](https://quklabstudio.netlify.app/privacy-policy.html)
- **Terms:** [https://quklabstudio.netlify.app/terms.html](https://quklabstudio.netlify.app/terms.html)
- **Contact & Data Protection:** [quklab.studio@gmail.com](mailto:quklab.studio@gmail.com)
- **Support Hours:** Monday to Friday, 09:00-18:00 SGT, excluding Singapore public holidays

## Data Sources & Third-Party Components

- **Weather, Air Quality & Place Search:** Open-Meteo.com (Weather data by Open-Meteo.com)
- **Global Hazards & Advisories:** USGS, GDACS, NASA EONET, NOAA, UN News
- **Map Tiles & Rendering:** OpenFreeMap, OpenStreetMap contributors, MapLibre GL JS, Deck.gl, Leaflet
- **Optional IP Location Fallback (when GPS is unavailable):** ipwho.is, GeoJS

## Build Configuration

- **Web build (Netlify):** Leave `VITE_API_BASE_URL` unset so API requests use same-origin `/api/*` paths.
- **Android package build:** Set `VITE_API_BASE_URL=https://geovigil.netlify.app` when building so API requests resolve to the GeoVigil Netlify API server.
