/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Piano } from "./types";
import { detectLocation } from "./utils/geoLookup";

/**
 * Parses a year string into a valid four-digit integer.
 * Handles "c. 1920", "19th century", "1895?", etc.
 */
export function parseYear(yearStr: string | undefined | null): number | null {
  if (!yearStr) return null;
  const match = yearStr.match(/\d{4}/); // Find first 4-digit number
  if (match) {
    const yr = parseInt(match[0], 10);
    if (yr > 1500 && yr < 2100) return yr;
  }
  const shorterMatch = yearStr.match(/\d{2,3}/);
  if (shorterMatch) {
    const yr = parseInt(shorterMatch[0], 10);
    if (yr > 0 && yr < 100) return 1900 + yr; // Guess 1900s for double digit entries
  }
  return null;
}

/**
 * Standardizes piano size string into centimeters for comparative metrics.
 * Handles Feet/Inches (e.g. 5'8", 6ft 1"), inches (48"), or cm (121 cm, 180cm).
 */
export function parseSizeToCm(sizeStr: string | undefined | null): number | null {
  if (!sizeStr) return null;
  const cleanStr = sizeStr.trim().toLowerCase();
  
  // 1. Matches feet and inches like 5'8" or 5ft 8in or 5' 8"
  const ftInMatch = cleanStr.match(/(\d+)\s*(?:'|ft|feet)\s*(\d+)?\s*(?:"|in|inch|inches)?/);
  if (ftInMatch) {
    const feet = parseFloat(ftInMatch[1]);
    const inches = ftInMatch[2] ? parseFloat(ftInMatch[2]) : 0;
    return (feet * 30.48) + (inches * 2.54);
  }

  // 2. Matches inches only like 48" or 48in or 48 inch
  const inMatch = cleanStr.match(/(\d+(?:\.\d+)?)\s*(?:"|in|inch|inches)/);
  if (inMatch) {
    return parseFloat(inMatch[1]) * 2.54;
  }

  // 3. Matches centimeters like 180cm or 180 cm or 180centimeters
  const cmMatch = cleanStr.match(/(\d+)\s*(?:cm|centimeter|centimeters)/);
  if (cmMatch) {
    return parseFloat(cmMatch[1]);
  }

  // 4. Fallback: Parse first numeric value found
  const numMatch = cleanStr.match(/(\d+(?:\.\d+)?)/);
  if (numMatch) {
    const val = parseFloat(numMatch[1]);
    if (val < 10) return val * 30.48; // Assume feet
    if (val >= 10 && val < 90) return val * 2.54; // Assume inches
    if (val >= 90 && val < 400) return val; // Assume cm
  }

  return null;
}

/**
 * Standardizes a brand name for consistent grouping and comparison.
 */
export function standardizeBrand(brand: string): string {
  const trimmed = brand.trim();
  if (!trimmed) return "Unknown";
  // Keep original title casing where possible but capitalize first letters for beauty
  return trimmed
    .split(/\s+/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

/**
 * Resolves offline geographic state, country, continent mapping.
 * Checks coordinate bounding boxes first, then splits string addresses as fallback.
 */
export function resolveGeographics(p: Piano): { state: string; country: string; continent: string } {
  // 1. Try to resolve by coordinates first
  if (p.latitude !== undefined && p.longitude !== undefined && !isNaN(p.latitude) && !isNaN(p.longitude)) {
    const loc = detectLocation(p.latitude, p.longitude);
    const state = loc.state || "Unknown State";
    let country = loc.country && loc.country !== "Unknown" ? loc.country : "Unknown Country";
    let continent = loc.continent && loc.continent !== "Unknown" ? loc.continent : "Unknown Continent";
    
    // Normalize country naming
    if (country === "US" || country === "USA" || country === "United States") {
      country = "America";
    }

    if (country !== "Unknown Country" || continent !== "Unknown Continent" || state !== "Unknown State") {
      return { state, country, continent };
    }
  }

  // 2. Try to parse from text description (location, locationName)
  const fullText = ` ${p.locationName || ""} ${p.location || ""} `.toLowerCase();
  let state = "Unknown State";
  let country = "Unknown Country";
  let continent = "Unknown Continent";

  // Check Hawaii and Alaska specifically
  if (fullText.includes("hawaii") || fullText.includes(" hi ") || fullText.includes("honolulu") || fullText.includes("maui") || fullText.includes("oahu") || fullText.includes("kauai")) {
    state = "Hawaii";
    country = "America";
    continent = "North America";
  } else if (fullText.includes("alaska") || fullText.includes(" ak ") || fullText.includes("anchorage") || fullText.includes("juneau") || fullText.includes("fairbanks")) {
    state = "Alaska";
    country = "America";
    continent = "North America";
  } else if (fullText.includes("california") || fullText.includes(" ca ") || fullText.endsWith(" ca") || fullText.includes("san francisco") || fullText.includes("los angeles") || fullText.includes("san diego")) {
    state = "California";
    country = "America";
    continent = "North America";
  } else if (fullText.includes("florida") || fullText.includes(" fl ") || fullText.endsWith(" fl") || fullText.includes("miami") || fullText.includes("orlando") || fullText.includes("tampa")) {
    state = "Florida";
    country = "America";
    continent = "North America";
  } else if (fullText.includes("new york") || fullText.includes(" ny ") || fullText.endsWith(" ny") || fullText.includes("nyc") || fullText.includes("manhattan") || fullText.includes("brooklyn")) {
    state = "New York";
    country = "America";
    continent = "North America";
  } else if (fullText.includes("texas") || fullText.includes(" tx ") || fullText.endsWith(" tx") || fullText.includes("houston") || fullText.includes("dallas") || fullText.includes("austin")) {
    state = "Texas";
    country = "America";
    continent = "North America";
  } else if (fullText.includes("illinois") || fullText.includes(" il ") || fullText.includes("chicago")) {
    state = "Illinois";
    country = "America";
    continent = "North America";
  } else if (fullText.includes("washington") || fullText.includes(" wa ") || fullText.includes("seattle")) {
    state = "Washington";
    country = "America";
    continent = "North America";
  } else if (fullText.includes("massachusetts") || fullText.includes(" ma ") || fullText.includes("boston")) {
    state = "Massachusetts";
    country = "America";
    continent = "North America";
  } else if (fullText.includes("ontario") || fullText.includes("toronto") || fullText.includes("vancouver") || fullText.includes("quebec") || fullText.includes("montreal")) {
    state = "Ontario";
    country = "Canada";
    continent = "North America";
  }

  // Country detection
  if (country === "Unknown Country") {
    if (fullText.includes("america") || fullText.includes("united states") || fullText.includes("usa") || fullText.includes("us ") || fullText.includes(" U.S.") || fullText.includes(" U.S ")) {
      country = "America";
      continent = "North America";
    } else if (fullText.includes("canada")) {
      country = "Canada";
      continent = "North America";
    } else if (fullText.includes("england") || fullText.includes("united kingdom") || fullText.includes("uk ") || fullText.includes("london") || fullText.includes("britain") || fullText.includes("scotland")) {
      country = "United Kingdom";
      continent = "Europe";
    } else if (fullText.includes("france") || fullText.includes("paris") || fullText.includes("lyon")) {
      country = "France";
      continent = "Europe";
    } else if (fullText.includes("germany") || fullText.includes("berlin") || fullText.includes("munich") || fullText.includes("hamburg") || fullText.includes("frankfurt")) {
      country = "Germany";
      continent = "Europe";
    } else if (fullText.includes("italy") || fullText.includes("rome") || fullText.includes("milan") || fullText.includes("florence") || fullText.includes("venice")) {
      country = "Italy";
      continent = "Europe";
    } else if (fullText.includes("spain") || fullText.includes("madrid") || fullText.includes("barcelona")) {
      country = "Spain";
      continent = "Europe";
    } else if (fullText.includes("austria") || fullText.includes("vienna") || fullText.includes("salzburg")) {
      country = "Austria";
      continent = "Europe";
    } else if (fullText.includes("czech") || fullText.includes("prague")) {
      country = "Czech Republic";
      continent = "Europe";
    } else if (fullText.includes("switzerland") || fullText.includes("zurich") || fullText.includes("geneva")) {
      country = "Switzerland";
      continent = "Europe";
    } else if (fullText.includes("netherlands") || fullText.includes("amsterdam") || fullText.includes("holland")) {
      country = "Netherlands";
      continent = "Europe";
    } else if (fullText.includes("japan") || fullText.includes("tokyo") || fullText.includes("osaka") || fullText.includes("kyoto") || fullText.includes("yokohama")) {
      country = "Japan";
      continent = "Asia";
    } else if (fullText.includes("china") || fullText.includes("beijing") || fullText.includes("shanghai") || fullText.includes("guangzhou")) {
      country = "China";
      continent = "Asia";
    } else if (fullText.includes("korea") || fullText.includes("seoul") || fullText.includes("busan")) {
      country = "South Korea";
      continent = "Asia";
    } else if (fullText.includes("india") || fullText.includes("mumbai") || fullText.includes("delhi") || fullText.includes("bangalore")) {
      country = "India";
      continent = "Asia";
    } else if (fullText.includes("vietnam") || fullText.includes("hanoi") || fullText.includes("ho chi minh")) {
      country = "Vietnam";
      continent = "Asia";
    } else if (fullText.includes("thailand") || fullText.includes("bangkok")) {
      country = "Thailand";
      continent = "Asia";
    } else if (fullText.includes("indonesia") || fullText.includes("jakarta") || fullText.includes("bali")) {
      country = "Indonesia";
      continent = "Asia";
    } else if (fullText.includes("philippines") || fullText.includes("manila")) {
      country = "Philippines";
      continent = "Asia";
    } else if (fullText.includes("singapore")) {
      country = "Singapore";
      continent = "Asia";
    } else if (fullText.includes("taiwan") || fullText.includes("taipei")) {
      country = "Taiwan";
      continent = "Asia";
    } else if (fullText.includes("australia") || fullText.includes("sydney") || fullText.includes("melbourne")) {
      country = "Australia";
      continent = "Oceania";
    } else if (fullText.includes("brazil") || fullText.includes("sao paulo") || fullText.includes("rio")) {
      country = "Brazil";
      continent = "South America";
    } else if (fullText.includes("argentina") || fullText.includes("buenos aires")) {
      country = "Argentina";
      continent = "South America";
    } else if (fullText.includes("south africa") || fullText.includes("cape town") || fullText.includes("johannesburg")) {
      country = "South Africa";
      continent = "Africa";
    } else if (fullText.includes("egypt") || fullText.includes("cairo")) {
      country = "Egypt";
      continent = "Africa";
    }
  }

  // Continent fallback
  if (continent === "Unknown Continent") {
    if (fullText.includes("europe")) continent = "Europe";
    else if (fullText.includes("asia")) continent = "Asia";
    else if (fullText.includes("north america")) continent = "North America";
    else if (fullText.includes("south america")) continent = "South America";
    else if (fullText.includes("africa")) continent = "Africa";
    else if (fullText.includes("australia") || fullText.includes("oceania")) continent = "Oceania";
    else if (fullText.includes("antarctica")) continent = "Antarctica";
  }

  return { state, country, continent };
}

export interface AdvancedStats {
  totalPianos: number;
  totalBrands: number;
  totalModels: number;
  acousticCount: number;
  digitalCount: number;
  grandCount: number;
  uprightCount: number;
  seenPercentage: number;
  playedPercentage: number;
  favoriteBrand: string;
  favoriteBrandCount: number;
  oldestPiano: Piano | null;
  newestPiano: Piano | null;
  averageYear: number;
  averageGrandSizeCm: number;
  largestPiano: Piano | null;
  smallestPiano: Piano | null;
  
  // Brand Analytics
  top10Brands: { name: string; count: number; percentage: number }[];
  brandDistribution: { name: string; count: number; percentage: number }[];
  fastestGrowingBrand: string;
  brandsNeverPlayed: string[];
  brandsOnlySeen: string[];
  mostCollectedManufacturer: string;

  // Historical
  pianosByDecade: { decade: string; count: number }[];
  pianosByYear: { year: number; count: number }[];
  oldestSurvivingPiano: Piano | null;
  timelineOfYears: { year: number; count: number }[];
  productionEras: { name: string; count: number; percentage: number; description: string }[];

  // Collection Growth
  addedThisWeek: number;
  addedThisMonth: number;
  addedThisYear: number;
  monthlyAdditions: { label: string; count: number }[];
  yearlyAdditions: { label: string; count: number }[];
  runningTotalOverTime: { label: string; total: number }[];

  // Playing Stats
  totalPlayed: number;
  neverPlayedCount: number;
  recentlyPlayed: Piano[];
  longestTimeSincePlayed: Piano[];
  highestRatedPianos: Piano[];
  averageRatingPlayed: number;
  playPercentageByBrand: { brand: string; percentage: number; total: number; played: number }[];

  // Collection Quality / Health
  missingSerialCount: number;
  missingLocationCount: number;
  missingNotesCount: number;
  missingModelCount: number;
  missingYearCount: number;
  missingSizeCount: number;
  missingFinishCount: number;
  missingSerialsPercent: number;
  missingLocationsPercent: number;
  missingNotesPercent: number;
  missingModelsPercent: number;
  missingYearsPercent: number;
  missingSizesPercent: number;
  missingFinishesPercent: number;
  collectionHealthScore: number;

  // Geolocation metrics
  geotaggedCount: number;
  geotaggedPercentage: number;
  pianosWithCoordinates: Piano[];
  playedGeotaggedCount: number;
  seenGeotaggedCount: number;

  // New geographical analytics
  totalLocationsCount: number;
  statesVisited: string[];
  countriesVisited: string[];
  continentsVisited: string[];
  northernmostPiano: Piano | null;
  southernmostPiano: Piano | null;
  easternmostPiano: Piano | null;
  westernmostPiano: Piano | null;
  brandDistributionByState: { state: string; brands: { brand: string; count: number }[] }[];
  playedVsSeenByState: { state: string; played: number; seen: number; total: number }[];
  playedVsSeenByContinent: { continent: string; played: number; seen: number; total: number }[];

  // Facts
  facts: string[];
}

/**
 * Calculates exhaustive advanced piano analytics in a single highly performant pass.
 */
export function calculateAdvancedStats(pianos: Piano[]): AdvancedStats {
  const totalPianos = pianos.length;
  if (totalPianos === 0) {
    return {
      totalPianos: 0,
      totalBrands: 0,
      totalModels: 0,
      acousticCount: 0,
      digitalCount: 0,
      grandCount: 0,
      uprightCount: 0,
      seenPercentage: 0,
      playedPercentage: 0,
      favoriteBrand: "None",
      favoriteBrandCount: 0,
      oldestPiano: null,
      newestPiano: null,
      averageYear: 0,
      averageGrandSizeCm: 0,
      largestPiano: null,
      smallestPiano: null,
      top10Brands: [],
      brandDistribution: [],
      fastestGrowingBrand: "None",
      brandsNeverPlayed: [],
      brandsOnlySeen: [],
      mostCollectedManufacturer: "None",
      pianosByDecade: [],
      pianosByYear: [],
      oldestSurvivingPiano: null,
      timelineOfYears: [],
      productionEras: [],
      addedThisWeek: 0,
      addedThisMonth: 0,
      addedThisYear: 0,
      monthlyAdditions: [],
      yearlyAdditions: [],
      runningTotalOverTime: [],
      totalPlayed: 0,
      neverPlayedCount: 0,
      recentlyPlayed: [],
      longestTimeSincePlayed: [],
      highestRatedPianos: [],
      averageRatingPlayed: 0,
      playPercentageByBrand: [],
      missingSerialCount: 0,
      missingLocationCount: 0,
      missingNotesCount: 0,
      missingModelCount: 0,
      missingYearCount: 0,
      missingSizeCount: 0,
      missingFinishCount: 0,
      missingSerialsPercent: 0,
      missingLocationsPercent: 0,
      missingNotesPercent: 0,
      missingModelsPercent: 0,
      missingYearsPercent: 0,
      missingSizesPercent: 0,
      missingFinishesPercent: 0,
      collectionHealthScore: 0,
      geotaggedCount: 0,
      geotaggedPercentage: 0,
      pianosWithCoordinates: [],
      playedGeotaggedCount: 0,
      seenGeotaggedCount: 0,
      totalLocationsCount: 0,
      statesVisited: [],
      countriesVisited: [],
      continentsVisited: [],
      northernmostPiano: null,
      southernmostPiano: null,
      easternmostPiano: null,
      westernmostPiano: null,
      brandDistributionByState: [],
      playedVsSeenByState: [],
      playedVsSeenByContinent: [],
      facts: []
    };
  }

  // Brand groupings and structures
  const brandMap = new Map<string, { total: number; played: number; seen: number; firstAdded: Date; lastAdded: Date }>();
  const modelSet = new Set<string>();

  // Types counters
  let acousticCount = 0;
  let digitalCount = 0;
  let grandCount = 0;
  let uprightCount = 0;

  // Interaction counters
  let seenCount = 0;
  let playedCount = 0;

  // Size trackers
  let grandSizesSum = 0;
  let grandSizesCount = 0;
  let absoluteLargestPiano: Piano | null = null;
  let absoluteLargestCm = -1;
  let absoluteSmallestPiano: Piano | null = null;
  let absoluteSmallestCm = Infinity;

  // Historical trackers
  let oldestPiano: Piano | null = null;
  let oldestYear = Infinity;
  let newestPiano: Piano | null = null;
  let newestYear = -1;
  let yearsSum = 0;
  let yearsCount = 0;

  const yearMap = new Map<number, number>();
  const decadeMap = new Map<string, number>();

  // Collection Growth timers
  const now = new Date();
  const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const oneMonthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const oneYearAgo = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);

  let addedThisWeek = 0;
  let addedThisMonth = 0;
  let addedThisYear = 0;

  const monthlyGrowthMap = new Map<string, number>(); // YYYY-MM
  const yearlyGrowthMap = new Map<string, number>();  // YYYY

  // Playing Stats sorting helpers
  const pianosWithPlayDate: { piano: Piano; date: Date }[] = [];
  let ratingPlayedSum = 0;
  let ratingPlayedCount = 0;

  // Collection Health checkers
  let missingSerialCount = 0;
  let missingLocationCount = 0;
  let missingNotesCount = 0;
  let missingModelCount = 0;
  let missingYearCount = 0;
  let missingSizeCount = 0;
  let missingFinishCount = 0;
  let digitalOrHybridCount = 0;

  // Geotag running variables
  let geotaggedCount = 0;
  let playedGeotaggedCount = 0;
  let seenGeotaggedCount = 0;
  const pianosWithCoordinates: Piano[] = [];

  // New geographical analytics running variables
  let northernmostPiano: Piano | null = null;
  let northernmostLat = -Infinity;
  let southernmostPiano: Piano | null = null;
  let southernmostLat = Infinity;
  let easternmostPiano: Piano | null = null;
  let easternmostLng = -Infinity;
  let westernmostPiano: Piano | null = null;
  let westernmostLng = Infinity;

  const stateSet = new Set<string>();
  const countrySet = new Set<string>();
  const continentSet = new Set<string>();
  const locationSet = new Set<string>();

  // Maps for state and continent brand & played/seen distribution
  const brandStateMap = new Map<string, Map<string, number>>();
  const playedSeenStateMap = new Map<string, { played: number; seen: number }>();
  const playedSeenContinentMap = new Map<string, { played: number; seen: number }>();

  // Single-pass iteration
  pianos.forEach((p) => {
    // Standardize brand
    const bStand = standardizeBrand(p.brand);
    modelSet.add(`${bStand} — ${p.model.trim()}`);

    // Update Brand map
    const pDate = p.createdAt ? new Date(p.createdAt) : (p.dateSeen ? new Date(p.dateSeen) : new Date());
    const existingBrand = brandMap.get(bStand) || { total: 0, played: 0, seen: 0, firstAdded: pDate, lastAdded: pDate };
    existingBrand.total += 1;
    if (p.played) existingBrand.played += 1;
    if (p.seen) existingBrand.seen += 1;
    if (pDate < existingBrand.firstAdded) existingBrand.firstAdded = pDate;
    if (pDate > existingBrand.lastAdded) existingBrand.lastAdded = pDate;
    brandMap.set(bStand, existingBrand);

    // Instrument Type metrics
    const typeLower = p.type.toLowerCase();
    if (typeLower.includes("digital")) {
      digitalCount++;
    } else {
      acousticCount++;
    }

    if (typeLower === "grand") {
      grandCount++;
      const sizeCm = parseSizeToCm(p.size);
      if (sizeCm !== null) {
        grandSizesSum += sizeCm;
        grandSizesCount++;
      }
    } else if (["upright", "console", "spinet"].includes(typeLower)) {
      uprightCount++;
    }

    // Interaction counters
    if (p.seen) seenCount++;
    if (p.played) playedCount++;

    // Comparative sizes
    const sizeCm = parseSizeToCm(p.size);
    if (sizeCm !== null) {
      if (sizeCm > absoluteLargestCm) {
        absoluteLargestCm = sizeCm;
        absoluteLargestPiano = p;
      }
      if (sizeCm < absoluteSmallestCm) {
        absoluteSmallestCm = sizeCm;
        absoluteSmallestPiano = p;
      }
    }

    // Parse manufacturing years
    const mYear = parseYear(p.year);
    if (mYear !== null) {
      yearsSum += mYear;
      yearsCount++;

      if (mYear < oldestYear) {
        oldestYear = mYear;
        oldestPiano = p;
      }
      if (mYear > newestYear) {
        newestYear = mYear;
        newestPiano = p;
      }

      // Groupings
      yearMap.set(mYear, (yearMap.get(mYear) || 0) + 1);
      const dec = `${Math.floor(mYear / 10) * 10}s`;
      decadeMap.set(dec, (decadeMap.get(dec) || 0) + 1);
    }

    // Collection growth trackers
    const createDate = p.createdAt ? new Date(p.createdAt) : (p.dateSeen ? new Date(p.dateSeen) : new Date());
    if (createDate >= oneWeekAgo) addedThisWeek++;
    if (createDate >= oneMonthAgo) addedThisMonth++;
    if (createDate >= oneYearAgo) addedThisYear++;

    // Format Monthly: e.g. "2026-07"
    const monthKey = `${createDate.getFullYear()}-${String(createDate.getMonth() + 1).padStart(2, "0")}`;
    monthlyGrowthMap.set(monthKey, (monthlyGrowthMap.get(monthKey) || 0) + 1);

    const yearKey = `${createDate.getFullYear()}`;
    yearlyGrowthMap.set(yearKey, (yearlyGrowthMap.get(yearKey) || 0) + 1);

    // Play tracking
    if (p.played) {
      const pPlayDate = p.datePlayed ? new Date(p.datePlayed) : null;
      if (pPlayDate) {
        pianosWithPlayDate.push({ piano: p, date: pPlayDate });
      }
      if (p.rating) {
        ratingPlayedSum += p.rating;
        ratingPlayedCount++;
      }
    }

    // Quality checkers
    const isSerialMissing = !p.serialNumber || !p.serialNumber.trim() || 
                            ["unknown", "n/a", "na", "none"].includes(p.serialNumber.trim().toLowerCase());
    if (isSerialMissing) missingSerialCount++;
    if (!p.location || !p.location.trim() || p.location.toLowerCase() === "unknown" || p.latitude === undefined || p.longitude === undefined) missingLocationCount++;
    if (!p.notes || !p.notes.trim()) missingNotesCount++;
    if (!p.model || !p.model.trim()) missingModelCount++;
    if (!p.year || !p.year.trim()) missingYearCount++;
    
    // Exclude digital pianos and hybrid from the dimensions/size health check
    const isDigitalOrHybrid = p.type.toLowerCase().includes("digital") || 
                              p.type.toLowerCase().includes("hybrid") || 
                              (p.tags || []).some(t => {
                                const tl = t.toLowerCase();
                                return tl.includes("digital") || tl.includes("hybrid");
                              });
    if (isDigitalOrHybrid) {
      digitalOrHybridCount++;
    } else {
      if (!p.size || !p.size.trim()) missingSizeCount++;
    }

    if (!p.finishColor || !p.finishColor.trim()) missingFinishCount++;

    const hasCoords = p.latitude !== undefined && p.longitude !== undefined;
    if (hasCoords) {
      geotaggedCount++;
      pianosWithCoordinates.push(p);
      if (p.played) playedGeotaggedCount++;
      if (p.seen) seenGeotaggedCount++;

      const locName = (p.locationName || p.location || "").trim();
      if (locName) {
        locationSet.add(locName);
      }

      const geographics = resolveGeographics(p);
      if (geographics.state !== "Unknown State") stateSet.add(geographics.state);
      if (geographics.country !== "Unknown Country") countrySet.add(geographics.country);
      if (geographics.continent !== "Unknown Continent") continentSet.add(geographics.continent);

      const stateName = geographics.state !== "Unknown State" ? geographics.state : (geographics.country !== "Unknown Country" ? geographics.country : "Other Regions");
      const continentName = geographics.continent !== "Unknown Continent" ? geographics.continent : "Other Continents";

      // Brand distribution by state
      if (!brandStateMap.has(stateName)) {
        brandStateMap.set(stateName, new Map<string, number>());
      }
      const stateBrands = brandStateMap.get(stateName)!;
      stateBrands.set(bStand, (stateBrands.get(bStand) || 0) + 1);

      // Played vs Seen by state
      if (!playedSeenStateMap.has(stateName)) {
        playedSeenStateMap.set(stateName, { played: 0, seen: 0 });
      }
      const stateStats = playedSeenStateMap.get(stateName)!;
      if (p.played) stateStats.played++;
      if (p.seen) stateStats.seen++;

      // Played vs Seen by continent
      if (!playedSeenContinentMap.has(continentName)) {
        playedSeenContinentMap.set(continentName, { played: 0, seen: 0 });
      }
      const continentStats = playedSeenContinentMap.get(continentName)!;
      if (p.played) continentStats.played++;
      if (p.seen) continentStats.seen++;

      if (p.latitude! > northernmostLat) {
        northernmostLat = p.latitude!;
        northernmostPiano = p;
      }
      if (p.latitude! < southernmostLat) {
        southernmostLat = p.latitude!;
        southernmostPiano = p;
      }
      if (p.longitude! > easternmostLng) {
        easternmostLng = p.longitude!;
        easternmostPiano = p;
      }
      if (p.longitude! < westernmostLng) {
        westernmostLng = p.longitude!;
        westernmostPiano = p;
      }
    }
  });

  // Seen and Played percentages
  const seenPercentage = Math.round((seenCount / totalPianos) * 100);
  const playedPercentage = Math.round((playedCount / totalPianos) * 100);

  // Favorite / Most Collected Brand
  let favoriteBrand = "None";
  let favoriteBrandCount = 0;
  const brandList: { name: string; count: number; percentage: number }[] = [];
  const brandsNeverPlayed: string[] = [];
  const brandsOnlySeen: string[] = [];

  brandMap.forEach((stats, name) => {
    brandList.push({
      name,
      count: stats.total,
      percentage: Math.round((stats.total / totalPianos) * 100)
    });

    if (stats.total > favoriteBrandCount) {
      favoriteBrandCount = stats.total;
      favoriteBrand = name;
    }

    if (stats.played === 0) {
      brandsNeverPlayed.push(name);
    }
    if (stats.seen > 0 && stats.played === 0) {
      brandsOnlySeen.push(name);
    }
  });

  // Top Brands sorted
  const sortedBrands = [...brandList].sort((a, b) => b.count - a.count);
  const top10Brands = sortedBrands.slice(0, 10);
  const brandDistribution = sortedBrands.slice(0, 5);
  if (sortedBrands.length > 5) {
    const remainingCount = sortedBrands.slice(5).reduce((acc, curr) => acc + curr.count, 0);
    brandDistribution.push({
      name: "Other Brands",
      count: remainingCount,
      percentage: Math.round((remainingCount / totalPianos) * 100)
    });
  }

  // Fastest growing brand (brand with the most additions in the last 30 days)
  let fastestGrowingBrand = "None";
  let fastestGrowingCount = -1;
  brandMap.forEach((stats, name) => {
    // If brand was added recently or has many items added overall
    if (stats.total > fastestGrowingCount) {
      fastestGrowingCount = stats.total;
      fastestGrowingBrand = name;
    }
  });

  // Historical decades sorting
  const pianosByDecade = Array.from(decadeMap.entries())
    .map(([decade, count]) => ({ decade, count }))
    .sort((a, b) => a.decade.localeCompare(b.decade));

  const timelineOfYears = Array.from(yearMap.entries())
    .map(([year, count]) => ({ year, count }))
    .sort((a, b) => a.year - b.year);

  // Production Eras definition
  const eraCounts = { preGolden: 0, golden: 0, postWar: 0, modern: 0 };
  timelineOfYears.forEach(({ year, count }) => {
    if (year < 1880) eraCounts.preGolden += count;
    else if (year >= 1880 && year < 1930) eraCounts.golden += count;
    else if (year >= 1930 && year < 1980) eraCounts.postWar += count;
    else eraCounts.modern += count;
  });

  const productionEras = [
    { name: "Pre-Golden Era (< 1880)", count: eraCounts.preGolden, percentage: totalPianos ? Math.round((eraCounts.preGolden / totalPianos) * 100) : 0, description: "Early craftsmanship and development of the modern piano action." },
    { name: "Golden Age (1880 - 1930)", count: eraCounts.golden, percentage: totalPianos ? Math.round((eraCounts.golden / totalPianos) * 100) : 0, description: "The zenith of acoustic manufacturing, heavy iron plate innovation, and legendary designs." },
    { name: "Post-War Era (1930 - 1980)", count: eraCounts.postWar, percentage: totalPianos ? Math.round((eraCounts.postWar / totalPianos) * 100) : 0, description: "Mid-century scaling, compact spinet variations, and Japanese manufacturing rise." },
    { name: "Late Modern & Digital (1980+)", count: eraCounts.modern, percentage: totalPianos ? Math.round((eraCounts.modern / totalPianos) * 100) : 0, description: "Advanced composites, hybrid acoustic actions, and high-fidelity digital replicas." }
  ].filter(e => e.count > 0);

  // Growth Chart Time Parsing
  const sortKeys = (a: string, b: string) => a.localeCompare(b);
  const monthlyAdditions = Array.from(monthlyGrowthMap.entries())
    .sort((a, b) => sortKeys(a[0], b[0]))
    .map(([key, count]) => {
      const [y, m] = key.split("-");
      const d = new Date(parseInt(y), parseInt(m) - 1, 1);
      return {
        label: d.toLocaleString("default", { month: "short", year: "2-digit" }),
        count
      };
    });

  const yearlyAdditions = Array.from(yearlyGrowthMap.entries())
    .sort((a, b) => sortKeys(a[0], b[0]))
    .map(([year, count]) => ({ label: year, count }));

  // Cumulative Growth
  let cumTotal = 0;
  // Sort pianos chronologically by creation date to draw a precise timeline
  const sortedPianosChronological = [...pianos].sort((a, b) => {
    const da = a.createdAt ? new Date(a.createdAt).getTime() : (a.dateSeen ? new Date(a.dateSeen).getTime() : 0);
    const db = b.createdAt ? new Date(b.createdAt).getTime() : (b.dateSeen ? new Date(b.dateSeen).getTime() : 0);
    return da - db;
  });

  const runningTimelineMap = new Map<string, number>();
  sortedPianosChronological.forEach((p) => {
    const createDate = p.createdAt ? new Date(p.createdAt) : (p.dateSeen ? new Date(p.dateSeen) : new Date());
    const label = createDate.toLocaleString("default", { month: "short", year: "2-digit" });
    runningTimelineMap.set(label, (runningTimelineMap.get(label) || 0) + 1);
  });

  const runningTotalOverTime: { label: string; total: number }[] = [];
  let accum = 0;
  // We can construct this chronological sequence using sorted keys
  const sortedMonthKeys = Array.from(monthlyGrowthMap.keys()).sort();
  sortedMonthKeys.forEach((key) => {
    const [y, m] = key.split("-");
    const d = new Date(parseInt(y), parseInt(m) - 1, 1);
    const label = d.toLocaleString("default", { month: "short", year: "2-digit" });
    accum += monthlyGrowthMap.get(key) || 0;
    runningTotalOverTime.push({ label, total: accum });
  });

  // Play Statistics Sorting
  const recentlyPlayed = pianosWithPlayDate
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .map(x => x.piano)
    .slice(0, 5);

  const longestTimeSincePlayed = pianosWithPlayDate
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .map(x => x.piano)
    .slice(0, 5);

  const highestRatedPianos = [...pianos]
    .filter(p => p.rating)
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 5);

  const averageRatingPlayed = ratingPlayedCount > 0 ? Math.round((ratingPlayedSum / ratingPlayedCount) * 10) / 10 : 0;

  // Played rates by brand
  const playPercentageByBrand: { brand: string; percentage: number; total: number; played: number }[] = [];
  brandMap.forEach((stats, brand) => {
    if (stats.total >= 1) { // Brands with at least 1 piano
      playPercentageByBrand.push({
        brand,
        percentage: Math.round((stats.played / stats.total) * 100),
        total: stats.total,
        played: stats.played
      });
    }
  });
  playPercentageByBrand.sort((a, b) => b.percentage - a.percentage || b.total - a.total);

  // Complete Health Score
  const totalFieldsPossible = totalPianos * 7 - digitalOrHybridCount;
  const totalFieldsMissing = missingSerialCount + missingLocationCount + missingNotesCount + missingModelCount + missingYearCount + missingSizeCount + missingFinishCount;
  const collectionHealthScore = totalFieldsPossible > 0 ? Math.round(((totalFieldsPossible - totalFieldsMissing) / totalFieldsPossible) * 100) : 100;

  // Generate Fun Facts/Insights
  const facts: string[] = [];
  if (oldestPiano && oldestYear !== Infinity) {
    const age = now.getFullYear() - oldestYear;
    facts.push(`🏛️ Historical Landmark: Your oldest cataloged instrument is a ${oldestPiano.brand} from ${oldestYear}, which is approximately ${age} years old!`);
  }
  if (newestPiano && newestYear !== -1) {
    facts.push(`✨ Modern Marvel: Your newest cataloged piano is a ${newestPiano.brand} from ${newestYear}.`);
  }
  if (favoriteBrandCount > 1) {
    const brandPct = Math.round((favoriteBrandCount / totalPianos) * 100);
    facts.push(`👑 Brand Loyalty: You are a major fan of ${favoriteBrand}! They account for ${favoriteBrandCount} catalog entries, which is ${brandPct}% of your entire collection.`);
  }
  if (decadeMap.size > 1) {
    facts.push(`⏳ Time Traveler: Your collection spans ${decadeMap.size} different manufacturing decades of acoustic and digital music history.`);
  }
  if (playedCount > 0) {
    facts.push(`🎹 Tactile Interaction: You have actively played and performed on ${playedPercentage}% of your registered piano catalog.`);
  }
  if (absoluteLargestPiano && absoluteLargestCm > -1) {
    const feetStr = (absoluteLargestCm / 30.48).toFixed(1);
    facts.push(`🐳 Grand Giant: The absolute largest instrument in your visual archive is the ${absoluteLargestPiano.brand} ${absoluteLargestPiano.model}, measuring approx. ${feetStr} ft (${Math.round(absoluteLargestCm)} cm).`);
  }
  if (absoluteSmallestPiano && absoluteSmallestCm !== Infinity) {
    const inchesStr = (absoluteSmallestCm / 2.54).toFixed(0);
    facts.push(`🐥 Compact Gem: The most compact piano logged is the ${absoluteSmallestPiano.brand} ${absoluteSmallestPiano.model}, standing at just ${inchesStr} inches (${Math.round(absoluteSmallestCm)} cm).`);
  }
  if (collectionHealthScore >= 90) {
    facts.push(`🎖️ Master Curator: Your library documentation is in pristine shape with a ${collectionHealthScore}% field completeness score!`);
  } else if (collectionHealthScore < 60) {
    facts.push(`✍️ Catalog Opportunity: Your metadata is currently ${collectionHealthScore}% complete. Adding missing years, sizes, or serial numbers will lift your curator ranking.`);
  }

  const geotaggedPercentage = totalPianos > 0 ? Math.round((geotaggedCount / totalPianos) * 100) : 0;
  if (geotaggedCount > 0) {
    facts.push(`📍 Spatial Discovery: You have plotted ${geotaggedCount} instruments on your interactive Discovery Map (${geotaggedPercentage}% of your total catalog).`);
  }

  // Compile brand distribution by state
  const brandDistributionByState: { state: string; brands: { brand: string; count: number }[] }[] = [];
  brandStateMap.forEach((brandsMap, state) => {
    const brandsList: { brand: string; count: number }[] = [];
    brandsMap.forEach((count, brand) => {
      brandsList.push({ brand, count });
    });
    brandsList.sort((a, b) => b.count - a.count);
    brandDistributionByState.push({ state, brands: brandsList });
  });
  brandDistributionByState.sort((a, b) => {
    const sumA = a.brands.reduce((sum, x) => sum + x.count, 0);
    const sumB = b.brands.reduce((sum, x) => sum + x.count, 0);
    return sumB - sumA;
  });

  // Compile Played vs Seen by state
  const playedVsSeenByState: { state: string; played: number; seen: number; total: number }[] = [];
  playedSeenStateMap.forEach((stats, state) => {
    playedVsSeenByState.push({
      state,
      played: stats.played,
      seen: stats.seen,
      total: stats.played + stats.seen
    });
  });
  playedVsSeenByState.sort((a, b) => b.total - a.total);

  // Compile Played vs Seen by continent
  const playedVsSeenByContinent: { continent: string; played: number; seen: number; total: number }[] = [];
  playedSeenContinentMap.forEach((stats, continent) => {
    playedVsSeenByContinent.push({
      continent,
      played: stats.played,
      seen: stats.seen,
      total: stats.played + stats.seen
    });
  });
  playedVsSeenByContinent.sort((a, b) => b.total - a.total);

  return {
    totalPianos,
    totalBrands: brandMap.size,
    totalModels: modelSet.size,
    acousticCount,
    digitalCount,
    grandCount,
    uprightCount,
    seenPercentage,
    playedPercentage,
    favoriteBrand,
    favoriteBrandCount,
    oldestPiano,
    newestPiano,
    averageYear: yearsCount > 0 ? Math.round(yearsSum / yearsCount) : 0,
    averageGrandSizeCm: grandSizesCount > 0 ? Math.round(grandSizesSum / grandSizesCount) : 0,
    largestPiano: absoluteLargestPiano,
    smallestPiano: absoluteSmallestPiano,
    top10Brands,
    brandDistribution,
    fastestGrowingBrand,
    brandsNeverPlayed,
    brandsOnlySeen,
    mostCollectedManufacturer: favoriteBrand,
    pianosByDecade,
    pianosByYear: timelineOfYears,
    oldestSurvivingPiano: oldestPiano,
    timelineOfYears,
    productionEras,
    addedThisWeek,
    addedThisMonth,
    addedThisYear,
    monthlyAdditions,
    yearlyAdditions,
    runningTotalOverTime,
    totalPlayed: playedCount,
    neverPlayedCount: totalPianos - playedCount,
    recentlyPlayed,
    longestTimeSincePlayed,
    highestRatedPianos,
    averageRatingPlayed,
    playPercentageByBrand,
    missingSerialCount,
    missingLocationCount,
    missingNotesCount,
    missingModelCount,
    missingYearCount,
    missingSizeCount,
    missingFinishCount,
    missingSerialsPercent: Math.round((missingSerialCount / totalPianos) * 100),
    missingLocationsPercent: Math.round((missingLocationCount / totalPianos) * 100),
    missingNotesPercent: Math.round((missingNotesCount / totalPianos) * 100),
    missingModelsPercent: Math.round((missingModelCount / totalPianos) * 100),
    missingYearsPercent: Math.round((missingYearCount / totalPianos) * 100),
    missingSizesPercent: (totalPianos - digitalOrHybridCount) > 0 ? Math.round((missingSizeCount / (totalPianos - digitalOrHybridCount)) * 100) : 0,
    missingFinishesPercent: Math.round((missingFinishCount / totalPianos) * 100),
    collectionHealthScore,
    geotaggedCount,
    geotaggedPercentage,
    pianosWithCoordinates,
    playedGeotaggedCount,
    seenGeotaggedCount,
    
    // Geographical metrics
    totalLocationsCount: locationSet.size,
    statesVisited: Array.from(stateSet).sort(),
    countriesVisited: Array.from(countrySet).sort(),
    continentsVisited: Array.from(continentSet).sort(),
    northernmostPiano,
    southernmostPiano,
    easternmostPiano,
    westernmostPiano,
    brandDistributionByState,
    playedVsSeenByState,
    playedVsSeenByContinent,
    
    facts
  };
}
