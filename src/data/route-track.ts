import { RouteTrackPoint, OceanCurrentRibbon, StormZoneDefinition } from '@/types/voyage';

export const ROUTE_TRACK: RouteTrackPoint[] = [
  { portIdx: 0, lon: -119.69, lat: 34.40, name: 'Santa Barbara, CA' },
  { lon: -118.2, lat: 30.8, name: 'Off San Diego' },
  { lon: -115.6, lat: 26.8, name: 'Bahía Tortugas / Turtle Bay' },
  { portIdx: 1, lon: -109.91, lat: 22.88, name: 'Cabo San Lucas' },
  { lon: -106.5, lat: 20.1, name: 'Cabo Corrientes' },
  { portIdx: 2, lon: -101.55, lat: 17.64, name: 'Zihuatanejo' },
  { lon: -96.5, lat: 14.8, name: 'Gulf of Tehuantepec Shelf' },
  { lon: -90.5, lat: 12.0, name: 'Off Guatemala' },
  { portIdx: 3, lon: -83.67, lat: 8.69, name: 'Bahía Drake & Golfo Dulce' },
  { lon: -80.9, lat: 6.9, name: 'Punta Mala' },
  { lon: -79.55, lat: 8.95, name: 'Panama Pacific Approach' },
  { portIdx: 4, lon: -78.82, lat: 9.55, name: 'Panama Canal & San Blas' },
  { lon: -80.4, lat: 14.2, name: 'Providencia Passage' },
  { portIdx: 5, lon: -81.38, lat: 19.30, name: 'George Town, Grand Cayman' },
  { lon: -84.6, lat: 21.3, name: 'Yucatan Channel' },
  { lon: -84.2, lat: 23.6, name: 'Straits of Florida Entry' },
  { lon: -80.2, lat: 24.8, name: 'Florida Keys / Bimini' },
  { portIdx: 6, lon: -76.47, lat: 24.18, name: 'Exuma Cays, Bahamas' },
  { lon: -72.0, lat: 28.2, name: 'Atlantic Northward Leap' },
  { portIdx: 7, lon: -64.68, lat: 32.38, name: 'St. George’s, Bermuda' },
  { lon: -55.0, lat: 35.8, name: 'Azores High Ridge West' },
  { lon: -45.0, lat: 38.2, name: 'North Atlantic Mid-Point' },
  { lon: -36.0, lat: 39.0, name: 'Flores Island Approach' },
  { portIdx: 8, lon: -28.62, lat: 38.53, name: 'Horta, Faial, Azores' },
  { lon: -19.0, lat: 38.0, name: 'Azores to Iberia Sleigh Ride' },
  { lon: -10.2, lat: 36.7, name: 'Cape St. Vincent / Sagres' },
  { portIdx: 9, lon: -5.35, lat: 36.14, name: 'Gibraltar & The Strait' },
  { lon: -1.5, lat: 37.3, name: 'Cabo de Gata' },
  { portIdx: 10, lon: 2.65, lat: 39.57, name: 'Mallorca & Menorca' },
  { lon: 8.6, lat: 41.3, name: 'Strait of Bonifacio / Sardinia' },
  { lon: 11.8, lat: 40.9, name: 'Pontine Islands / Ponza' },
  { portIdx: 11, lon: 14.60, lat: 40.63, name: 'Capri & Amalfi Coast, Italy' },
];

export const PORT_TRACK_INDICES: number[] = (() => {
  const indices: number[] = [];
  ROUTE_TRACK.forEach((pt, idx) => {
    if (pt.portIdx !== undefined) {
      indices[pt.portIdx] = idx;
    }
  });
  return indices;
})();

export const OCEAN_CURRENTS: OceanCurrentRibbon[] = [
  {
    name: 'Gulf Stream Elevator',
    speedKts: 2.5,
    points: [
      [-84.5, 22.8],
      [-80.1, 25.0],
      [-79.2, 28.5],
      [-74.0, 35.5],
      [-60.0, 39.5],
      [-42.0, 41.5],
    ],
  },
  {
    name: 'California Current',
    speedKts: 1.0,
    points: [
      [-123.0, 38.0],
      [-120.5, 32.0],
      [-115.5, 25.0],
    ],
  },
  {
    name: 'Gibraltar Inflow Current',
    speedKts: 2.5,
    points: [
      [-8.0, 36.3],
      [-6.5, 36.1],
      [-5.3, 36.1],
      [-3.0, 36.3],
    ],
  },
  {
    name: 'North Atlantic Drift',
    speedKts: 0.8,
    points: [
      [-38.0, 39.5],
      [-28.0, 39.0],
      [-15.0, 38.2],
      [-9.0, 37.5],
    ],
  },
];

export const STORM_ZONES: StormZoneDefinition[] = [
  {
    name: 'Eastern Pacific Hurricane Belt',
    lon: -108,
    lat: 16.5,
    radiusLon: 11,
    label: '🌀 E. Pac Hurricane Belt',
    basin: 'east_pacific',
  },
  {
    name: 'Atlantic Hurricane Belt',
    lon: -62,
    lat: 20.5,
    radiusLon: 16,
    label: '🌀 Atlantic Hurricane Belt',
    basin: 'atlantic',
  },
];

export const LAND_POLYGONS: [number, number][][] = [
  // North & Central America
  [
    [-126, 47.5], [-124.4, 43.0], [-124.2, 40.4], [-122.5, 37.8], [-121.9, 36.6],
    [-120.6, 34.5], [-119.7, 34.4], [-118.4, 33.9], [-117.2, 32.7], [-116.6, 31.8],
    [-115.6, 29.6], [-114.2, 27.8], [-112.1, 24.8], [-109.9, 22.9], [-109.5, 23.4],
    [-110.4, 24.3], [-111.5, 26.2], [-113.0, 28.9], [-114.8, 31.6], [-113.5, 31.2],
    [-111.2, 27.9], [-109.3, 25.5], [-106.4, 23.2], [-105.4, 20.6], [-104.3, 19.1],
    [-101.6, 17.6], [-99.9, 16.8], [-96.5, 15.7], [-95.0, 16.2], [-92.2, 14.5],
    [-89.0, 13.5], [-87.5, 13.0], [-85.7, 11.0], [-85.2, 9.6], [-83.6, 8.6],
    [-82.8, 8.1], [-80.5, 7.3], [-79.5, 8.9], [-78.2, 8.3], [-77.3, 8.7],
    [-78.0, 9.2], [-79.9, 9.4], [-82.5, 9.4], [-83.7, 11.0], [-83.2, 15.0],
    [-86.0, 15.9], [-88.2, 15.9], [-88.2, 18.5], [-87.0, 21.4], [-90.4, 21.1],
    [-90.6, 19.8], [-92.5, 18.6], [-95.2, 18.8], [-97.8, 22.2], [-97.2, 26.0],
    [-95.0, 29.3], [-90.0, 29.1], [-88.5, 30.2], [-84.5, 29.8], [-82.6, 28.0],
    [-81.1, 25.2], [-80.1, 25.8], [-80.5, 28.5], [-81.4, 30.8], [-79.2, 33.4],
    [-75.5, 35.2], [-75.8, 37.5], [-74.0, 40.6], [-70.0, 41.8], [-67.0, 44.8],
    [-63.5, 44.6], [-60.0, 46.5], [-64.0, 47.5], [-126, 47.5],
  ],
  // South America (North Coast)
  [
    [-77.3, 8.7], [-75.5, 10.4], [-73.5, 11.3], [-71.5, 12.2], [-69.8, 11.5],
    [-67.0, 10.6], [-62.0, 10.6], [-58.5, 7.0], [-52.0, 4.0], [-78.5, 4.0], [-77.3, 8.7],
  ],
  // Cuba
  [
    [-84.9, 21.9], [-82.4, 23.1], [-79.5, 22.8], [-76.0, 21.2], [-74.2, 20.2],
    [-75.8, 19.9], [-77.8, 20.5], [-80.4, 21.8], [-83.0, 22.4], [-84.9, 21.9],
  ],
  // Hispaniola
  [
    [-74.4, 18.4], [-72.8, 19.9], [-69.4, 19.3], [-68.4, 18.4], [-71.4, 17.6],
    [-72.8, 18.2], [-74.4, 18.4],
  ],
  // Jamaica
  [[-78.3, 18.3], [-76.3, 18.1], [-76.2, 17.9], [-77.5, 17.8], [-78.3, 18.3]],
  // Puerto Rico
  [[-67.2, 18.4], [-65.6, 18.4], [-65.7, 18.0], [-67.1, 18.0]],
  // Europe (Iberia, France, Italy, Balkans)
  [
    [-9.2, 43.0], [-8.9, 41.2], [-9.4, 38.7], [-8.9, 37.0], [-7.4, 37.2],
    [-5.6, 36.0], [-4.4, 36.7], [-2.1, 36.8], [-0.4, 38.3], [0.2, 38.8],
    [1.2, 41.1], [3.2, 42.3], [3.8, 43.4], [5.4, 43.3], [7.5, 43.8],
    [8.9, 44.4], [10.3, 43.5], [11.2, 42.4], [12.3, 41.8], [14.2, 40.8],
    [14.7, 40.6], [15.8, 39.2], [15.7, 38.0], [16.5, 38.8], [17.1, 40.4],
    [18.5, 40.1], [17.2, 41.1], [16.0, 41.9], [14.1, 42.8], [13.5, 43.6],
    [12.3, 45.4], [13.8, 45.6], [14.4, 44.9], [16.4, 43.5], [19.4, 41.2],
    [20.5, 39.6], [20.5, 47.5], [-4.5, 47.5], [-1.7, 43.4], [-6.5, 43.6], [-9.2, 43.0],
  ],
  // Sicily
  [[12.4, 37.9], [15.6, 38.2], [15.1, 36.7], [13.4, 37.3], [12.4, 37.9]],
  // Sardinia
  [[8.2, 41.2], [9.8, 41.1], [9.6, 39.1], [8.4, 39.0], [8.2, 41.2]],
  // Corsica
  [[8.6, 42.5], [9.5, 42.9], [9.4, 41.4], [8.7, 41.6], [8.6, 42.5]],
  // Mallorca
  [[2.35, 39.6], [3.35, 39.9], [3.2, 39.3], [2.5, 39.45], [2.35, 39.6]],
  // Menorca
  [[3.8, 40.0], [4.3, 39.95], [4.15, 39.8], [3.85, 39.88]],
  // North & West Africa
  [
    [-17.5, 14.7], [-16.6, 19.5], [-16.2, 23.0], [-13.2, 27.8], [-9.6, 30.4],
    [-7.6, 33.6], [-5.8, 35.8], [-3.0, 35.2], [0.5, 36.2], [3.1, 36.8],
    [7.8, 36.9], [10.8, 37.2], [10.6, 35.0], [11.5, 33.2], [15.2, 32.3],
    [20.5, 32.5], [20.5, 4.0], [-17.5, 4.0], [-17.5, 14.7],
  ],
];

export const SMALL_ISLANDS: [number, number, number][] = [
  [-78.5, 26.6, 3.2], [-77.3, 25.0, 3.0], [-76.5, 24.2, 2.8], [-75.5, 23.4, 2.5], [-74.8, 22.4, 2.2],
  [-64.5, 18.4, 1.8], [-63.1, 18.1, 1.8], [-61.8, 17.1, 2.0], [-61.5, 16.2, 2.2],
  [-61.0, 14.6, 2.0], [-61.0, 13.9, 1.8], [-61.6, 12.1, 1.8], [-61.2, 10.6, 2.5],
  [-64.7, 32.35, 2.6], // Bermuda
  [-28.6, 38.53, 2.4], [-28.2, 38.45, 2.2], [-27.2, 38.7, 2.0], [-25.6, 37.75, 2.5], // Azores
  [-16.9, 32.7, 2.2], [-16.5, 28.2, 2.5], [-15.5, 28.0, 2.2], // Madeira & Canaries
  [-81.35, 19.3, 2.0], // Grand Cayman
];
