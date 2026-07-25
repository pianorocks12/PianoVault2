/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

interface GeoBoundary {
  name: string;
  code: string;
  bounds: [number, number, number, number]; // [minLat, minLng, maxLat, maxLng]
  polygon: [number, number][]; // Array of [lat, lng] vertices
}

// Highly optimized point-in-polygon algorithm (Ray-Casting)
export function isPointInPolygon(lat: number, lng: number, polygon: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][1], yi = polygon[i][0];
    const xj = polygon[j][1], yj = polygon[j][0];
    const intersect = ((yi > lat) !== (yj > lat))
        && (lng < (xj - xi) * (lat - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

// Bounding Box fast prune check
function inBounds(lat: number, lng: number, bounds: [number, number, number, number]): boolean {
  return lat >= bounds[0] && lat <= bounds[2] && lng >= bounds[1] && lng <= bounds[3];
}

// Comprehensive database of US States with tight bounding boxes and simplified polygons
export const US_STATES_GEO: GeoBoundary[] = [
  {
    name: "Alabama",
    code: "AL",
    bounds: [30.1, -88.5, 35.0, -84.8],
    polygon: [[35.0, -88.2], [35.0, -84.8], [32.3, -84.8], [32.3, -85.0], [30.2, -85.1], [30.2, -87.5], [31.0, -87.5], [31.0, -88.5]]
  },
  {
    name: "Alaska",
    code: "AK",
    bounds: [51.2, -180.0, 71.4, -129.9],
    polygon: [[71.3, -156.5], [71.3, -141.0], [60.3, -141.0], [59.6, -135.0], [54.8, -130.0], [54.0, -133.0], [56.0, -136.0], [59.0, -141.0], [59.0, -146.0], [60.5, -146.0], [59.5, -151.0], [58.0, -154.0], [55.0, -163.0], [52.0, -174.0], [54.0, -166.0], [58.0, -159.0], [60.0, -163.0], [64.0, -166.0], [66.0, -168.0], [70.0, -161.0]]
  },
  {
    name: "Arizona",
    code: "AZ",
    bounds: [31.3, -114.9, 37.0, -109.0],
    polygon: [[37.0, -114.0], [37.0, -109.0], [31.3, -109.0], [31.3, -111.0], [32.5, -114.8], [34.3, -114.1], [36.0, -114.7]]
  },
  {
    name: "Arkansas",
    code: "AR",
    bounds: [33.0, -94.6, 36.5, -89.6],
    polygon: [[36.5, -94.6], [36.5, -89.6], [36.0, -89.6], [36.0, -89.7], [35.0, -90.1], [34.5, -90.6], [33.0, -91.1], [33.0, -94.6]]
  },
  {
    name: "California",
    code: "CA",
    bounds: [32.5, -124.5, 42.0, -114.1],
    polygon: [[42.0, -124.4], [42.0, -120.0], [39.0, -120.0], [35.0, -114.6], [32.5, -114.6], [32.5, -117.1], [34.0, -120.5], [38.0, -123.0], [40.0, -124.4]]
  },
  {
    name: "Colorado",
    code: "CO",
    bounds: [37.0, -109.1, 41.0, -102.0],
    polygon: [[41.0, -109.05], [41.0, -102.05], [37.0, -102.05], [37.0, -109.05]]
  },
  {
    name: "Connecticut",
    code: "CT",
    bounds: [40.9, -73.8, 42.1, -71.7],
    polygon: [[42.0, -73.5], [42.0, -71.8], [41.3, -71.8], [41.2, -72.0], [41.0, -73.6], [41.2, -73.7], [41.5, -73.5]]
  },
  {
    name: "Delaware",
    code: "DE",
    bounds: [38.4, -75.8, 39.9, -75.0],
    polygon: [[39.8, -75.7], [39.8, -75.2], [39.3, -75.5], [38.9, -75.0], [38.4, -75.0], [38.4, -75.7], [39.0, -75.7]]
  },
  {
    name: "District of Columbia",
    code: "DC",
    bounds: [38.7, -77.2, 39.0, -76.9],
    polygon: [[38.99, -77.04], [38.93, -76.91], [38.79, -77.04], [38.89, -77.12]]
  },
  {
    name: "Florida",
    code: "FL",
    bounds: [24.3, -87.7, 31.0, -79.9],
    polygon: [[31.0, -85.0], [31.0, -81.4], [30.0, -81.4], [25.0, -80.0], [24.3, -81.8], [26.5, -82.2], [29.7, -85.0], [30.3, -87.6], [30.3, -85.0]]
  },
  {
    name: "Georgia",
    code: "GA",
    bounds: [30.3, -85.7, 35.0, -80.7],
    polygon: [[35.0, -85.6], [35.0, -80.8], [32.0, -81.0], [30.7, -81.4], [30.3, -82.0], [30.7, -84.9], [32.2, -84.9]]
  },
  {
    name: "Hawaii",
    code: "HI",
    bounds: [18.9, -160.3, 22.3, -154.7],
    polygon: [[22.3, -159.8], [22.0, -159.3], [21.7, -158.0], [21.2, -157.0], [20.9, -156.5], [20.2, -155.8], [18.9, -155.6], [19.5, -154.8], [20.3, -155.1], [21.0, -156.0], [21.3, -157.5], [21.8, -158.3], [22.2, -159.5]]
  },
  {
    name: "Idaho",
    code: "ID",
    bounds: [41.9, -117.3, 49.0, -111.0],
    polygon: [[49.0, -117.0], [49.0, -116.0], [44.5, -111.0], [44.5, -111.1], [42.0, -111.1], [42.0, -117.0], [44.0, -117.0]]
  },
  {
    name: "Illinois",
    code: "IL",
    bounds: [36.9, -91.6, 42.6, -87.5],
    polygon: [[42.5, -90.6], [42.5, -87.8], [38.0, -87.5], [37.0, -89.2], [37.5, -91.5], [40.4, -91.5]]
  },
  {
    name: "Indiana",
    code: "IN",
    bounds: [37.7, -88.1, 41.8, -84.7],
    polygon: [[41.76, -88.0], [41.76, -84.8], [39.0, -84.8], [38.0, -85.0], [37.8, -88.0], [40.0, -87.5]]
  },
  {
    name: "Iowa",
    code: "IA",
    bounds: [40.3, -96.7, 43.6, -90.1],
    polygon: [[43.5, -96.6], [43.5, -91.2], [41.0, -90.4], [40.4, -91.4], [40.6, -95.8], [42.5, -96.4]]
  },
  {
    name: "Kansas",
    code: "KS",
    bounds: [36.9, -102.1, 40.1, -94.5],
    polygon: [[40.0, -102.05], [40.0, -95.3], [39.0, -94.6], [37.0, -94.6], [37.0, -102.05]]
  },
  {
    name: "Kentucky",
    code: "KY",
    bounds: [36.4, -89.6, 39.2, -81.9],
    polygon: [[39.1, -84.8], [38.5, -82.5], [37.5, -82.0], [36.5, -83.6], [36.5, -88.0], [36.5, -89.3], [37.0, -89.1], [38.0, -86.0], [39.0, -85.3]]
  },
  {
    name: "Louisiana",
    code: "LA",
    bounds: [28.8, -94.1, 33.1, -88.7],
    polygon: [[33.0, -94.0], [33.0, -91.1], [31.0, -91.1], [31.0, -89.7], [30.2, -89.6], [29.5, -89.0], [29.0, -90.0], [29.5, -92.0], [29.7, -93.8], [30.0, -94.0]]
  },
  {
    name: "Maine",
    code: "ME",
    bounds: [42.9, -71.1, 47.5, -66.8],
    polygon: [[47.4, -69.2], [47.0, -67.8], [46.0, -67.8], [44.8, -67.0], [43.8, -69.8], [43.1, -70.6], [44.0, -71.0], [45.3, -71.1], [46.0, -70.3]]
  },
  {
    name: "Maryland",
    code: "MD",
    bounds: [37.8, -79.5, 39.8, -75.0],
    polygon: [[39.7, -79.5], [39.7, -75.0], [38.0, -75.1], [38.0, -76.0], [38.3, -76.5], [38.8, -77.1], [39.3, -77.8], [39.6, -78.5]]
  },
  {
    name: "Massachusetts",
    code: "MA",
    bounds: [41.2, -73.5, 42.9, -69.8],
    polygon: [[42.8, -73.3], [42.8, -70.8], [42.0, -70.0], [41.3, -70.8], [41.5, -71.1], [42.0, -71.5], [42.0, -73.5]]
  },
  {
    name: "Michigan",
    code: "MI",
    bounds: [41.6, -90.5, 48.3, -82.1],
    polygon: [[48.2, -88.4], [47.3, -84.4], [46.0, -84.0], [45.6, -83.5], [43.6, -82.4], [42.6, -82.5], [41.8, -83.5], [41.8, -84.8], [41.7, -86.8], [45.0, -86.2], [46.0, -85.0], [46.8, -90.0]]
  },
  {
    name: "Minnesota",
    code: "MN",
    bounds: [43.4, -97.3, 49.4, -89.4],
    polygon: [[49.3, -97.2], [49.3, -95.2], [48.3, -89.6], [47.2, -90.5], [45.0, -92.8], [43.5, -91.2], [43.5, -96.5], [46.0, -96.6]]
  },
  {
    name: "Mississippi",
    code: "MS",
    bounds: [30.1, -91.7, 35.0, -88.0],
    polygon: [[35.0, -90.3], [35.0, -88.1], [31.0, -88.5], [30.2, -88.5], [30.2, -89.5], [31.0, -91.6], [33.0, -91.1]]
  },
  {
    name: "Missouri",
    code: "MO",
    bounds: [35.9, -95.8, 40.7, -89.0],
    polygon: [[40.6, -95.8], [40.6, -91.7], [38.5, -89.9], [36.0, -89.5], [36.0, -94.6], [36.5, -94.6], [39.0, -94.6], [40.2, KeepTrailingDecimal(95.3)]]
  },
  {
    name: "Montana",
    code: "MT",
    bounds: [44.3, -116.1, 49.1, -104.0],
    polygon: [[49.0, -116.0], [49.0, -104.05], [45.0, -104.05], [45.0, -111.05], [44.5, -111.05], [45.6, -114.5], [48.0, -116.0]]
  },
  {
    name: "Nebraska",
    code: "NE",
    bounds: [39.9, -104.1, 43.1, -95.3],
    polygon: [[43.0, -104.05], [43.0, -98.2], [42.5, -96.5], [40.0, -95.3], [40.0, -104.05]]
  },
  {
    name: "Nevada",
    code: "NV",
    bounds: [35.0, -120.1, 42.1, -114.0],
    polygon: [[42.0, -120.0], [42.0, -114.05], [37.0, -114.05], [35.0, -114.6], [39.0, -120.0]]
  },
  {
    name: "New Hampshire",
    code: "NH",
    bounds: [42.6, -72.6, 45.4, -70.6],
    polygon: [[45.3, -71.1], [45.2, -71.1], [44.0, -71.0], [43.0, -70.8], [42.7, -71.3], [42.7, -72.5], [44.5, -71.5]]
  },
  {
    name: "New Jersey",
    code: "NJ",
    bounds: [38.9, -75.6, 41.4, -73.8],
    polygon: [[41.3, -74.8], [41.0, -73.9], [40.0, -74.0], [39.0, -74.8], [39.0, -75.5], [40.0, -75.0], [40.6, -75.2]]
  },
  {
    name: "New Mexico",
    code: "NM",
    bounds: [31.3, -109.1, 37.0, -103.0],
    polygon: [[37.0, -109.05], [37.0, -103.05], [32.0, -103.05], [32.0, -106.5], [31.3, -106.5], [31.3, -109.05]]
  },
  {
    name: "New York",
    code: "NY",
    bounds: [40.4, -79.8, 45.1, -71.7],
    polygon: [[45.0, -74.9], [45.0, -73.3], [41.2, -71.8], [40.5, -74.3], [42.0, -79.8], [42.8, -78.9], [43.6, -76.2], [44.0, -76.2]]
  },
  {
    name: "North Carolina",
    code: "NC",
    bounds: [33.7, -84.4, 36.6, -75.4],
    polygon: [[36.5, -84.3], [36.5, -75.8], [35.2, -75.5], [33.9, -78.0], [35.2, -81.0], [35.0, -84.3]]
  },
  {
    name: "North Dakota",
    code: "ND",
    bounds: [45.9, -104.1, 49.1, -96.5],
    polygon: [[49.0, -104.05], [49.0, -97.2], [46.0, -96.6], [46.0, -104.05]]
  },
  {
    name: "Ohio",
    code: "OH",
    bounds: [38.4, -84.9, 42.0, -80.5],
    polygon: [[41.9, -83.1], [41.9, -80.5], [40.6, -80.5], [38.5, -82.3], [38.5, -84.3], [39.1, -84.8], [41.6, -84.8]]
  },
  {
    name: "Oklahoma",
    code: "OK",
    bounds: [33.6, -103.1, 37.0, -94.4],
    polygon: [[37.0, -103.0], [37.0, -94.6], [35.4, -94.4], [34.0, -94.4], [34.0, -96.5], [33.6, -98.0], [34.5, -100.0], [36.5, -100.0], [36.5, -103.0]]
  },
  {
    name: "Oregon",
    code: "OR",
    bounds: [41.9, -124.6, 46.3, -116.4],
    polygon: [[46.2, -124.0], [45.7, -121.5], [46.0, -119.0], [46.0, -116.9], [44.3, -117.2], [42.0, -117.0], [42.0, -124.2], [43.0, -124.5], [44.5, -124.1]]
  },
  {
    name: "Pennsylvania",
    code: "PA",
    bounds: [39.7, -80.6, 42.3, -74.6],
    polygon: [[42.0, -80.5], [42.0, -75.2], [41.3, -74.8], [40.0, -74.9], [39.7, -75.8], [39.7, -80.5], [41.0, -80.5]]
  },
  {
    name: "Rhode Island",
    code: "RI",
    bounds: [41.1, -71.9, 42.1, -71.1],
    polygon: [[42.0, -71.8], [42.0, -71.1], [41.4, -71.1], [41.1, -71.6], [41.4, -71.8]]
  },
  {
    name: "South Carolina",
    code: "SC",
    bounds: [32.0, -83.4, 35.3, -78.5],
    polygon: [[35.2, -82.3], [35.2, -78.9], [33.5, -79.0], [32.1, -80.8], [32.5, -81.0], [33.5, -82.0], [34.5, -83.0]]
  },
  {
    name: "South Dakota",
    code: "SD",
    bounds: [42.4, -104.1, 46.0, -96.4],
    polygon: [[45.94, -104.05], [45.94, -96.5], [42.48, -96.5], [42.48, -104.05]]
  },
  {
    name: "Tennessee",
    code: "TN",
    bounds: [34.9, -90.4, 36.7, -81.6],
    polygon: [[36.6, -88.0], [36.6, -81.7], [35.0, -84.3], [35.0, -90.1], [35.4, -90.3]]
  },
  {
    name: "Texas",
    code: "TX",
    bounds: [25.8, -106.7, 36.5, -93.5],
    polygon: [[36.5, -103.0], [36.5, -100.0], [34.0, -100.0], [33.5, -94.0], [30.0, -94.0], [29.0, -94.0], [26.0, -97.0], [26.0, -99.0], [29.0, -103.0], [31.8, -106.5], [32.0, -103.0]]
  },
  {
    name: "Utah",
    code: "UT",
    bounds: [36.9, -114.1, 42.1, -109.0],
    polygon: [[42.0, -114.05], [42.0, -111.05], [41.0, -111.05], [41.0, -109.05], [37.0, -109.05], [37.0, -114.05]]
  },
  {
    name: "Vermont",
    code: "VT",
    bounds: [42.7, -73.5, 45.1, -71.4],
    polygon: [[45.0, -73.3], [45.0, -71.5], [44.5, -71.5], [42.7, -72.4], [42.7, -73.3]]
  },
  {
    name: "Virginia",
    code: "VA",
    bounds: [36.5, -83.7, 39.5, -75.2],
    polygon: [[39.5, -78.3], [39.0, -77.0], [38.0, -75.3], [36.8, -75.9], [36.5, -76.0], [36.5, -83.6], [37.2, -82.0], [38.0, -80.0]]
  },
  {
    name: "Washington",
    code: "WA",
    bounds: [45.5, -124.9, 49.1, -116.9],
    polygon: [[49.0, -123.0], [49.0, -117.0], [46.0, -117.0], [45.6, -121.0], [46.2, -124.0], [48.3, -124.7]]
  },
  {
    name: "West Virginia",
    code: "WV",
    bounds: [37.1, -82.7, 40.7, -77.7],
    polygon: [[40.6, -80.5], [40.4, -79.9], [39.7, -78.7], [39.3, -77.8], [38.0, -80.0], [37.2, -82.0], [38.3, -82.5], [40.0, -80.6]]
  },
  {
    name: "Wisconsin",
    code: "WI",
    bounds: [42.4, -92.9, 47.1, -86.2],
    polygon: [[47.0, -92.9], [47.0, -90.5], [45.0, -87.1], [42.5, -87.0], [42.5, -90.6], [44.5, -92.8]]
  },
  {
    name: "Wyoming",
    code: "WY",
    bounds: [40.9, -111.1, 45.1, -104.0],
    polygon: [[45.0, -111.05], [45.0, -104.05], [41.0, -104.05], [41.0, -111.05]]
  }
];

// Helper to keep trailing decimals clean
function KeepTrailingDecimal(val: number): number {
  return val;
}

// Global Countries with bounding boxes and simplified boundaries
export const COUNTRIES_GEO: GeoBoundary[] = [
  {
    name: "America",
    code: "US",
    bounds: [18.9, -180.0, 71.4, -66.8],
    polygon: [[49.0, -124.7], [49.0, -95.2], [48.3, -89.6], [45.0, -71.5], [47.4, -69.2], [43.1, -70.6], [40.5, -74.3], [33.9, -78.0], [25.0, -80.0], [29.0, -94.0], [26.0, -97.0], [31.8, -106.5], [32.5, -117.1], [42.0, -124.4]]
  },
  {
    name: "Canada",
    code: "CA",
    bounds: [41.7, -141.0, 83.1, -52.6],
    polygon: [[60.0, -141.0], [83.0, -141.0], [83.0, -60.0], [47.0, -52.0], [44.0, -64.0], [45.0, -71.5], [42.0, -83.0], [49.0, -95.0], [49.0, -124.7], [54.0, -130.0], [60.0, -139.0]]
  },
  {
    name: "United Kingdom",
    code: "GB",
    bounds: [49.9, -8.6, 60.8, 1.8],
    polygon: [[50.0, -5.5], [55.0, -6.5], [58.5, -6.5], [60.5, -1.5], [57.5, -1.8], [51.5, 1.4], [50.0, -0.5]]
  },
  {
    name: "France",
    code: "FR",
    bounds: [41.3, -5.2, 51.1, 9.6],
    polygon: [[48.5, -4.8], [51.0, 2.5], [49.0, 8.0], [43.8, 7.5], [43.3, 3.0], [42.4, 3.1], [43.4, -1.8], [46.5, -1.7]]
  },
  {
    name: "Germany",
    code: "DE",
    bounds: [47.2, 5.8, 55.1, 15.1],
    polygon: [[53.5, 6.5], [55.0, 8.5], [54.5, 14.0], [51.0, 15.0], [47.5, 13.0], [47.5, 10.0], [48.0, 7.5], [50.0, 6.0]]
  },
  {
    name: "Italy",
    code: "IT",
    bounds: [35.5, 6.6, 47.1, 18.6],
    polygon: [[45.5, 7.0], [46.8, 10.0], [46.5, 13.5], [45.5, 13.5], [41.0, 16.5], [40.0, 18.0], [38.0, 15.5], [37.0, 15.0], [37.5, 12.5], [40.5, 14.0], [44.0, 10.0]]
  },
  {
    name: "Spain",
    code: "ES",
    bounds: [35.9, -9.3, 43.8, 4.4],
    polygon: [[43.5, -9.0], [43.5, -1.8], [42.4, 3.1], [41.0, 1.5], [36.5, -2.0], [36.0, -5.5], [37.0, -7.5], [42.0, -9.0]]
  },
  {
    name: "Australia",
    code: "AU",
    bounds: [-43.7, 112.9, -10.0, 154.0],
    polygon: [[-11.0, 131.0], [-10.0, 142.0], [-22.0, 150.0], [-34.0, 151.0], [-38.0, 145.0], [-43.0, 147.0], [-35.0, 138.0], [-35.0, 117.0], [-22.0, 113.0], [-15.0, 124.0]]
  },
  {
    name: "Japan",
    code: "JP",
    bounds: [24.0, 122.9, 45.6, 146.0],
    polygon: [[45.5, 142.0], [43.0, 145.5], [35.0, 140.0], [31.0, 130.5], [33.5, 129.5], [36.0, 136.0], [41.0, 140.0]]
  },
  {
    name: "China",
    code: "CN",
    bounds: [18.2, 73.6, 53.6, 135.1],
    polygon: [[40.0, 75.0], [48.0, 85.0], [42.0, 110.0], [53.0, 122.0], [46.0, 131.0], [31.0, 122.0], [22.0, 108.0], [28.0, 98.0], [35.0, 80.0]]
  },
  {
    name: "Brazil",
    code: "BR",
    bounds: [-33.8, -74.0, 5.3, -28.8],
    polygon: [[5.0, -60.0], [2.0, -50.0], [-5.0, -35.0], [-23.0, -42.0], [-33.0, -53.0], [-22.0, -57.0], [-10.0, -70.0], [-2.0, -73.0]]
  },
  {
    name: "Mexico",
    code: "MX",
    bounds: [14.5, -118.5, 32.7, -86.7],
    polygon: [[32.5, -117.0], [31.3, -111.0], [26.0, -98.0], [21.0, -97.0], [21.0, -87.0], [16.0, -94.0], [16.0, -99.0], [23.0, -105.0], [24.0, -110.0]]
  },
  {
    name: "Austria",
    code: "AT",
    bounds: [46.3, 9.5, 49.1, 17.2],
    polygon: [[47.5, 10.0], [49.0, 13.0], [48.5, 16.5], [47.0, 16.0], [46.5, 14.0], [46.5, 10.5]]
  },
  {
    name: "Switzerland",
    code: "CH",
    bounds: [45.8, 5.9, 47.9, 10.5],
    polygon: [[47.5, 6.0], [47.7, 9.0], [46.5, 10.0], [45.9, 9.0], [46.2, 6.0]]
  },
  {
    name: "Netherlands",
    code: "NL",
    bounds: [50.7, 3.3, 53.6, 7.2],
    polygon: [[53.5, 6.0], [53.0, 7.1], [51.2, 6.0], [51.3, 3.3], [53.0, 4.5]]
  },
  {
    name: "Belgium",
    code: "BE",
    bounds: [49.4, 2.5, 51.5, 6.4],
    polygon: [[51.3, 3.3], [51.4, 5.8], [50.2, 6.3], [49.5, 5.5], [51.0, 2.6]]
  },
  {
    name: "Sweden",
    code: "SE",
    bounds: [55.3, 11.0, 69.1, 24.2],
    polygon: [[69.0, 20.0], [66.0, 24.0], [60.0, 19.0], [55.4, 14.0], [56.0, 12.5], [59.0, 11.0], [64.0, 14.0]]
  },
  {
    name: "Norway",
    code: "NO",
    bounds: [57.9, 4.6, 71.2, 31.1],
    polygon: [[71.0, 28.0], [70.0, 31.0], [62.0, 12.0], [58.0, 8.0], [59.0, 5.0], [64.0, 11.0], [69.0, 16.0]]
  },
  {
    name: "Denmark",
    code: "DK",
    bounds: [54.5, 8.0, 57.8, 15.2],
    polygon: [[57.7, 10.5], [56.0, 12.5], [55.0, 12.0], [54.8, 9.0], [57.0, 8.5]]
  },
  {
    name: "Ireland",
    code: "IE",
    bounds: [51.4, -10.7, 55.4, -5.9],
    polygon: [[55.3, -7.5], [54.0, -6.0], [52.0, -6.2], [51.5, -9.5], [53.0, -10.0]]
  },
  {
    name: "India",
    code: "IN",
    bounds: [6.7, 68.1, 35.5, 97.4],
    polygon: [[35.0, 77.0], [28.0, 96.0], [22.0, 92.0], [16.0, 81.0], [8.0, 77.5], [15.0, 73.0], [23.0, 68.5], [30.0, 73.0]]
  },
  {
    name: "New Zealand",
    code: "NZ",
    bounds: [-47.3, 166.4, -34.4, 178.6],
    polygon: [[-34.5, 172.5], [-37.5, 178.0], [-41.5, 175.0], [-46.5, 169.5], [-46.0, 166.5], [-41.0, 172.0]]
  },
  {
    name: "Russia",
    code: "RU",
    bounds: [41.2, 19.5, 81.9, -169.0],
    polygon: [[70.0, 30.0], [75.0, 80.0], [70.0, 170.0], [60.0, -170.0], [50.0, 140.0], [42.0, 130.0], [50.0, 80.0], [45.0, 40.0], [55.0, 20.0]]
  },
  {
    name: "Poland",
    code: "PL",
    bounds: [49.0, 14.1, 54.9, 24.2],
    polygon: [[54.5, 19.5], [54.2, 23.0], [49.8, 22.5], [49.5, 19.0], [51.0, 14.5], [53.5, 14.2]]
  },
  {
    name: "Czechia",
    code: "CZ",
    bounds: [48.5, 12.0, 51.1, 18.9],
    polygon: [[50.8, 15.0], [50.0, 18.5], [48.6, 17.0], [48.8, 12.5], [50.2, 12.2]]
  },
  {
    name: "South Africa",
    code: "ZA",
    bounds: [-34.9, 16.2, -22.1, 32.9],
    polygon: [[-22.1, 31.5], [-27.0, 32.8], [-34.0, 26.0], [-34.8, 20.0], [-31.0, 18.0], [-28.5, 16.5], [-25.5, 20.0], [-22.5, 29.0]]
  }
];

export function getContinentForCountry(countryName: string, lat?: number, lng?: number): string {
  const c = countryName.toLowerCase();
  if (c.includes("america") || c.includes("united states") || c.includes("us") || c.includes("canada") || c.includes("mexico") || c.includes("north america")) {
    return "North America";
  }
  if (c.includes("brazil") || c.includes("argentina") || c.includes("chile") || c.includes("peru") || c.includes("colombia") || c.includes("south america")) {
    return "South America";
  }
  if (c.includes("united kingdom") || c.includes("france") || c.includes("germany") || c.includes("italy") || c.includes("spain") || c.includes("austria") || c.includes("switzerland") || c.includes("netherlands") || c.includes("belgium") || c.includes("sweden") || c.includes("norway") || c.includes("denmark") || c.includes("ireland") || c.includes("russia") || c.includes("poland") || c.includes("czechia") || c.includes("europe") || c.includes("uk") || c.includes("england")) {
    return "Europe";
  }
  if (c.includes("japan") || c.includes("china") || c.includes("india") || c.includes("korea") || c.includes("vietnam") || c.includes("thailand") || c.includes("asia")) {
    return "Asia";
  }
  if (c.includes("south africa") || c.includes("egypt") || c.includes("nigeria") || c.includes("kenya") || c.includes("africa")) {
    return "Africa";
  }
  if (c.includes("australia") || c.includes("new zealand") || c.includes("oceania")) {
    return "Oceania";
  }

  // Lat/Lng fallback
  if (lat !== undefined && lng !== undefined) {
    if (lat > 0) {
      if (lng > -170 && lng <= -30) return "North America";
      if (lng > -30 && lng <= 50) return "Europe";
      if (lng > 50 && lng <= 180) return "Asia";
    } else {
      if (lng > -110 && lng <= -30) return "South America";
      if (lng > -20 && lng <= 55) return "Africa";
      if (lng > 110 && lng <= 180) return "Oceania";
    }
  }

  return "North America";
}

// Perform offline geographic resolution of a coordinate pair
export function detectLocation(lat: number | undefined, lng: number | undefined): {
  state?: string;
  stateCode?: string;
  country: string;
  countryCode: string;
  continent: string;
  formatted: string;
} {
  if (lat === undefined || lng === undefined || isNaN(lat) || isNaN(lng)) {
    return { country: "Unknown", countryCode: "UN", continent: "Unknown", formatted: "Coordinates uncalibrated" };
  }

  // 1. Try to find a US State if it falls in the general US bounding box
  if (lat >= 24.0 && lat <= 71.5 && lng >= -180.0 && lng <= -66.0) {
    for (const state of US_STATES_GEO) {
      if (inBounds(lat, lng, state.bounds)) {
        if (isPointInPolygon(lat, lng, state.polygon)) {
          return {
            state: state.name,
            stateCode: state.code,
            country: "America",
            countryCode: "US",
            continent: "North America",
            formatted: `${state.name}, America`
          };
        }
      }
    }
  }

  // 2. Try to find other major countries using boundary database
  for (const country of COUNTRIES_GEO) {
    if (country.code === "US") continue;
    
    if (inBounds(lat, lng, country.bounds)) {
      if (isPointInPolygon(lat, lng, country.polygon)) {
        const cont = getContinentForCountry(country.name, lat, lng);
        return {
          country: country.name,
          countryCode: country.code,
          continent: cont,
          formatted: country.name
        };
      }
    }
  }

  // 3. Smart fallbacks based on generic international coordinate grids if not matching exact simplified polygons
  if (lat > 24.3 && lat < 49.5 && lng > -125.0 && lng < -66.9) {
    return { country: "America", countryCode: "US", continent: "North America", formatted: "America" };
  }
  if (lat > 41.7 && lat < 83.0 && lng > -141.0 && lng < -52.0) {
    return { country: "Canada", countryCode: "CA", continent: "North America", formatted: "Canada" };
  }
  if (lat > 49.8 && lat < 60.8 && lng > -8.6 && lng < 1.8) {
    return { country: "United Kingdom", countryCode: "GB", continent: "Europe", formatted: "United Kingdom" };
  }
  if (lat > 41.3 && lat < 51.1 && lng > -5.2 && lng < 9.6) {
    return { country: "France", countryCode: "FR", continent: "Europe", formatted: "France" };
  }
  if (lat > 47.2 && lat < 55.1 && lng > 5.8 && lng < 15.1) {
    return { country: "Germany", countryCode: "DE", continent: "Europe", formatted: "Germany" };
  }
  if (lat > 35.5 && lat < 47.1 && lng > 6.6 && lng < 18.6) {
    return { country: "Italy", countryCode: "IT", continent: "Europe", formatted: "Italy" };
  }
  if (lat > 35.9 && lat < 43.8 && lng > -9.3 && lng < 4.4) {
    return { country: "Spain", countryCode: "ES", continent: "Europe", formatted: "Spain" };
  }
  if (lat > -43.7 && lat < -10.0 && lng > 112.9 && lng < 154.0) {
    return { country: "Australia", countryCode: "AU", continent: "Oceania", formatted: "Australia" };
  }
  if (lat > 24.0 && lat < 45.6 && lng > 122.9 && lng < 146.0) {
    return { country: "Japan", countryCode: "JP", continent: "Asia", formatted: "Japan" };
  }

  // Generic Continental / Hemispheric heuristic guessing for all remaining regions of the world!
  if (lat > 0) {
    if (lng > -30 && lng < 60) {
      if (lat > 36) return { country: "Europe Region", countryCode: "EU", continent: "Europe", formatted: "Europe Region" };
      return { country: "Africa Region", countryCode: "AF", continent: "Africa", formatted: "Africa Region" };
    }
    if (lng >= 60 && lng < 150) {
      return { country: "Asia Region", countryCode: "AS", continent: "Asia", formatted: "Asia Region" };
    }
    if (lng >= -170 && lng <= -30) {
      return { country: "America", countryCode: "US", continent: "North America", formatted: "America" };
    }
  } else {
    if (lng > -90 && lng < -30) {
      return { country: "South America Region", countryCode: "SA", continent: "South America", formatted: "South America" };
    }
    if (lng >= 110 && lng < 180) {
      return { country: "Oceania Region", countryCode: "OC", continent: "Oceania", formatted: "Oceania Region" };
    }
    if (lng >= 10 && lng <= 50) {
      return { country: "Africa Region", countryCode: "AF", continent: "Africa", formatted: "Africa Region" };
    }
  }

  return { country: "Unknown", countryCode: "UN", continent: "Unknown", formatted: "Unknown" };
}
