export type ViewMode = '2D' | '3D';

export type HazardCategoryGroup = 'seismic' | 'disasters' | 'fires' | 'security';

export interface CityHub {
  name: string;
  country: string;
  flag: string;
  lat: number;
  lng: number;
  timezone: string;
  utcOffset: string;
  regionName: string;
  localNews: string;
}

export interface HazardEvent {
  id: string;
  title: string;
  category: string;
  categoryGroup: HazardCategoryGroup;
  icon: string;
  source: string;
  sourceTone: 'usgs' | 'gdacs' | 'eonet' | 'noaa' | 'osint';
  severity: string;
  alertLevel: 'red' | 'orange' | 'green' | 'info';
  color: string;
  lat: number;
  lng: number;
  timestamp: string;
  coordsStr: string;
  population: string;
  desc: string;
  localNews: string;
  url: string;
  fallbackUrl?: string;
  magnitude?: number;
  windKmh?: number;
  eonetId?: string;
  isoDate?: string;
  magnitudeValue?: number;
  magnitudeUnit?: string;
}

export interface EonetObservationPoint {
  date: string;
  timestamp: string;
  lat: number;
  lng: number;
  coordsStr: string;
  magnitudeValue?: number;
  magnitudeUnit?: string;
}

export interface EonetEventDetail {
  id: string;
  title: string;
  description: string | null;
  closed: string | null;
  link: string;
  categories: Array<{ id: string; title: string }>;
  sources: Array<{ id: string; url: string }>;
  observations: EonetObservationPoint[];
}

export interface FeedSourceStatus {
  id: string;
  name: string;
  status: 'active' | 'degraded' | 'unconfigured';
  count: number;
  note: string;
}

export interface HazardsApiResponse {
  updatedAt: string;
  events: HazardEvent[];
  sources: FeedSourceStatus[];
  rateLimited?: boolean;
  cooldownRemainingSec?: number;
}

export interface HourlyWindow {
  label: string;
  icon: string;
  desc: string;
  tempC: number;
}

export interface WeatherTelemetry {
  lat: number;
  lng: number;
  timezone: string;
  fetchedAt: string;
  source: string;
  tempC: number;
  apparentTempC: number;
  humidityPct: number;
  desc: string;
  wmoCode: number;
  windSpeedKmh: number;
  windDirectionDeg: number;
  windGustsKmh: number;
  precipProbPct: number;
  precipPeakHour: string;
  uvMax: number;
  uvPeakWindow: string;
  aqi: number;
  aqiScale: 'US AQI' | 'EU AQI';
  aqiCategory: string;
  pm25: number;
  aqiStation?: string;
  hourlyWindows: HourlyWindow[];
  commuteAdvice: string;
  exerciseAdvice: string;
  attireAdvice: string;
  advisoryNotice: string;
}

export interface LayerVisibility {
  windArrows: boolean;
  seismic: boolean;
  disasters: boolean;
  fires: boolean;
  security: boolean;
}

export interface RadiusState {
  p1: boolean; // 5 km
  p2: boolean; // 25 km
  p3: boolean; // 50 km
}

export interface ConfigStatusResponse {
  usgs: boolean;
  gdacs: boolean;
  openMeteo: boolean;
  nasaEonet: boolean;
}

export interface GeocodeResult {
  id: number;
  name: string;
  country: string;
  countryCode?: string;
  admin1?: string;
  lat: number;
  lng: number;
  timezone: string;
  population?: number;
}

export interface UserLocation {
  lat: number;
  lng: number;
  accuracyM?: number;
  updatedAt: number;
}

export type FontScale = 'sm' | 'md' | 'lg' | 'xl';

export type FontFamilyChoice = 'inter' | 'system' | 'mono' | 'serif';

export type ThemeMode = 'dark' | 'light';

export interface RulerPoint {
  lat: number;
  lng: number;
  label?: string;
}

export interface RulerState {
  active: boolean;
  pointA: RulerPoint | null;
  pointB: RulerPoint | null;
}

export type HazardRefreshMinutes = 1 | 5 | 10 | 15;
