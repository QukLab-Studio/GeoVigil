import type { CityHub, HazardEvent } from '../types/radar';

export interface RegionGroup {
  color: string;
  capitals: CityHub[];
}

export const REGIONS_DATA: Record<string, RegionGroup> = {
  'North America': {
    color: '#38bdf8',
    capitals: [
      { name: 'Washington D.C.', country: 'United States', flag: '🇺🇸', lat: 38.9072, lng: -77.0369, timezone: 'America/New_York', utcOffset: 'UTC-5', regionName: 'North America', localNews: 'WTOP / NOAA National Weather Service Sterling' },
      { name: 'New York', country: 'United States', flag: '🇺🇸', lat: 40.7128, lng: -74.006, timezone: 'America/New_York', utcOffset: 'UTC-5', regionName: 'North America', localNews: 'NY1 / NWS New York Upton' },
      { name: 'Los Angeles', country: 'United States', flag: '🇺🇸', lat: 34.0522, lng: -118.2437, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'LA Times / NWS Los Angeles Oxnard' },
      { name: 'San Francisco', country: 'United States (California)', flag: '🇺🇸', lat: 37.7749, lng: -122.4194, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'KPIX / NWS San Francisco Bay Area' },
      { name: 'San Jose', country: 'United States (California)', flag: '🇺🇸', lat: 37.3382, lng: -121.8863, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'Mercury News / NWS San Jose' },
      { name: 'San Diego', country: 'United States (California)', flag: '🇺🇸', lat: 32.7157, lng: -117.1611, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'CBS8 / NWS San Diego' },
      { name: 'Sacramento', country: 'United States (California)', flag: '🇺🇸', lat: 38.5816, lng: -121.4944, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'KCRA / NWS Sacramento' },
      { name: 'Fresno', country: 'United States (California)', flag: '🇺🇸', lat: 36.7468, lng: -119.7726, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'Fresno Bee / NWS San Joaquin Valley' },
      { name: 'Bakersfield', country: 'United States (California)', flag: '🇺🇸', lat: 35.3733, lng: -119.0187, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'KGET / NWS San Joaquin Valley' },
      { name: 'Stockton', country: 'United States (California)', flag: '🇺🇸', lat: 37.9577, lng: -121.2908, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'RecordNet / NWS Sacramento' },
      { name: 'Modesto', country: 'United States (California)', flag: '🇺🇸', lat: 37.6391, lng: -120.9969, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'Modesto Bee / NWS Sacramento' },
      { name: 'Santa Rosa', country: 'United States (California)', flag: '🇺🇸', lat: 38.4404, lng: -122.7141, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'Press Democrat / NWS Bay Area' },
      { name: 'Santa Cruz', country: 'United States (California)', flag: '🇺🇸', lat: 36.9741, lng: -122.0308, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'Santa Cruz Sentinel / NWS Monterey' },
      { name: 'Salinas', country: 'United States (California)', flag: '🇺🇸', lat: 36.6777, lng: -121.6555, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'Salinas Californian / NWS Monterey' },
      { name: 'Santa Barbara', country: 'United States (California)', flag: '🇺🇸', lat: 34.4208, lng: -119.6982, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'KEYT / NWS Los Angeles' },
      { name: 'San Luis Obispo', country: 'United States (California)', flag: '🇺🇸', lat: 35.2828, lng: -120.6596, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'Tribune News / NWS Los Angeles' },
      { name: 'Long Beach', country: 'United States (California)', flag: '🇺🇸', lat: 33.7701, lng: -118.1937, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'Press-Telegram / NWS Oxnard' },
      { name: 'Oakland', country: 'United States (California)', flag: '🇺🇸', lat: 37.8044, lng: -122.2712, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'KTVU / NWS San Francisco Bay Area' },
      { name: 'Anaheim', country: 'United States (California)', flag: '🇺🇸', lat: 33.8366, lng: -117.9143, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'OC Register / NWS San Diego' },
      { name: 'Riverside', country: 'United States (California)', flag: '🇺🇸', lat: 33.9806, lng: -117.3755, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'Press-Enterprise / NWS San Diego' },
      { name: 'San Bernardino', country: 'United States (California)', flag: '🇺🇸', lat: 34.1083, lng: -117.2898, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'Sun / NWS San Diego' },
      { name: 'Palm Springs', country: 'United States (California)', flag: '🇺🇸', lat: 33.8303, lng: -116.5453, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'Desert Sun / NWS San Diego' },
      { name: 'Lancaster', country: 'United States (California)', flag: '🇺🇸', lat: 34.6868, lng: -118.1542, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'Antelope Valley Press / NWS Oxnard' },
      { name: 'Victorville', country: 'United States (California)', flag: '🇺🇸', lat: 34.5362, lng: -117.2928, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'Daily Press / NWS Las Vegas' },
      { name: 'Barstow', country: 'United States (California)', flag: '🇺🇸', lat: 34.8958, lng: -117.0173, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'Desert Dispatch / NWS Las Vegas' },
      { name: 'Bishop', country: 'United States (California)', flag: '🇺🇸', lat: 37.3614, lng: -118.3997, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'Inyo Register / NWS Las Vegas' },
      { name: 'Visalia', country: 'United States (California)', flag: '🇺🇸', lat: 36.3302, lng: -119.2921, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'Visalia Times-Delta / NWS San Joaquin Valley' },
      { name: 'Merced', country: 'United States (California)', flag: '🇺🇸', lat: 37.3022, lng: -120.483, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'Merced Sun-Star / NWS San Joaquin Valley' },
      { name: 'Ukiah', country: 'United States (California)', flag: '🇺🇸', lat: 39.1502, lng: -123.2078, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'The Ukiah Daily Journal / NWS Eureka' },
      { name: 'Yuba City', country: 'United States (California)', flag: '🇺🇸', lat: 39.1404, lng: -121.6169, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'Appeal-Democrat / NWS Sacramento' },
      { name: 'Las Vegas', country: 'United States (Nevada)', flag: '🇺🇸', lat: 36.1699, lng: -115.1398, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'Las Vegas Review-Journal / NWS Las Vegas' },
      { name: 'Reno', country: 'United States (Nevada)', flag: '🇺🇸', lat: 39.5296, lng: -119.8138, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'Reno Gazette Journal / NWS Reno' },
      { name: 'Carson City', country: 'United States (Nevada)', flag: '🇺🇸', lat: 39.1638, lng: -119.7674, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'Nevada Appeal / NWS Reno' },
      { name: 'Henderson', country: 'United States (Nevada)', flag: '🇺🇸', lat: 36.0395, lng: -114.9817, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'Henderson Independent / NWS Las Vegas' },
      { name: 'Boulder City', country: 'United States (Nevada)', flag: '🇺🇸', lat: 35.9786, lng: -114.8325, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'Boulder City Review / NWS Las Vegas' },
      { name: 'Phoenix', country: 'United States (Arizona)', flag: '🇺🇸', lat: 33.4484, lng: -112.074, timezone: 'America/Phoenix', utcOffset: 'UTC-7', regionName: 'North America', localNews: 'Arizona Republic / NWS Phoenix' },
      { name: 'Tucson', country: 'United States (Arizona)', flag: '🇺🇸', lat: 32.2226, lng: -110.9747, timezone: 'America/Phoenix', utcOffset: 'UTC-7', regionName: 'North America', localNews: 'Arizona Daily Star / NWS Tucson' },
      { name: 'Mesa', country: 'United States (Arizona)', flag: '🇺🇸', lat: 33.4152, lng: -111.8315, timezone: 'America/Phoenix', utcOffset: 'UTC-7', regionName: 'North America', localNews: 'East Valley Tribune / NWS Phoenix' },
      { name: 'Flagstaff', country: 'United States (Arizona)', flag: '🇺🇸', lat: 35.1983, lng: -111.6513, timezone: 'America/Phoenix', utcOffset: 'UTC-7', regionName: 'North America', localNews: 'Arizona Daily Sun / NWS Flagstaff' },
      { name: 'Prescott', country: 'United States (Arizona)', flag: '🇺🇸', lat: 34.54, lng: -112.4685, timezone: 'America/Phoenix', utcOffset: 'UTC-7', regionName: 'North America', localNews: 'The Daily Courier / NWS Flagstaff' },
      { name: 'Bullhead City', country: 'United States (Arizona)', flag: '🇺🇸', lat: 35.1478, lng: -114.5683, timezone: 'America/Phoenix', utcOffset: 'UTC-7', regionName: 'North America', localNews: 'Mohave Valley Daily News / NWS Las Vegas' },
      { name: 'Salt Lake City', country: 'United States (Utah)', flag: '🇺🇸', lat: 40.7608, lng: -111.891, timezone: 'America/Denver', utcOffset: 'UTC-7', regionName: 'North America', localNews: 'Salt Lake Tribune / NWS Salt Lake City' },
      { name: 'St. George', country: 'United States (Utah)', flag: '🇺🇸', lat: 37.0965, lng: -113.5684, timezone: 'America/Denver', utcOffset: 'UTC-7', regionName: 'North America', localNews: 'St. George News / NWS Salt Lake City' },
      { name: 'Cedar City', country: 'United States (Utah)', flag: '🇺🇸', lat: 37.6775, lng: -113.0619, timezone: 'America/Denver', utcOffset: 'UTC-7', regionName: 'North America', localNews: 'The Spectrum / NWS Salt Lake City' },
      { name: 'Kanab', country: 'United States (Utah)', flag: '🇺🇸', lat: 37.0475, lng: -112.5263, timezone: 'America/Denver', utcOffset: 'UTC-7', regionName: 'North America', localNews: 'Southern Utah News / NWS Salt Lake City' },
      { name: 'Seattle', country: 'United States (Washington)', flag: '🇺🇸', lat: 47.6062, lng: -122.3321, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'Seattle Times / NWS Seattle' },
      { name: 'Spokane', country: 'United States (Washington)', flag: '🇺🇸', lat: 47.6588, lng: -117.426, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'Spokesman-Review / NWS Spokane' },
      { name: 'Portland', country: 'United States (Oregon)', flag: '🇺🇸', lat: 45.5152, lng: -122.6784, timezone: 'America/Los_Angeles', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'The Oregonian / NWS Portland' },
      { name: 'Boise', country: 'United States (Idaho)', flag: '🇺🇸', lat: 43.615, lng: -116.2023, timezone: 'America/Boise', utcOffset: 'UTC-7', regionName: 'North America', localNews: 'Idaho Statesman / NWS Boise' },
      { name: 'Denver', country: 'United States (Colorado)', flag: '🇺🇸', lat: 39.7392, lng: -104.9903, timezone: 'America/Denver', utcOffset: 'UTC-7', regionName: 'North America', localNews: 'Denver Post / NWS Boulder' },
      { name: 'Colorado Springs', country: 'United States (Colorado)', flag: '🇺🇸', lat: 38.8339, lng: -104.8214, timezone: 'America/Denver', utcOffset: 'UTC-7', regionName: 'North America', localNews: 'The Gazette / NWS Pueblo' },
      { name: 'Albuquerque', country: 'United States (New Mexico)', flag: '🇺🇸', lat: 35.0844, lng: -106.6504, timezone: 'America/Denver', utcOffset: 'UTC-7', regionName: 'North America', localNews: 'Albuquerque Journal / NWS Albuquerque' },
      { name: 'Houston', country: 'United States (Texas)', flag: '🇺🇸', lat: 29.7604, lng: -95.3698, timezone: 'America/Chicago', utcOffset: 'UTC-6', regionName: 'North America', localNews: 'Houston Chronicle / NWS Houston Galveston' },
      { name: 'Dallas', country: 'United States (Texas)', flag: '🇺🇸', lat: 32.7767, lng: -96.797, timezone: 'America/Chicago', utcOffset: 'UTC-6', regionName: 'North America', localNews: 'Dallas Morning News / NWS Fort Worth' },
      { name: 'Austin', country: 'United States (Texas)', flag: '🇺🇸', lat: 30.2672, lng: -97.7431, timezone: 'America/Chicago', utcOffset: 'UTC-6', regionName: 'North America', localNews: 'Austin American-Statesman / NWS Austin San Antonio' },
      { name: 'San Antonio', country: 'United States (Texas)', flag: '🇺🇸', lat: 29.4241, lng: -98.4936, timezone: 'America/Chicago', utcOffset: 'UTC-6', regionName: 'North America', localNews: 'San Antonio Express-News / NWS San Antonio' },
      { name: 'El Paso', country: 'United States (Texas)', flag: '🇺🇸', lat: 31.7619, lng: -106.485, timezone: 'America/Denver', utcOffset: 'UTC-7', regionName: 'North America', localNews: 'El Paso Times / NWS El Paso' },
      { name: 'Atlanta', country: 'United States (Georgia)', flag: '🇺🇸', lat: 33.749, lng: -84.388, timezone: 'America/New_York', utcOffset: 'UTC-5', regionName: 'North America', localNews: 'AJC / NWS Peachtree City' },
      { name: 'Miami', country: 'United States (Florida)', flag: '🇺🇸', lat: 25.7617, lng: -80.1918, timezone: 'America/New_York', utcOffset: 'UTC-5', regionName: 'North America', localNews: 'Miami Herald / NWS Miami' },
      { name: 'Orlando', country: 'United States (Florida)', flag: '🇺🇸', lat: 28.5383, lng: -81.3792, timezone: 'America/New_York', utcOffset: 'UTC-5', regionName: 'North America', localNews: 'Orlando Sentinel / NWS Melbourne' },
      { name: 'Tampa', country: 'United States (Florida)', flag: '🇺🇸', lat: 27.9506, lng: -82.4572, timezone: 'America/New_York', utcOffset: 'UTC-5', regionName: 'North America', localNews: 'Tampa Bay Times / NWS Tampa Bay' },
      { name: 'New Orleans', country: 'United States (Louisiana)', flag: '🇺🇸', lat: 29.9511, lng: -90.0715, timezone: 'America/Chicago', utcOffset: 'UTC-6', regionName: 'North America', localNews: 'Times-Picayune / NWS New Orleans' },
      { name: 'Nashville', country: 'United States (Tennessee)', flag: '🇺🇸', lat: 36.1627, lng: -86.7816, timezone: 'America/Chicago', utcOffset: 'UTC-6', regionName: 'North America', localNews: 'The Tennessean / NWS Nashville' },
      { name: 'Minneapolis', country: 'United States (Minnesota)', flag: '🇺🇸', lat: 44.9778, lng: -93.265, timezone: 'America/Chicago', utcOffset: 'UTC-6', regionName: 'North America', localNews: 'Star Tribune / NWS Twin Cities' },
      { name: 'Detroit', country: 'United States (Michigan)', flag: '🇺🇸', lat: 42.3314, lng: -83.0458, timezone: 'America/Detroit', utcOffset: 'UTC-5', regionName: 'North America', localNews: 'Detroit Free Press / NWS Detroit' },
      { name: 'Philadelphia', country: 'United States (Pennsylvania)', flag: '🇺🇸', lat: 39.9526, lng: -75.1652, timezone: 'America/New_York', utcOffset: 'UTC-5', regionName: 'North America', localNews: 'Philadelphia Inquirer / NWS Mount Holly' },
      { name: 'Boston', country: 'United States (Massachusetts)', flag: '🇺🇸', lat: 42.3601, lng: -71.0589, timezone: 'America/New_York', utcOffset: 'UTC-5', regionName: 'North America', localNews: 'Boston Globe / NWS Boston Norton' },
      { name: 'Chicago', country: 'United States (Illinois)', flag: '🇺🇸', lat: 41.8781, lng: -87.6298, timezone: 'America/Chicago', utcOffset: 'UTC-6', regionName: 'North America', localNews: 'WGN / NWS Chicago Romeoville' },
      { name: 'Anchorage', country: 'United States (Alaska)', flag: '🇺🇸', lat: 61.2181, lng: -149.9003, timezone: 'America/Anchorage', utcOffset: 'UTC-9', regionName: 'North America', localNews: 'Anchorage Daily News / NWS Alaska Region' },
      { name: 'Fairbanks', country: 'United States (Alaska)', flag: '🇺🇸', lat: 64.8378, lng: -147.7164, timezone: 'America/Anchorage', utcOffset: 'UTC-9', regionName: 'North America', localNews: 'News-Miner / NWS Fairbanks' },
      { name: 'Honolulu', country: 'United States (Hawaii)', flag: '🇺🇸', lat: 21.3069, lng: -157.8583, timezone: 'Pacific/Honolulu', utcOffset: 'UTC-10', regionName: 'North America', localNews: 'Pacific Tsunami Warning Center / NWS Honolulu' },
      { name: 'Ottawa', country: 'Canada', flag: '🇨🇦', lat: 45.4215, lng: -75.6972, timezone: 'America/Toronto', utcOffset: 'UTC-5', regionName: 'North America', localNews: 'CBC News Ottawa / Environment Canada' },
      { name: 'Toronto', country: 'Canada', flag: '🇨🇦', lat: 43.6532, lng: -79.3832, timezone: 'America/Toronto', utcOffset: 'UTC-5', regionName: 'North America', localNews: 'CP24 / ECCC Ontario Storm Prediction' },
      { name: 'Montreal', country: 'Canada', flag: '🇨🇦', lat: 45.5017, lng: -73.5673, timezone: 'America/Toronto', utcOffset: 'UTC-5', regionName: 'North America', localNews: 'CTV Montreal / Environment Canada Quebec' },
      { name: 'Vancouver', country: 'Canada', flag: '🇨🇦', lat: 49.2827, lng: -123.1207, timezone: 'America/Vancouver', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'CBC Vancouver / Environment Canada Pacific' },
      { name: 'Calgary', country: 'Canada', flag: '🇨🇦', lat: 51.0447, lng: -114.0719, timezone: 'America/Edmonton', utcOffset: 'UTC-7', regionName: 'North America', localNews: 'Calgary Herald / Environment Canada Prairies' },
      { name: 'Edmonton', country: 'Canada', flag: '🇨🇦', lat: 53.5461, lng: -113.4938, timezone: 'America/Edmonton', utcOffset: 'UTC-7', regionName: 'North America', localNews: 'Edmonton Journal / Environment Canada' },
      { name: 'Quebec City', country: 'Canada', flag: '🇨🇦', lat: 46.8139, lng: -71.208, timezone: 'America/Toronto', utcOffset: 'UTC-5', regionName: 'North America', localNews: 'Le Soleil / ECCC Quebec' },
      { name: 'Winnipeg', country: 'Canada', flag: '🇨🇦', lat: 49.8951, lng: -97.1384, timezone: 'America/Winnipeg', utcOffset: 'UTC-6', regionName: 'North America', localNews: 'Winnipeg Free Press / ECCC Manitoba' },
      { name: 'Halifax', country: 'Canada', flag: '🇨🇦', lat: 44.6488, lng: -63.5752, timezone: 'America/Halifax', utcOffset: 'UTC-4', regionName: 'North America', localNews: 'Chronicle Herald / Canadian Hurricane Centre' },
      { name: 'Mexico City', country: 'Mexico', flag: '🇲🇽', lat: 19.4326, lng: -99.1332, timezone: 'America/Mexico_City', utcOffset: 'UTC-6', regionName: 'North America', localNews: 'El Universal / Servicio Meteorológico Nacional (SMN)' },
      { name: 'Guadalajara', country: 'Mexico', flag: '🇲🇽', lat: 20.6597, lng: -103.3496, timezone: 'America/Mexico_City', utcOffset: 'UTC-6', regionName: 'North America', localNews: 'El Informador / SMN Jalisco' },
      { name: 'Monterrey', country: 'Mexico', flag: '🇲🇽', lat: 25.6866, lng: -100.3161, timezone: 'America/Monterrey', utcOffset: 'UTC-6', regionName: 'North America', localNews: 'El Norte / SMN Nuevo León' },
      { name: 'Tijuana', country: 'Mexico', flag: '🇲🇽', lat: 32.5149, lng: -117.0382, timezone: 'America/Tijuana', utcOffset: 'UTC-8', regionName: 'North America', localNews: 'Frontera / SMN Baja California' },
      { name: 'Cancún', country: 'Mexico', flag: '🇲🇽', lat: 21.1619, lng: -86.8515, timezone: 'America/Cancun', utcOffset: 'UTC-5', regionName: 'North America', localNews: 'Novedades Quintana Roo / SMN' },
    ],
  },
  'South America': {
    color: '#34d399',
    capitals: [
      { name: 'Brasília', country: 'Brazil', flag: '🇧🇷', lat: -15.7975, lng: -47.8919, timezone: 'America/Sao_Paulo', utcOffset: 'UTC-3', regionName: 'South America', localNews: 'G1 Distrito Federal / INMET' },
      { name: 'São Paulo', country: 'Brazil', flag: '🇧🇷', lat: -23.5505, lng: -46.6333, timezone: 'America/Sao_Paulo', utcOffset: 'UTC-3', regionName: 'South America', localNews: 'Folha / CEMADEN São Paulo' },
      { name: 'Rio de Janeiro', country: 'Brazil', flag: '🇧🇷', lat: -22.9068, lng: -43.1729, timezone: 'America/Sao_Paulo', utcOffset: 'UTC-3', regionName: 'South America', localNews: 'O Globo / Alerta Rio' },
      { name: 'Salvador', country: 'Brazil', flag: '🇧🇷', lat: -12.9777, lng: -38.5016, timezone: 'America/Bahia', utcOffset: 'UTC-3', regionName: 'South America', localNews: 'Correio / INMET Nordeste' },
      { name: 'Belo Horizonte', country: 'Brazil', flag: '🇧🇷', lat: -19.9167, lng: -43.9345, timezone: 'America/Sao_Paulo', utcOffset: 'UTC-3', regionName: 'South America', localNews: 'Estado de Minas / Defesa Civil MG' },
      { name: 'Fortaleza', country: 'Brazil', flag: '🇧🇷', lat: -3.7319, lng: -38.5267, timezone: 'America/Fortaleza', utcOffset: 'UTC-3', regionName: 'South America', localNews: 'Diário do Nordeste / FUNCEME' },
      { name: 'Buenos Aires', country: 'Argentina', flag: '🇦🇷', lat: -34.6037, lng: -58.3816, timezone: 'America/Argentina/Buenos_Aires', utcOffset: 'UTC-3', regionName: 'South America', localNews: 'Clarín / Servicio Meteorológico Nacional' },
      { name: 'Córdoba', country: 'Argentina', flag: '🇦🇷', lat: -31.4201, lng: -64.1888, timezone: 'America/Argentina/Cordoba', utcOffset: 'UTC-3', regionName: 'South America', localNews: 'La Voz / SMN Córdoba' },
      { name: 'Rosario', country: 'Argentina', flag: '🇦🇷', lat: -32.9468, lng: -60.6393, timezone: 'America/Argentina/Buenos_Aires', utcOffset: 'UTC-3', regionName: 'South America', localNews: 'La Capital / SMN Santa Fe' },
      { name: 'Mendoza', country: 'Argentina', flag: '🇦🇷', lat: -32.8895, lng: -68.8458, timezone: 'America/Argentina/Mendoza', utcOffset: 'UTC-3', regionName: 'South America', localNews: 'Los Andes / SMN Cuyo' },
      { name: 'Bogotá', country: 'Colombia', flag: '🇨🇴', lat: 4.711, lng: -74.0721, timezone: 'America/Bogota', utcOffset: 'UTC-5', regionName: 'South America', localNews: 'El Tiempo / IDEAM Colombia' },
      { name: 'Medellín', country: 'Colombia', flag: '🇨🇴', lat: 6.2442, lng: -75.5812, timezone: 'America/Bogota', utcOffset: 'UTC-5', regionName: 'South America', localNews: 'El Colombiano / SIATA Medellín' },
      { name: 'Cali', country: 'Colombia', flag: '🇨🇴', lat: 3.4516, lng: -76.532, timezone: 'America/Bogota', utcOffset: 'UTC-5', regionName: 'South America', localNews: 'El País / CVC Valle' },
      { name: 'Cartagena', country: 'Colombia', flag: '🇨🇴', lat: 10.391, lng: -75.4794, timezone: 'America/Bogota', utcOffset: 'UTC-5', regionName: 'South America', localNews: 'El Universal / CIOH Caribe' },
      { name: 'Santiago', country: 'Chile', flag: '🇨🇱', lat: -33.4489, lng: -70.6693, timezone: 'America/Santiago', utcOffset: 'UTC-3', regionName: 'South America', localNews: 'SENAPRED / Dirección Meteorológica de Chile' },
      { name: 'Valparaíso', country: 'Chile', flag: '🇨🇱', lat: -33.0472, lng: -71.6127, timezone: 'America/Santiago', utcOffset: 'UTC-3', regionName: 'South America', localNews: 'El Mercurio de Valparaíso / SHOA' },
      { name: 'Lima', country: 'Peru', flag: '🇵🇪', lat: -12.0464, lng: -77.0428, timezone: 'America/Lima', utcOffset: 'UTC-5', regionName: 'South America', localNews: 'El Comercio / SENAMHI Peru' },
      { name: 'Cusco', country: 'Peru', flag: '🇵🇪', lat: -13.5319, lng: -71.9675, timezone: 'America/Lima', utcOffset: 'UTC-5', regionName: 'South America', localNews: 'Diario del Cusco / SENAMHI Sur' },
      { name: 'Quito', country: 'Ecuador', flag: '🇪🇨', lat: -0.1807, lng: -78.4678, timezone: 'America/Guayaquil', utcOffset: 'UTC-5', regionName: 'South America', localNews: 'El Universo / INAMHI Ecuador' },
      { name: 'Guayaquil', country: 'Ecuador', flag: '🇪🇨', lat: -2.1894, lng: -79.8891, timezone: 'America/Guayaquil', utcOffset: 'UTC-5', regionName: 'South America', localNews: 'El Telégrafo / INAMHI Litoral' },
      { name: 'Caracas', country: 'Venezuela', flag: '🇻🇪', lat: 10.4806, lng: -66.9036, timezone: 'America/Caracas', utcOffset: 'UTC-4', regionName: 'South America', localNews: 'INAMEH National Meteorology' },
      { name: 'Montevideo', country: 'Uruguay', flag: '🇺🇾', lat: -34.9011, lng: -56.1645, timezone: 'America/Montevideo', utcOffset: 'UTC-3', regionName: 'South America', localNews: 'El País / INUMET Uruguay' },
      { name: 'Asunción', country: 'Paraguay', flag: '🇵🇾', lat: -25.2637, lng: -57.5759, timezone: 'America/Asuncion', utcOffset: 'UTC-4', regionName: 'South America', localNews: 'ABC Color / Dirección de Meteorología' },
      { name: 'La Paz', country: 'Bolivia', flag: '🇧🇴', lat: -16.5, lng: -68.15, timezone: 'America/La_Paz', utcOffset: 'UTC-4', regionName: 'South America', localNews: 'La Razón / SENAMHI Bolivia' },
    ],
  },
  Asia: {
    color: '#f59e0b',
    capitals: [
      { name: 'Tokyo', country: 'Japan', flag: '🇯🇵', lat: 35.6762, lng: 139.6503, timezone: 'Asia/Tokyo', utcOffset: 'UTC+9', regionName: 'Asia', localNews: 'NHK World / Japan Meteorological Agency (JMA)' },
      { name: 'Osaka', country: 'Japan', flag: '🇯🇵', lat: 34.6937, lng: 135.5023, timezone: 'Asia/Tokyo', utcOffset: 'UTC+9', regionName: 'Asia', localNews: 'Kansai Regional Desk / JMA Osaka' },
      { name: 'Kyoto', country: 'Japan', flag: '🇯🇵', lat: 35.0116, lng: 135.7681, timezone: 'Asia/Tokyo', utcOffset: 'UTC+9', regionName: 'Asia', localNews: 'Kyoto Shimbun / JMA Kansai' },
      { name: 'Yokohama', country: 'Japan', flag: '🇯🇵', lat: 35.4437, lng: 139.638, timezone: 'Asia/Tokyo', utcOffset: 'UTC+9', regionName: 'Asia', localNews: 'Kanagawa Shimbun / JMA Kanto' },
      { name: 'Nagoya', country: 'Japan', flag: '🇯🇵', lat: 35.1815, lng: 136.9066, timezone: 'Asia/Tokyo', utcOffset: 'UTC+9', regionName: 'Asia', localNews: 'Chunichi Shimbun / JMA Tokai' },
      { name: 'Sapporo', country: 'Japan', flag: '🇯🇵', lat: 43.0618, lng: 141.3545, timezone: 'Asia/Tokyo', utcOffset: 'UTC+9', regionName: 'Asia', localNews: 'Hokkaido Shimbun / JMA Sapporo' },
      { name: 'Fukuoka', country: 'Japan', flag: '🇯🇵', lat: 33.5904, lng: 130.4017, timezone: 'Asia/Tokyo', utcOffset: 'UTC+9', regionName: 'Asia', localNews: 'Nishinippon Shimbun / JMA Kyushu' },
      { name: 'Seoul', country: 'South Korea', flag: '🇰🇷', lat: 37.5665, lng: 126.978, timezone: 'Asia/Seoul', utcOffset: 'UTC+9', regionName: 'Asia', localNews: 'Yonhap / Korea Meteorological Administration (KMA)' },
      { name: 'Busan', country: 'South Korea', flag: '🇰🇷', lat: 35.1796, lng: 129.0756, timezone: 'Asia/Seoul', utcOffset: 'UTC+9', regionName: 'Asia', localNews: 'Busan Ilbo / KMA Southern' },
      { name: 'Incheon', country: 'South Korea', flag: '🇰🇷', lat: 37.4563, lng: 126.7052, timezone: 'Asia/Seoul', utcOffset: 'UTC+9', regionName: 'Asia', localNews: 'KMA Metropolitan Weather' },
      { name: 'Beijing', country: 'China', flag: '🇨🇳', lat: 39.9042, lng: 116.4074, timezone: 'Asia/Shanghai', utcOffset: 'UTC+8', regionName: 'Asia', localNews: 'CCTV / China Meteorological Administration' },
      { name: 'Shanghai', country: 'China', flag: '🇨🇳', lat: 31.2304, lng: 121.4737, timezone: 'Asia/Shanghai', utcOffset: 'UTC+8', regionName: 'Asia', localNews: 'Shanghai Meteorological Service' },
      { name: 'Guangzhou', country: 'China', flag: '🇨🇳', lat: 23.1291, lng: 113.2644, timezone: 'Asia/Shanghai', utcOffset: 'UTC+8', regionName: 'Asia', localNews: 'Guangdong Meteorological Service' },
      { name: 'Shenzhen', country: 'China', flag: '🇨🇳', lat: 22.5431, lng: 114.0579, timezone: 'Asia/Shanghai', utcOffset: 'UTC+8', regionName: 'Asia', localNews: 'Shenzhen Meteorological Bureau' },
      { name: 'Chengdu', country: 'China', flag: '🇨🇳', lat: 30.5728, lng: 104.0668, timezone: 'Asia/Shanghai', utcOffset: 'UTC+8', regionName: 'Asia', localNews: 'Sichuan Meteorological Service / Seismic Desk' },
      { name: 'Chongqing', country: 'China', flag: '🇨🇳', lat: 29.563, lng: 106.5516, timezone: 'Asia/Shanghai', utcOffset: 'UTC+8', regionName: 'Asia', localNews: 'Chongqing Meteorological Bureau' },
      { name: 'Wuhan', country: 'China', flag: '🇨🇳', lat: 30.5928, lng: 114.3055, timezone: 'Asia/Shanghai', utcOffset: 'UTC+8', regionName: 'Asia', localNews: 'Hubei Meteorological Service' },
      { name: 'Xi\'an', country: 'China', flag: '🇨🇳', lat: 34.3416, lng: 108.9398, timezone: 'Asia/Shanghai', utcOffset: 'UTC+8', regionName: 'Asia', localNews: 'Shaanxi Meteorological Service' },
      { name: 'Hangzhou', country: 'China', flag: '🇨🇳', lat: 30.2741, lng: 120.1551, timezone: 'Asia/Shanghai', utcOffset: 'UTC+8', regionName: 'Asia', localNews: 'Zhejiang Meteorological Bureau' },
      { name: 'Hong Kong', country: 'Hong Kong SAR', flag: '🇭🇰', lat: 22.3193, lng: 114.1694, timezone: 'Asia/Hong_Kong', utcOffset: 'UTC+8', regionName: 'Asia', localNews: 'RTHK / Hong Kong Observatory (HKO)' },
      { name: 'Taipei', country: 'Taiwan', flag: '🇹🇼', lat: 25.033, lng: 121.5654, timezone: 'Asia/Taipei', utcOffset: 'UTC+8', regionName: 'Asia', localNews: 'Central Weather Administration (CWA)' },
      { name: 'Kaohsiung', country: 'Taiwan', flag: '🇹🇼', lat: 22.6273, lng: 120.3014, timezone: 'Asia/Taipei', utcOffset: 'UTC+8', regionName: 'Asia', localNews: 'CWA Southern Marine Desk' },
      { name: 'Singapore', country: 'Singapore', flag: '🇸🇬', lat: 1.3521, lng: 103.8198, timezone: 'Asia/Singapore', utcOffset: 'UTC+8', regionName: 'Asia', localNews: 'CNA / Meteorological Service Singapore (MSS)' },
      { name: 'Kuala Lumpur', country: 'Malaysia', flag: '🇲🇾', lat: 3.139, lng: 101.6869, timezone: 'Asia/Kuala_Lumpur', utcOffset: 'UTC+8', regionName: 'Asia', localNews: 'Bernama / MetMalaysia' },
      { name: 'George Town', country: 'Malaysia (Penang)', flag: '🇲🇾', lat: 5.4141, lng: 100.3288, timezone: 'Asia/Kuala_Lumpur', utcOffset: 'UTC+8', regionName: 'Asia', localNews: 'MetMalaysia Northern Desk' },
      { name: 'Bangkok', country: 'Thailand', flag: '🇹🇭', lat: 13.7563, lng: 100.5018, timezone: 'Asia/Bangkok', utcOffset: 'UTC+7', regionName: 'Asia', localNews: 'Thai Meteorological Department (TMD)' },
      { name: 'Chiang Mai', country: 'Thailand', flag: '🇹🇭', lat: 18.7883, lng: 98.9853, timezone: 'Asia/Bangkok', utcOffset: 'UTC+7', regionName: 'Asia', localNews: 'TMD Northern Regional Center' },
      { name: 'Manila', country: 'Philippines', flag: '🇵🇭', lat: 14.5995, lng: 120.9842, timezone: 'Asia/Manila', utcOffset: 'UTC+8', regionName: 'Asia', localNews: 'GMA News / PAGASA' },
      { name: 'Cebu City', country: 'Philippines', flag: '🇵🇭', lat: 10.3157, lng: 123.8854, timezone: 'Asia/Manila', utcOffset: 'UTC+8', regionName: 'Asia', localNews: 'PAGASA Visayas PRSD' },
      { name: 'Hanoi', country: 'Vietnam', flag: '🇻🇳', lat: 21.0285, lng: 105.8542, timezone: 'Asia/Bangkok', utcOffset: 'UTC+7', regionName: 'Asia', localNews: 'NCHMF Vietnam Hydro-Meteorological Service' },
      { name: 'Ho Chi Minh City', country: 'Vietnam', flag: '🇻🇳', lat: 10.8231, lng: 106.6297, timezone: 'Asia/Bangkok', utcOffset: 'UTC+7', regionName: 'Asia', localNews: 'NCHMF Southern Regional Desk' },
      { name: 'Jakarta', country: 'Indonesia', flag: '🇮🇩', lat: -6.2088, lng: 106.8456, timezone: 'Asia/Jakarta', utcOffset: 'UTC+7', regionName: 'Asia', localNews: 'BMKG Indonesia Geophysics & Tsunami Center' },
      { name: 'Surabaya', country: 'Indonesia', flag: '🇮🇩', lat: -7.2575, lng: 112.7521, timezone: 'Asia/Jakarta', utcOffset: 'UTC+7', regionName: 'Asia', localNews: 'BMKG Juanda East Java' },
      { name: 'New Delhi', country: 'India', flag: '🇮🇳', lat: 28.6139, lng: 77.209, timezone: 'Asia/Kolkata', utcOffset: 'UTC+5:30', regionName: 'Asia', localNews: 'India Meteorological Department (IMD)' },
      { name: 'Mumbai', country: 'India', flag: '🇮🇳', lat: 19.076, lng: 72.8777, timezone: 'Asia/Kolkata', utcOffset: 'UTC+5:30', regionName: 'Asia', localNews: 'IMD Regional Meteorological Centre Mumbai' },
      { name: 'Bengaluru', country: 'India', flag: '🇮🇳', lat: 12.9716, lng: 77.5946, timezone: 'Asia/Kolkata', utcOffset: 'UTC+5:30', regionName: 'Asia', localNews: 'Deccan Herald / IMD Bengaluru' },
      { name: 'Chennai', country: 'India', flag: '🇮🇳', lat: 13.0827, lng: 80.2707, timezone: 'Asia/Kolkata', utcOffset: 'UTC+5:30', regionName: 'Asia', localNews: 'The Hindu / IMD Chennai' },
      { name: 'Hyderabad', country: 'India', flag: '🇮🇳', lat: 17.385, lng: 78.4867, timezone: 'Asia/Kolkata', utcOffset: 'UTC+5:30', regionName: 'Asia', localNews: 'IMD Hyderabad Regional Center' },
      { name: 'Dhaka', country: 'Bangladesh', flag: '🇧🇩', lat: 23.8103, lng: 90.4125, timezone: 'Asia/Dhaka', utcOffset: 'UTC+6', regionName: 'Asia', localNews: 'Bangladesh Meteorological Department (BMD)' },
      { name: 'Islamabad', country: 'Pakistan', flag: '🇵🇰', lat: 33.6844, lng: 73.0479, timezone: 'Asia/Karachi', utcOffset: 'UTC+5', regionName: 'Asia', localNews: 'Pakistan Meteorological Department (PMD)' },
      { name: 'Karachi', country: 'Pakistan', flag: '🇵🇰', lat: 24.8607, lng: 67.0011, timezone: 'Asia/Karachi', utcOffset: 'UTC+5', regionName: 'Asia', localNews: 'Dawn / PMD Karachi Regional' },
      { name: 'Ulaanbaatar', country: 'Mongolia', flag: '🇲🇳', lat: 47.8864, lng: 106.9057, timezone: 'Asia/Ulaanbaatar', utcOffset: 'UTC+8', regionName: 'Asia', localNews: 'NAMEM Mongolia National Agency' },
      { name: 'Astana', country: 'Kazakhstan', flag: '🇰🇿', lat: 51.1694, lng: 71.4491, timezone: 'Asia/Almaty', utcOffset: 'UTC+5', regionName: 'Asia', localNews: 'Kazhydromet National Weather Service' },
      { name: 'Almaty', country: 'Kazakhstan', flag: '🇰🇿', lat: 43.222, lng: 76.8512, timezone: 'Asia/Almaty', utcOffset: 'UTC+5', regionName: 'Asia', localNews: 'Kazhydromet Almaty Center' },
      { name: 'Pyongyang', country: 'North Korea', flag: '🇰🇵', lat: 39.0392, lng: 125.7625, timezone: 'Asia/Pyongyang', utcOffset: 'UTC+9', regionName: 'Asia', localNews: 'State Hydrometeorological Administration' },
    ],
  },
  Europe: {
    color: '#818cf8',
    capitals: [
      { name: 'London', country: 'United Kingdom', flag: '🇬🇧', lat: 51.5074, lng: -0.1278, timezone: 'Europe/London', utcOffset: 'UTC+0', regionName: 'Europe', localNews: 'BBC News / UK Met Office' },
      { name: 'Manchester', country: 'United Kingdom', flag: '🇬🇧', lat: 53.4808, lng: -2.2426, timezone: 'Europe/London', utcOffset: 'UTC+0', regionName: 'Europe', localNews: 'Manchester Evening News / Met Office' },
      { name: 'Edinburgh', country: 'United Kingdom (Scotland)', flag: '🇬🇧', lat: 55.9533, lng: -3.1883, timezone: 'Europe/London', utcOffset: 'UTC+0', regionName: 'Europe', localNews: 'Scotsman / Met Office Scotland' },
      { name: 'Paris', country: 'France', flag: '🇫🇷', lat: 48.8566, lng: 2.3522, timezone: 'Europe/Paris', utcOffset: 'UTC+1', regionName: 'Europe', localNews: 'France 24 / Météo-France' },
      { name: 'Marseille', country: 'France', flag: '🇫🇷', lat: 43.2965, lng: 5.3698, timezone: 'Europe/Paris', utcOffset: 'UTC+1', regionName: 'Europe', localNews: 'La Provence / Météo-France Sud-Est' },
      { name: 'Lyon', country: 'France', flag: '🇫🇷', lat: 45.764, lng: 4.8357, timezone: 'Europe/Paris', utcOffset: 'UTC+1', regionName: 'Europe', localNews: 'Le Progrès / Météo-France Centre-Est' },
      { name: 'Berlin', country: 'Germany', flag: '🇩🇪', lat: 52.52, lng: 13.405, timezone: 'Europe/Berlin', utcOffset: 'UTC+1', regionName: 'Europe', localNews: 'Deutsche Welle / Deutscher Wetterdienst (DWD)' },
      { name: 'Munich', country: 'Germany', flag: '🇩🇪', lat: 48.1351, lng: 11.582, timezone: 'Europe/Berlin', utcOffset: 'UTC+1', regionName: 'Europe', localNews: 'Süddeutsche Zeitung / DWD Bayern' },
      { name: 'Frankfurt', country: 'Germany', flag: '🇩🇪', lat: 50.1109, lng: 8.6821, timezone: 'Europe/Berlin', utcOffset: 'UTC+1', regionName: 'Europe', localNews: 'FAZ / DWD Hessen' },
      { name: 'Hamburg', country: 'Germany', flag: '🇩🇪', lat: 53.5511, lng: 9.9937, timezone: 'Europe/Berlin', utcOffset: 'UTC+1', regionName: 'Europe', localNews: 'NDR / DWD Nord' },
      { name: 'Madrid', country: 'Spain', flag: '🇪🇸', lat: 40.4168, lng: -3.7038, timezone: 'Europe/Madrid', utcOffset: 'UTC+1', regionName: 'Europe', localNews: 'AEMET Spain Meteorological Agency' },
      { name: 'Barcelona', country: 'Spain', flag: '🇪🇸', lat: 41.3879, lng: 2.1699, timezone: 'Europe/Madrid', utcOffset: 'UTC+1', regionName: 'Europe', localNews: 'La Vanguardia / Meteocat' },
      { name: 'Valencia', country: 'Spain', flag: '🇪🇸', lat: 39.4699, lng: -0.3763, timezone: 'Europe/Madrid', utcOffset: 'UTC+1', regionName: 'Europe', localNews: 'Levante-EMV / AEMET Comunitat Valenciana' },
      { name: 'Seville', country: 'Spain', flag: '🇪🇸', lat: 37.3891, lng: -5.9845, timezone: 'Europe/Madrid', utcOffset: 'UTC+1', regionName: 'Europe', localNews: 'Diario de Sevilla / AEMET Andalucía' },
      { name: 'Rome', country: 'Italy', flag: '🇮🇹', lat: 41.9028, lng: 12.4964, timezone: 'Europe/Rome', utcOffset: 'UTC+1', regionName: 'Europe', localNews: 'Protezione Civile / INGV Seismic Italy' },
      { name: 'Milan', country: 'Italy', flag: '🇮🇹', lat: 45.4642, lng: 9.19, timezone: 'Europe/Rome', utcOffset: 'UTC+1', regionName: 'Europe', localNews: 'Corriere della Sera / ARPA Lombardia' },
      { name: 'Naples', country: 'Italy', flag: '🇮🇹', lat: 40.8518, lng: 14.2681, timezone: 'Europe/Rome', utcOffset: 'UTC+1', regionName: 'Europe', localNews: 'Il Mattino / INGV Osservatorio Vesuviano' },
      { name: 'Amsterdam', country: 'Netherlands', flag: '🇳🇱', lat: 52.3676, lng: 4.9041, timezone: 'Europe/Amsterdam', utcOffset: 'UTC+1', regionName: 'Europe', localNews: 'KNMI Royal Netherlands Meteorological Institute' },
      { name: 'Brussels', country: 'Belgium', flag: '🇧🇪', lat: 50.8503, lng: 4.3517, timezone: 'Europe/Brussels', utcOffset: 'UTC+1', regionName: 'Europe', localNews: 'KMI / IRM Royal Meteorological Institute' },
      { name: 'Vienna', country: 'Austria', flag: '🇦🇹', lat: 48.2082, lng: 16.3738, timezone: 'Europe/Vienna', utcOffset: 'UTC+1', regionName: 'Europe', localNews: 'GeoSphere Austria / ZAMG' },
      { name: 'Zurich', country: 'Switzerland', flag: '🇨🇭', lat: 47.3769, lng: 8.5417, timezone: 'Europe/Zurich', utcOffset: 'UTC+1', regionName: 'Europe', localNews: 'MeteoSwiss / Swiss Seismological Service' },
      { name: 'Geneva', country: 'Switzerland', flag: '🇨🇭', lat: 46.2044, lng: 6.1432, timezone: 'Europe/Zurich', utcOffset: 'UTC+1', regionName: 'Europe', localNews: 'Tribune de Genève / MeteoSwiss' },
      { name: 'Lisbon', country: 'Portugal', flag: '🇵🇹', lat: 38.7223, lng: -9.1393, timezone: 'Europe/Lisbon', utcOffset: 'UTC+0', regionName: 'Europe', localNews: 'Público / IPMA Portugal' },
      { name: 'Dublin', country: 'Ireland', flag: '🇮🇪', lat: 53.3498, lng: -6.2603, timezone: 'Europe/Dublin', utcOffset: 'UTC+0', regionName: 'Europe', localNews: 'RTÉ / Met Éireann' },
      { name: 'Copenhagen', country: 'Denmark', flag: '🇩🇰', lat: 55.6761, lng: 12.5683, timezone: 'Europe/Copenhagen', utcOffset: 'UTC+1', regionName: 'Europe', localNews: 'DMI Danish Meteorological Institute' },
      { name: 'Stockholm', country: 'Sweden', flag: '🇸🇪', lat: 59.3293, lng: 18.0686, timezone: 'Europe/Stockholm', utcOffset: 'UTC+1', regionName: 'Europe', localNews: 'SMHI Sweden' },
      { name: 'Oslo', country: 'Norway', flag: '🇳🇴', lat: 59.9139, lng: 10.7522, timezone: 'Europe/Oslo', utcOffset: 'UTC+1', regionName: 'Europe', localNews: 'MET Norway / Yr Meteorological Desk' },
      { name: 'Helsinki', country: 'Finland', flag: '🇫🇮', lat: 60.1699, lng: 24.9384, timezone: 'Europe/Helsinki', utcOffset: 'UTC+2', regionName: 'Europe', localNews: 'Finnish Meteorological Institute (FMI)' },
      { name: 'Reykjavík', country: 'Iceland', flag: '🇮🇸', lat: 64.1466, lng: -21.9426, timezone: 'Atlantic/Reykjavik', utcOffset: 'UTC+0', regionName: 'Europe', localNews: 'Icelandic Met Office (Veðurstofa) / Seismic Watch' },
      { name: 'Warsaw', country: 'Poland', flag: '🇵🇱', lat: 52.2297, lng: 21.0122, timezone: 'Europe/Warsaw', utcOffset: 'UTC+1', regionName: 'Europe', localNews: 'TVN24 / IMGW-PIB' },
      { name: 'Prague', country: 'Czech Republic', flag: '🇨🇿', lat: 50.0755, lng: 14.4378, timezone: 'Europe/Prague', utcOffset: 'UTC+1', regionName: 'Europe', localNews: 'ČHMÚ Czech Hydrometeorological Institute' },
      { name: 'Budapest', country: 'Hungary', flag: '🇭🇺', lat: 47.4979, lng: 19.0402, timezone: 'Europe/Budapest', utcOffset: 'UTC+1', regionName: 'Europe', localNews: 'HungaroMet Hungarian Meteorological Service' },
      { name: 'Bucharest', country: 'Romania', flag: '🇷🇴', lat: 44.4268, lng: 26.1025, timezone: 'Europe/Bucharest', utcOffset: 'UTC+2', regionName: 'Europe', localNews: 'ANM Romania National Meteorology' },
      { name: 'Kyiv', country: 'Ukraine', flag: '🇺🇦', lat: 50.4501, lng: 30.5234, timezone: 'Europe/Kyiv', utcOffset: 'UTC+2', regionName: 'Europe', localNews: 'Ukrhydrometcenter National Desk' },
      { name: 'Athens', country: 'Greece', flag: '🇬🇷', lat: 37.9838, lng: 23.7275, timezone: 'Europe/Athens', utcOffset: 'UTC+2', regionName: 'Europe', localNews: 'Hellenic National Meteorological Service (HNMS)' },
      { name: 'Moscow', country: 'Russia', flag: '🇷🇺', lat: 55.7558, lng: 37.6173, timezone: 'Europe/Moscow', utcOffset: 'UTC+3', regionName: 'Europe', localNews: 'Roshydromet / Hydrometeorological Centre Moscow' },
      { name: 'Saint Petersburg', country: 'Russia', flag: '🇷🇺', lat: 59.9343, lng: 30.3351, timezone: 'Europe/Moscow', utcOffset: 'UTC+3', regionName: 'Europe', localNews: 'NW Roshydromet / Baltic Storm Barrier Desk' },
      { name: 'Yekaterinburg', country: 'Russia (Urals)', flag: '🇷🇺', lat: 56.8389, lng: 60.6057, timezone: 'Asia/Yekaterinburg', utcOffset: 'UTC+5', regionName: 'Europe', localNews: 'Ural Hydrometeorological Service' },
      { name: 'Novosibirsk', country: 'Russia (Siberia)', flag: '🇷🇺', lat: 55.0084, lng: 82.9357, timezone: 'Asia/Novosibirsk', utcOffset: 'UTC+7', regionName: 'Europe', localNews: 'West Siberian Hydrometeorological Center' },
      { name: 'Vladivostok', country: 'Russia (Far East)', flag: '🇷🇺', lat: 43.1198, lng: 131.8869, timezone: 'Asia/Vladivostok', utcOffset: 'UTC+10', regionName: 'Europe', localNews: 'Primgidromet / Far East Tsunami Warning Desk' },
    ],
  },
  'Oceania & Pacific': {
    color: '#2dd4bf',
    capitals: [
      { name: 'Canberra', country: 'Australia', flag: '🇦🇺', lat: -35.2809, lng: 149.13, timezone: 'Australia/Sydney', utcOffset: 'UTC+10', regionName: 'Oceania & Pacific', localNews: 'ABC / Bureau of Meteorology (BOM)' },
      { name: 'Sydney', country: 'Australia', flag: '🇦🇺', lat: -33.8688, lng: 151.2093, timezone: 'Australia/Sydney', utcOffset: 'UTC+10', regionName: 'Oceania & Pacific', localNews: 'BOM NSW / RFS Bushfire Watch' },
      { name: 'Melbourne', country: 'Australia', flag: '🇦🇺', lat: -37.8136, lng: 144.9631, timezone: 'Australia/Melbourne', utcOffset: 'UTC+10', regionName: 'Oceania & Pacific', localNews: 'VicEmergency / BOM Victoria' },
      { name: 'Brisbane', country: 'Australia', flag: '🇦🇺', lat: -27.4698, lng: 153.0251, timezone: 'Australia/Brisbane', utcOffset: 'UTC+10', regionName: 'Oceania & Pacific', localNews: 'BOM Queensland / Severe Weather Desk' },
      { name: 'Perth', country: 'Australia', flag: '🇦🇺', lat: -31.9505, lng: 115.8605, timezone: 'Australia/Perth', utcOffset: 'UTC+8', regionName: 'Oceania & Pacific', localNews: 'BOM Western Australia / Coastal Watch' },
      { name: 'Adelaide', country: 'Australia', flag: '🇦🇺', lat: -34.9285, lng: 138.6007, timezone: 'Australia/Adelaide', utcOffset: 'UTC+9:30', regionName: 'Oceania & Pacific', localNews: 'BOM South Australia' },
      { name: 'Gold Coast', country: 'Australia', flag: '🇦🇺', lat: -28.0167, lng: 153.4, timezone: 'Australia/Brisbane', utcOffset: 'UTC+10', regionName: 'Oceania & Pacific', localNews: 'BOM QLD Marine Coastal' },
      { name: 'Hobart', country: 'Australia (Tasmania)', flag: '🇦🇺', lat: -42.8821, lng: 147.3272, timezone: 'Australia/Hobart', utcOffset: 'UTC+10', regionName: 'Oceania & Pacific', localNews: 'BOM Tasmania' },
      { name: 'Darwin', country: 'Australia', flag: '🇦🇺', lat: -12.4634, lng: 130.8456, timezone: 'Australia/Darwin', utcOffset: 'UTC+9:30', regionName: 'Oceania & Pacific', localNews: 'BOM Northern Territory / Tropical Cyclone Desk' },
      { name: 'Wellington', country: 'New Zealand', flag: '🇳🇿', lat: -41.2865, lng: 174.7762, timezone: 'Pacific/Auckland', utcOffset: 'UTC+12', regionName: 'Oceania & Pacific', localNews: 'MetService NZ / GeoNet Seismic' },
      { name: 'Auckland', country: 'New Zealand', flag: '🇳🇿', lat: -36.8485, lng: 174.7633, timezone: 'Pacific/Auckland', utcOffset: 'UTC+12', regionName: 'Oceania & Pacific', localNews: 'Auckland Emergency / MetService NZ' },
      { name: 'Christchurch', country: 'New Zealand', flag: '🇳🇿', lat: -43.5321, lng: 172.6362, timezone: 'Pacific/Auckland', utcOffset: 'UTC+12', regionName: 'Oceania & Pacific', localNews: 'The Press / GeoNet Seismic South Island' },
      { name: 'Suva', country: 'Fiji', flag: '🇫🇯', lat: -18.1416, lng: 178.4419, timezone: 'Pacific/Fiji', utcOffset: 'UTC+12', regionName: 'Oceania & Pacific', localNews: 'Fiji Meteorological Service / South Pacific RSMC Nadi' },
      { name: 'Port Moresby', country: 'Papua New Guinea', flag: '🇵🇬', lat: -9.4438, lng: 147.1803, timezone: 'Pacific/Port_Moresby', utcOffset: 'UTC+10', regionName: 'Oceania & Pacific', localNews: 'PNG National Weather Service' },
    ],
  },
  CEMEA: {
    color: '#fb923c',
    capitals: [
      { name: 'Cairo', country: 'Egypt', flag: '🇪🇬', lat: 30.0444, lng: 31.2357, timezone: 'Africa/Cairo', utcOffset: 'UTC+2', regionName: 'CEMEA', localNews: 'Ahram Online / Egyptian Meteorological Authority' },
      { name: 'Alexandria', country: 'Egypt', flag: '🇪🇬', lat: 31.2001, lng: 29.9187, timezone: 'Africa/Cairo', utcOffset: 'UTC+2', regionName: 'CEMEA', localNews: 'EMA Mediterranean Coastal Desk' },
      { name: 'Istanbul', country: 'Turkey', flag: '🇹🇷', lat: 41.0082, lng: 28.9784, timezone: 'Europe/Istanbul', utcOffset: 'UTC+3', regionName: 'CEMEA', localNews: 'Kandilli Observatory / TSMS Turkey' },
      { name: 'Ankara', country: 'Turkey', flag: '🇹🇷', lat: 39.9334, lng: 32.8597, timezone: 'Europe/Istanbul', utcOffset: 'UTC+3', regionName: 'CEMEA', localNews: 'Turkish State Meteorological Service (TSMS)' },
      { name: 'Riyadh', country: 'Saudi Arabia', flag: '🇸🇦', lat: 24.7136, lng: 46.6753, timezone: 'Asia/Riyadh', utcOffset: 'UTC+3', regionName: 'CEMEA', localNews: 'NCM Saudi National Center for Meteorology' },
      { name: 'Jeddah', country: 'Saudi Arabia', flag: '🇸🇦', lat: 21.5433, lng: 39.1728, timezone: 'Asia/Riyadh', utcOffset: 'UTC+3', regionName: 'CEMEA', localNews: 'NCM Red Sea Coastal Desk' },
      { name: 'Dubai', country: 'United Arab Emirates', flag: '🇦🇪', lat: 25.2048, lng: 55.2708, timezone: 'Asia/Dubai', utcOffset: 'UTC+4', regionName: 'CEMEA', localNews: 'The National / National Centre of Meteorology (NCM)' },
      { name: 'Abu Dhabi', country: 'United Arab Emirates', flag: '🇦🇪', lat: 24.4539, lng: 54.3773, timezone: 'Asia/Dubai', utcOffset: 'UTC+4', regionName: 'CEMEA', localNews: 'NCM UAE National Weather' },
      { name: 'Doha', country: 'Qatar', flag: '🇶🇦', lat: 25.2854, lng: 51.531, timezone: 'Asia/Qatar', utcOffset: 'UTC+3', regionName: 'CEMEA', localNews: 'Qatar Meteorology Department' },
      { name: 'Kuwait City', country: 'Kuwait', flag: '🇰🇼', lat: 29.3759, lng: 47.9774, timezone: 'Asia/Kuwait', utcOffset: 'UTC+3', regionName: 'CEMEA', localNews: 'Kuwait Meteorological Department' },
      { name: 'Tel Aviv', country: 'Israel', flag: '🇮🇱', lat: 32.0853, lng: 34.7818, timezone: 'Asia/Jerusalem', utcOffset: 'UTC+2', regionName: 'CEMEA', localNews: 'Israel Meteorological Service (IMS)' },
      { name: 'Jerusalem', country: 'Israel', flag: '🇮🇱', lat: 31.7683, lng: 35.2137, timezone: 'Asia/Jerusalem', utcOffset: 'UTC+2', regionName: 'CEMEA', localNews: 'IMS Central District' },
      { name: 'Amman', country: 'Jordan', flag: '🇯🇴', lat: 31.9454, lng: 35.9284, timezone: 'Asia/Amman', utcOffset: 'UTC+3', regionName: 'CEMEA', localNews: 'Jordan Meteorological Department' },
      { name: 'Beirut', country: 'Lebanon', flag: '🇱🇧', lat: 33.8938, lng: 35.5018, timezone: 'Asia/Beirut', utcOffset: 'UTC+2', regionName: 'CEMEA', localNews: 'Lebanese Meteorological Service' },
      { name: 'Nairobi', country: 'Kenya', flag: '🇰🇪', lat: -1.2921, lng: 36.8219, timezone: 'Africa/Nairobi', utcOffset: 'UTC+3', regionName: 'CEMEA', localNews: 'Daily Nation / Kenya Meteorological Department' },
      { name: 'Addis Ababa', country: 'Ethiopia', flag: '🇪🇹', lat: 9.032, lng: 38.7469, timezone: 'Africa/Addis_Ababa', utcOffset: 'UTC+3', regionName: 'CEMEA', localNews: 'Ethiopian Meteorology Institute (EMI)' },
      { name: 'Lagos', country: 'Nigeria', flag: '🇳🇬', lat: 6.5244, lng: 3.3792, timezone: 'Africa/Lagos', utcOffset: 'UTC+1', regionName: 'CEMEA', localNews: 'NiMet Nigerian Meteorological Agency' },
      { name: 'Johannesburg', country: 'South Africa', flag: '🇿🇦', lat: -26.2041, lng: 28.0473, timezone: 'Africa/Johannesburg', utcOffset: 'UTC+2', regionName: 'CEMEA', localNews: 'South African Weather Service (SAWS)' },
      { name: 'Cape Town', country: 'South Africa', flag: '🇿🇦', lat: -33.9249, lng: 18.4241, timezone: 'Africa/Johannesburg', utcOffset: 'UTC+2', regionName: 'CEMEA', localNews: 'SAWS Western Cape Marine & Coastal Watch' },
      { name: 'Durban', country: 'South Africa', flag: '🇿🇦', lat: -29.8587, lng: 31.0218, timezone: 'Africa/Johannesburg', utcOffset: 'UTC+2', regionName: 'CEMEA', localNews: 'SAWS KwaZulu-Natal' },
      { name: 'Casablanca', country: 'Morocco', flag: '🇲🇦', lat: 33.5731, lng: -7.5898, timezone: 'Africa/Casablanca', utcOffset: 'UTC+1', regionName: 'CEMEA', localNews: 'Direction Générale de la Météorologie (DGM)' },
      { name: 'Marrakech', country: 'Morocco', flag: '🇲🇦', lat: 31.6295, lng: -7.9811, timezone: 'Africa/Casablanca', utcOffset: 'UTC+1', regionName: 'CEMEA', localNews: 'DGM High Atlas & Marrakech' },
      { name: 'Algiers', country: 'Algeria', flag: '🇩🇿', lat: 36.7538, lng: 3.0588, timezone: 'Africa/Algiers', utcOffset: 'UTC+1', regionName: 'CEMEA', localNews: 'Office National de la Météorologie (ONM)' },
      { name: 'Accra', country: 'Ghana', flag: '🇬🇭', lat: 5.6037, lng: -0.187, timezone: 'Africa/Accra', utcOffset: 'UTC+0', regionName: 'CEMEA', localNews: 'Ghana Meteorological Agency (GMet)' },
    ],
  },
  'North Pole / Arctic': {
    color: '#67e8f9',
    capitals: [
      { name: 'North Pole (Geographic Arctic)', country: 'Arctic Ocean', flag: '🧭', lat: 89.9, lng: 0.0, timezone: 'UTC', utcOffset: 'UTC+0', regionName: 'North Pole / Arctic', localNews: 'NSIDC / Arctic Sea Ice & Polar Vortex Watch' },
      { name: 'Longyearbyen', country: 'Svalbard (Norway)', flag: '🇸🇯', lat: 78.2232, lng: 15.6267, timezone: 'Arctic/Longyearbyen', utcOffset: 'UTC+1', regionName: 'North Pole / Arctic', localNews: 'Svalbardposten / Norwegian Meteorological Institute' },
      { name: 'Nuuk', country: 'Greenland', flag: '🇬🇱', lat: 64.1814, lng: -51.6941, timezone: 'America/Nuuk', utcOffset: 'UTC-2', regionName: 'North Pole / Arctic', localNews: 'Sermitsiaq / DMI Greenland' },
      { name: 'Ilulissat', country: 'Greenland', flag: '🇬🇱', lat: 69.2198, lng: -51.0986, timezone: 'America/Nuuk', utcOffset: 'UTC-2', regionName: 'North Pole / Arctic', localNews: 'Disko Bay Icefjord Monitoring / DMI Greenland' },
      { name: 'Pituffik (Thule)', country: 'Greenland', flag: '🇬🇱', lat: 76.5312, lng: -68.7032, timezone: 'America/Thule', utcOffset: 'UTC-4', regionName: 'North Pole / Arctic', localNews: 'High Arctic Polar Station / DMI' },
      { name: 'Utqiaġvik (Barrow)', country: 'United States (Arctic Alaska)', flag: '🇺🇸', lat: 71.2906, lng: -156.7886, timezone: 'America/Anchorage', utcOffset: 'UTC-9', regionName: 'North Pole / Arctic', localNews: 'NOAA Arctic Baseline Observatory' },
      { name: 'Murmansk', country: 'Russia (Arctic)', flag: '🇷🇺', lat: 68.9792, lng: 33.0925, timezone: 'Europe/Moscow', utcOffset: 'UTC+3', regionName: 'North Pole / Arctic', localNews: 'Murmansk UGMS / Barents Marine Watch' },
      { name: 'Norilsk', country: 'Russia (Siberian Arctic)', flag: '🇷🇺', lat: 69.3558, lng: 88.1893, timezone: 'Asia/Krasnoyarsk', utcOffset: 'UTC+7', regionName: 'North Pole / Arctic', localNews: 'Taymyr Polar Hydrometeorological Desk' },
      { name: 'Tiksi', country: 'Russia (Yakutia Arctic)', flag: '🇷🇺', lat: 71.6366, lng: 128.8694, timezone: 'Asia/Yakutsk', utcOffset: 'UTC+9', regionName: 'North Pole / Arctic', localNews: 'Laptev Sea Polar Observatory / Roshydromet' },
      { name: 'Iqaluit', country: 'Canada (Nunavut Arctic)', flag: '🇨🇦', lat: 63.7467, lng: -68.517, timezone: 'America/Iqaluit', utcOffset: 'UTC-5', regionName: 'North Pole / Arctic', localNews: 'ECCC Arctic Weather Desk' },
      { name: 'Tromsø', country: 'Norway (Arctic Circle)', flag: '🇳🇴', lat: 69.6492, lng: 18.9553, timezone: 'Europe/Oslo', utcOffset: 'UTC+1', regionName: 'North Pole / Arctic', localNews: 'MET Norway Northern Arctic Forecasting' },
    ],
  },
  'South Pole / Antarctica': {
    color: '#a5b4fc',
    capitals: [
      { name: 'Amundsen-Scott Station', country: 'South Pole Station', flag: '🇦🇶', lat: -90.0, lng: 0.0, timezone: 'Antarctica/South_Pole', utcOffset: 'UTC+12', regionName: 'South Pole / Antarctica', localNews: 'USAP Polar Portal / Antarctic Meteorological Research' },
      { name: 'McMurdo Station', country: 'Ross Island (Antarctica)', flag: '🇦🇶', lat: -77.8419, lng: 166.6863, timezone: 'Antarctica/McMurdo', utcOffset: 'UTC+12', regionName: 'South Pole / Antarctica', localNews: 'Antarctica New Zealand / USAP Science Desk' },
      { name: 'Vostok Station', country: 'East Antarctica Plateau', flag: '🇦🇶', lat: -78.4645, lng: 106.8373, timezone: 'Antarctica/Vostok', utcOffset: 'UTC+6', regionName: 'South Pole / Antarctica', localNews: 'AARI Russian Antarctic Expedition Weather Desk' },
      { name: 'Rothera Research Station', country: 'Antarctic Peninsula', flag: '🇦🇶', lat: -67.5681, lng: -68.125, timezone: 'Antarctica/Rothera', utcOffset: 'UTC-3', regionName: 'South Pole / Antarctica', localNews: 'British Antarctic Survey (BAS) Meteorology' },
      { name: 'Palmer Station', country: 'Anvers Island (Antarctica)', flag: '🇦🇶', lat: -64.7742, lng: -64.0531, timezone: 'Antarctica/Palmer', utcOffset: 'UTC-3', regionName: 'South Pole / Antarctica', localNews: 'USAP Antarctic Peninsula Telemetry' },
      { name: 'Casey Station', country: 'Windmill Islands (Antarctica)', flag: '🇦🇶', lat: -66.2823, lng: 110.528, timezone: 'Antarctica/Casey', utcOffset: 'UTC+8', regionName: 'South Pole / Antarctica', localNews: 'Australian Antarctic Division / BOM' },
      { name: 'Showa Station', country: 'East Ongul Island (Antarctica)', flag: '🇦🇶', lat: -69.0042, lng: 39.5819, timezone: 'Antarctica/Syowa', utcOffset: 'UTC+3', regionName: 'South Pole / Antarctica', localNews: 'NIPR / JMA Antarctic Observation Desk' },
    ],
  },
};

export const ALL_CITIES: CityHub[] = Object.values(REGIONS_DATA).flatMap((r) => r.capitals);

export const COUNTRY_CAPITAL_NAMES = new Set<string>([
  'Washington D.C.',
  'Ottawa',
  'Mexico City',
  'Brasília',
  'Buenos Aires',
  'Bogotá',
  'Santiago',
  'Lima',
  'Quito',
  'Caracas',
  'Montevideo',
  'Asunción',
  'La Paz',
  'Tokyo',
  'Seoul',
  'Beijing',
  'Hong Kong',
  'Taipei',
  'Singapore',
  'Kuala Lumpur',
  'Bangkok',
  'Manila',
  'Hanoi',
  'Jakarta',
  'New Delhi',
  'Dhaka',
  'Islamabad',
  'Ulaanbaatar',
  'Astana',
  'Pyongyang',
  'London',
  'Paris',
  'Berlin',
  'Madrid',
  'Rome',
  'Amsterdam',
  'Brussels',
  'Vienna',
  'Zurich',
  'Lisbon',
  'Dublin',
  'Copenhagen',
  'Stockholm',
  'Oslo',
  'Helsinki',
  'Reykjavík',
  'Warsaw',
  'Prague',
  'Budapest',
  'Bucharest',
  'Kyiv',
  'Athens',
  'Moscow',
  'Canberra',
  'Wellington',
  'Suva',
  'Port Moresby',
  'Cairo',
  'Ankara',
  'Riyadh',
  'Abu Dhabi',
  'Doha',
  'Kuwait City',
  'Jerusalem',
  'Amman',
  'Beirut',
  'Nairobi',
  'Addis Ababa',
  'Lagos',
  'Johannesburg',
  'Casablanca',
  'Algiers',
  'Accra',
  'Nuuk',
]);

export function sortCitiesCapitalsFirst(cities: CityHub[]): CityHub[] {
  const capitals: CityHub[] = [];
  const others: CityHub[] = [];
  for (const city of cities) {
    if (COUNTRY_CAPITAL_NAMES.has(city.name)) {
      capitals.push(city);
    } else {
      others.push(city);
    }
  }
  return [...capitals, ...others];
}

export const DEFAULT_CITY: CityHub = REGIONS_DATA.Asia.capitals[0]; // Tokyo

export const MERCATOR_LAT_LIMIT = 84.5;

export function clampMercatorLat(lat: number): { lat: number; clamped: boolean } {
  if (lat > MERCATOR_LAT_LIMIT) return { lat: MERCATOR_LAT_LIMIT, clamped: true };
  if (lat < -MERCATOR_LAT_LIMIT) return { lat: -MERCATOR_LAT_LIMIT, clamped: true };
  return { lat, clamped: false };
}

export function getCityLocalTime(
  city: CityHub,
  calibratedTimeOffsetMs: number
): {
  shortDate: string;
  shortTime: string;
  fullString: string;
  isDay: boolean;
} {
  try {
    const calDate = new Date(Date.now() + calibratedTimeOffsetMs);
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: city.timezone,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    const parts = formatter.formatToParts(calDate);
    const mapParts: Record<string, string> = {};
    parts.forEach((p) => {
      mapParts[p.type] = p.value;
    });

    const hour24 = Number(
      new Intl.DateTimeFormat('en-US', {
        timeZone: city.timezone,
        hour: 'numeric',
        hour12: false,
      }).format(calDate)
    );
    const isDay = hour24 >= 6 && hour24 < 18;
    const icon = isDay ? '☀️' : '🌙';

    const shortDate = `${mapParts.weekday}, ${mapParts.month} ${mapParts.day}`;
    const shortTime = `${mapParts.hour}:${mapParts.minute} ${mapParts.dayPeriod}`;

    return {
      shortDate,
      shortTime,
      fullString: `${shortDate} · ${shortTime} (${city.utcOffset}) ${icon}`,
      isDay,
    };
  } catch {
    return {
      shortDate: 'UTC',
      shortTime: '12:00 PM',
      fullString: `UTC · 12:00 PM (${city.utcOffset})`,
      isDay: true,
    };
  }
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function findHazardsNear(
  lat: number,
  lng: number,
  hazards: HazardEvent[],
  maxKm = 250
): Array<HazardEvent & { distanceKm: number }> {
  return hazards
    .map((h) => ({ ...h, distanceKm: haversineKm(lat, lng, h.lat, h.lng) }))
    .filter((h) => h.distanceKm <= maxKm)
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

export function createGeodesicCircleRing(
  centerLat: number,
  centerLng: number,
  radiusMeters: number,
  steps = 64
): Array<[number, number]> {
  const safeLat = Math.max(-89.8, Math.min(89.8, centerLat));
  const earthRadius = 6371008.8;
  const angularDist = radiusMeters / earthRadius;
  const lat1 = (safeLat * Math.PI) / 180;
  const lng1 = (centerLng * Math.PI) / 180;

  const coords: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i++) {
    const bearing = (i * 2 * Math.PI) / steps;
    const lat2 = Math.asin(
      Math.sin(lat1) * Math.cos(angularDist) +
        Math.cos(lat1) * Math.sin(angularDist) * Math.cos(bearing)
    );
    const lng2 =
      lng1 +
      Math.atan2(
        Math.sin(bearing) * Math.sin(angularDist) * Math.cos(lat1),
        Math.cos(angularDist) - Math.sin(lat1) * Math.sin(lat2)
      );
    coords.push([
      ((((lng2 * 180) / Math.PI) + 540) % 360) - 180,
      (lat2 * 180) / Math.PI,
    ]);
  }
  return coords;
}

export function computeBearingDeg(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const dLambda = toRad(lng2 - lng1);
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function formatCardinal(deg: number): string {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const idx = Math.round((((deg % 360) + 360) % 360) / 22.5) % 16;
  return dirs[idx] ?? 'N';
}

export function createGeodesicLineSegments(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
  steps = 64
): Array<Array<[number, number]>> {
  const toVec = (lat: number, lng: number): [number, number, number] => {
    const p = (lat * Math.PI) / 180;
    const l = (lng * Math.PI) / 180;
    return [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)];
  };

  const a = toVec(lat1, lng1);
  const b = toVec(lat2, lng2);
  const dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const omega = Math.acos(dot);

  const rawPoints: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    let x: number;
    let y: number;
    let z: number;
    if (omega < 1e-5) {
      x = a[0] + (b[0] - a[0]) * t;
      y = a[1] + (b[1] - a[1]) * t;
      z = a[2] + (b[2] - a[2]) * t;
    } else {
      const sinO = Math.sin(omega);
      const s0 = Math.sin((1 - t) * omega) / sinO;
      const s1 = Math.sin(t * omega) / sinO;
      x = a[0] * s0 + b[0] * s1;
      y = a[1] * s0 + b[1] * s1;
      z = a[2] * s0 + b[2] * s1;
    }
    const hyp = Math.hypot(x, y);
    const lat = (Math.atan2(z, hyp) * 180) / Math.PI;
    const lng = (Math.atan2(y, x) * 180) / Math.PI;
    rawPoints.push([lng, lat]);
  }

  const segments: Array<Array<[number, number]>> = [[]];
  for (let i = 0; i < rawPoints.length; i++) {
    const pt = rawPoints[i];
    const currentSeg = segments[segments.length - 1];
    if (currentSeg.length > 0) {
      const prev = currentSeg[currentSeg.length - 1];
      if (Math.abs(pt[0] - prev[0]) > 180) {
        segments.push([pt]);
        continue;
      }
    }
    currentSeg.push(pt);
  }
  return segments.filter((seg) => seg.length >= 2);
}
