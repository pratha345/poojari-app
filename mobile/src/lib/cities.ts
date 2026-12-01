// Cities offered in the panchang screen (sunrise and timings depend on the place).
export type City = { name: string; lat: number; lon: number };

export const CITIES: City[] = [
  { name: 'पुणे', lat: 18.5204, lon: 73.8567 },
  { name: 'मुंबई', lat: 19.076, lon: 72.8777 },
  { name: 'नाशिक', lat: 19.9975, lon: 73.7898 },
  { name: 'नागपूर', lat: 21.1458, lon: 79.0882 },
  { name: 'अमरावती', lat: 20.9333, lon: 77.75 },
  { name: 'औरंगाबाद', lat: 19.8762, lon: 75.3433 },
  { name: 'कोल्हापूर', lat: 16.705, lon: 74.2433 },
  { name: 'सोलापूर', lat: 17.6599, lon: 75.9064 },
];

export const DEFAULT_CITY = CITIES[0];
