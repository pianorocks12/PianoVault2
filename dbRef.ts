/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { 
  RefManufacturer, 
  RefModel, 
  RefSerialNumber, 
  PianoType, 
  ImportResult 
} from "./dbRefTypes";
import { generateUUID } from "./db";
import { SEED_MANUFACTURERS } from "./refBrands";
import { SEED_MODELS } from "./refModels";
import { SEED_SERIAL_NUMBERS } from "./refSerials";
import { SEED_PRICES } from "./refPrices";

const DB_NAME = "PianoReferenceDB";
const DB_VERSION = 3;

const STORE_MANUFACTURERS = "manufacturers";
const STORE_MODELS = "models";
const STORE_SERIAL_NUMBERS = "serialNumbers";

export function openRefDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => {
      reject(new Error("Failed to open PianoReferenceDB"));
    };

    request.onsuccess = (event) => {
      resolve((event.target as IDBOpenDBRequest).result);
    };

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      
      // Clean start for the static reference database to avoid index/schema mismatch
      if (db.objectStoreNames.contains(STORE_MANUFACTURERS)) {
        db.deleteObjectStore(STORE_MANUFACTURERS);
      }
      if (db.objectStoreNames.contains(STORE_MODELS)) {
        db.deleteObjectStore(STORE_MODELS);
      }
      if (db.objectStoreNames.contains(STORE_SERIAL_NUMBERS)) {
        db.deleteObjectStore(STORE_SERIAL_NUMBERS);
      }

      // 1. Manufacturers Store
      db.createObjectStore(STORE_MANUFACTURERS, { keyPath: "brand" });

      // 2. Models Store
      const modelStore = db.createObjectStore(STORE_MODELS, { keyPath: "id" });
      modelStore.createIndex("brand", "brand", { unique: false });
      modelStore.createIndex("modelName", "modelName", { unique: false });
      modelStore.createIndex("pianoType", "pianoType", { unique: false });
      modelStore.createIndex("brand_model", ["brand", "modelName"], { unique: false });

      // 3. Serial Numbers Store
      const serialStore = db.createObjectStore(STORE_SERIAL_NUMBERS, { keyPath: "id" });
      serialStore.createIndex("brand", "brand", { unique: false });
      serialStore.createIndex("year", "year", { unique: false });
      serialStore.createIndex("brand_year", ["brand", "year"], { unique: false });
    };
  });
}

// ==========================================
// SEED DATA & INITIALIZATION
// ==========================================



// Seed arrays imported from refBrands, refModels, refSerials


export async function checkAndSeedRefDatabase(force = false): Promise<void> {
  const db = await openRefDB();
  
  if (!force) {
    // Count existing manufacturers to determine if seeding is required
    const mCount = await new Promise<number>((resolve) => {
      const transaction = db.transaction(STORE_MANUFACTURERS, "readonly");
      const store = transaction.objectStore(STORE_MANUFACTURERS);
      const request = store.count();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(0);
    });

    if (mCount > 0) return; // DB already populated or seeded
  }

  // Perform seeding transactionally
  const tx = db.transaction([STORE_MANUFACTURERS, STORE_MODELS, STORE_SERIAL_NUMBERS], "readwrite");
  const mStore = tx.objectStore(STORE_MANUFACTURERS);
  const modelStore = tx.objectStore(STORE_MODELS);
  const serialStore = tx.objectStore(STORE_SERIAL_NUMBERS);

  if (force) {
    mStore.clear();
    modelStore.clear();
    serialStore.clear();
  }

  for (const m of SEED_MANUFACTURERS) {
    mStore.put(m);
  }

  // Build a lookup map of prices by model ID or by brand + model name
  const priceMap = new Map<string, typeof SEED_PRICES[0]>();
  for (const p of SEED_PRICES) {
    if (p.modelId) {
      priceMap.set(p.modelId, p);
    }
    // Also support fallback lookup by brand::modelName
    const key = `${p.brand.toLowerCase()}::${p.modelName.toLowerCase()}`;
    priceMap.set(key, p);
  }

  for (const model of SEED_MODELS) {
    // Clone or directly assign to avoid mutating the static seed if it gets re-run,
    // though mutation is fine here.
    const priceInfo = priceMap.get(model.id) || priceMap.get(`${model.brand.toLowerCase()}::${model.modelName.toLowerCase()}`);
    if (priceInfo) {
      model.estimatedPriceMin = priceInfo.estimatedPriceMin;
      model.estimatedPriceMax = priceInfo.estimatedPriceMax;
      model.priceYear = priceInfo.priceYear;
    }
    modelStore.put(model);
  }
  for (const serial of SEED_SERIAL_NUMBERS) {
    serialStore.put(serial);
  }

  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => {
      console.log("Offline Piano Reference Database seeded successfully!");
      resolve();
    };
    tx.onerror = () => {
      reject(new Error("Seeding reference database failed."));
    };
  });
}

// ==========================================
// QUERY ENGINE & SEARCH INDEXING APIs
// ==========================================

export async function getManufacturers(): Promise<RefManufacturer[]> {
  const db = await openRefDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MANUFACTURERS, "readonly");
    const store = tx.objectStore(STORE_MANUFACTURERS);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result as RefManufacturer[]);
    req.onerror = () => reject(req.error);
  });
}

export async function getModels(brand?: string): Promise<RefModel[]> {
  const db = await openRefDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MODELS, "readonly");
    const store = tx.objectStore(STORE_MODELS);
    
    if (brand) {
      const index = store.index("brand");
      const req = index.getAll(brand);
      req.onsuccess = () => resolve(req.result as RefModel[]);
      req.onerror = () => reject(req.error);
    } else {
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result as RefModel[]);
      req.onerror = () => reject(req.error);
    }
  });
}

export async function getSerialNumbers(brand?: string): Promise<RefSerialNumber[]> {
  const db = await openRefDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SERIAL_NUMBERS, "readonly");
    const store = tx.objectStore(STORE_SERIAL_NUMBERS);
    
    if (brand) {
      const index = store.index("brand");
      const req = index.getAll(brand);
      
      const normalizedBrand = brand.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const isRitmuller = normalizedBrand.startsWith("ritm");
      
      if (isRitmuller) {
        const prReq = index.getAll("Pearl River");
        
        let reqDone = false;
        let prReqDone = false;
        let list1: RefSerialNumber[] = [];
        let list2: RefSerialNumber[] = [];
        
        const checkDone = () => {
          if (reqDone && prReqDone) {
            const modernPR = list2
              .filter(s => s.year >= 1997)
              .map(s => ({ ...s, brand }));
            const combined = [...list1, ...modernPR];
            combined.sort((a, b) => a.year - b.year);
            resolve(combined);
          }
        };
        
        req.onsuccess = () => {
          list1 = req.result as RefSerialNumber[];
          reqDone = true;
          checkDone();
        };
        req.onerror = () => reject(req.error);
        
        prReq.onsuccess = () => {
          list2 = prReq.result as RefSerialNumber[];
          prReqDone = true;
          checkDone();
        };
        prReq.onerror = () => reject(prReq.error);
      } else {
        req.onsuccess = () => {
          const list = req.result as RefSerialNumber[];
          // Sort chronologically
          list.sort((a, b) => a.year - b.year);
          resolve(list);
        };
        req.onerror = () => reject(req.error);
      }
    } else {
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result as RefSerialNumber[]);
      req.onerror = () => reject(req.error);
    }
  });
}

/**
 * Searches across brand, modelName, and pianoType in an offline-optimized way.
 */
export async function searchReference(query: string, pianoTypeFilter?: string): Promise<{
  manufacturers: RefManufacturer[];
  models: RefModel[];
}> {
  const normalizedQuery = query.trim().toLowerCase();
  const allManufacturers = await getManufacturers();
  const allModels = await getModels();

  let matchedManufacturers: RefManufacturer[] = [];
  let matchedModels: RefModel[] = [];

  if (!normalizedQuery && !pianoTypeFilter) {
    return { manufacturers: allManufacturers, models: allModels };
  }

  // Filter Manufacturers
  if (normalizedQuery) {
    matchedManufacturers = allManufacturers.filter(m => 
      m.brand.toLowerCase().includes(normalizedQuery) ||
      (m.country && m.country.toLowerCase().includes(normalizedQuery)) ||
      (m.notes && m.notes.toLowerCase().includes(normalizedQuery))
    );
  } else {
    matchedManufacturers = allManufacturers;
  }

  // Filter Models
  matchedModels = allModels.filter(model => {
    // Check type filter first
    if (pianoTypeFilter) {
      const filterNorm = pianoTypeFilter.toLowerCase();
      const modelTypeNorm = (model.pianoType || "").toLowerCase();
      if (filterNorm.includes("digital") || filterNorm.includes("electric")) {
        if (!modelTypeNorm.includes("digital") && !modelTypeNorm.includes("electric") && !modelTypeNorm.includes("hybrid")) {
          return false;
        }
      } else if (model.pianoType !== pianoTypeFilter) {
        return false;
      }
    }
    // Check search query
    if (!normalizedQuery) return true;

    return (
      model.modelName.toLowerCase().includes(normalizedQuery) ||
      model.brand.toLowerCase().includes(normalizedQuery) ||
      (model.notes && model.notes.toLowerCase().includes(normalizedQuery))
    );
  });

  return {
    manufacturers: matchedManufacturers,
    models: matchedModels
  };
}

export interface ParsedAlphanumericSerial {
  numericValue: number;
  letterPart: string;
}

export function parseAlphanumericSerial(serial: string | number | undefined | null): ParsedAlphanumericSerial | null {
  if (serial === undefined || serial === null) return null;
  const str = String(serial).trim();
  if (!str) return null;

  // Extract digits
  const digitsOnly = str.replace(/\D/g, "");
  const numericValue = parseInt(digitsOnly, 10);
  if (isNaN(numericValue)) return null;

  // Extract letters (case-insensitive)
  const letterPart = str.replace(/\d/g, "").toLowerCase().trim();

  return { numericValue, letterPart };
}

function getModelEraYears(modelHint: string): { start: number; end: number } | null {
  const norm = modelHint.toLowerCase();
  if (norm.includes("fp-90x") || norm.includes("fp-60x") || norm.includes("fp-30x")) {
    return { start: 2021, end: 2030 };
  }
  if (norm.includes("fp-90") || norm.includes("fp-60") || norm.includes("fp-30")) {
    return { start: 2016, end: 2020 };
  }
  if (norm.includes("lx-9") || norm.includes("lx-6") || norm.includes("lx-5")) {
    return { start: 2024, end: 2030 };
  }
  if (norm.includes("lx708") || norm.includes("lx706") || norm.includes("lx705")) {
    return { start: 2018, end: 2023 };
  }
  if (norm.includes("lx-17") || norm.includes("lx-7")) {
    return { start: 2015, end: 2018 };
  }
  if (norm.includes("hp704") || norm.includes("hp702")) {
    return { start: 2019, end: 2030 };
  }
  if (norm.includes("hp605") || norm.includes("hp603") || norm.includes("hp601")) {
    return { start: 2015, end: 2019 };
  }
  if (norm.includes("hp508") || norm.includes("hp506") || norm.includes("hp504") || norm.includes("hp507")) {
    return { start: 2014, end: 2015 };
  }
  if (norm.includes("gp-9") || norm.includes("gp-6") || norm.includes("gp-3")) {
    return { start: 2023, end: 2030 };
  }
  if (norm.includes("gp609") || norm.includes("gp607")) {
    return { start: 2017, end: 2022 };
  }
  if (norm.includes("dp603")) {
    return { start: 2016, end: 2022 };
  }
  if (norm.includes("dp90")) {
    return { start: 2012, end: 2016 };
  }
  if (norm.includes("kf-10") || norm.includes("kiyola")) {
    return { start: 2015, end: 2030 };
  }
  if (norm.includes("rp701") || norm.includes("rp107") || norm.includes("f701") || norm.includes("f107")) {
    return { start: 2020, end: 2030 };
  }
  if (norm.includes("rp501r") || norm.includes("rp401r") || norm.includes("f-140r") || norm.includes("f-130r")) {
    return { start: 2014, end: 2020 };
  }
  if (norm.includes("rd-2000") || norm.includes("rd-88") || norm.includes("rd-08")) {
    return { start: 2017, end: 2030 };
  }
  if (norm.includes("v-piano")) {
    return { start: 2009, end: 2015 };
  }
  if (norm.includes("fp-10")) {
    return { start: 2019, end: 2030 };
  }
  if (norm.includes("legacy") || norm.includes("pre-2000")) {
    return { start: 1972, end: 1999 };
  }
  return null;
}

/**
 * Decodes/estimates manufacture year based on alphanumeric/numeric serial number.
 * Finds the nearest bounding year for a given manufacturer, matching letter prefixes/suffixes.
 */
export async function lookupSerialNumber(brand: string, serialInput: string | number, modelHint?: string): Promise<{
  exactMatch?: RefSerialNumber;
  possibleYearRange?: string;
  matchedBrand: string;
  serialValue: number;
  searchedSerial: string;
  allSerialsForBrand: RefSerialNumber[];
} | null> {
  if (brand.toLowerCase() === "roland") {
    const str = String(serialInput).trim().toUpperCase();
    
    // 1. Normalize long barcodes (Take last 7 or 8 chars)
    // Roland barcodes usually end in the serial. 
    // If it's 16 digits, the last 7 are usually the alphanumeric serial.
    const cleanSerial = str.length > 10 ? str.slice(-7) : str;

    let monthIndex = -1;
    let unitNumber = 0;

    // FORMAT A: Two Letters + 5 Digits (e.g., ZA12345)
    const matchA = cleanSerial.match(/^([A-Z])([A-Z])(\d)(\d{4})/);
    
    // FORMAT B: One Letter + 6 Digits (e.g., Z123456) - Common on HP504
    const matchB = cleanSerial.match(/^([A-Z])(\d)(\d{5})/);

    if (matchA) {
      const letterDate = matchA[2]; // 2nd letter is the date code
      const digitDate = parseInt(matchA[3], 10);
      monthIndex = ((letterDate.charCodeAt(0) - 65) * 10) + digitDate;
      unitNumber = parseInt(matchA[4], 10);
    } else if (matchB) {
      const letterDate = matchB[1]; // 1st letter is the date code
      const digitDate = parseInt(matchB[2], 10);
      monthIndex = ((letterDate.charCodeAt(0) - 65) * 10) + digitDate;
      unitNumber = parseInt(matchB[3], 10);
    }

    if (monthIndex !== -1) {
      const cycles = [
        { start: new Date(1989, 2), label: "Cycle 1" },
        { start: new Date(2010, 10), label: "Cycle 2" }
      ];

      const results = cycles.map(c => {
        const d = new Date(c.start);
        d.setMonth(d.getMonth() + monthIndex);
        return { year: d.getFullYear(), month: d.toLocaleString('default', { month: 'long' }) };
      });

      // Smart-Pick Cycle based on Model Hint
      let finalDate = results[1]; // Default to modern
      if (modelHint) {
        const era = getModelEraYears(modelHint);
        if (era) {
          // Find which result falls into the known era of that piano
          const match = results.find(r => r.year >= era.start && r.year <= era.end);
          if (match) finalDate = match;
        }
      }

      return {
        matchedBrand: "Roland",
        serialValue: unitNumber,
        searchedSerial: str,
        allSerialsForBrand: [],
        possibleYearRange: `Manufactured in ${finalDate.month} ${finalDate.year}`,
        exactMatch: {
          id: "roland-decoded",
          brand: "Roland",
          year: finalDate.year,
          startingSerial: cleanSerial,
          endingSerial: finalDate.month
        } as any
      };
    }

    // Fallback: Simple 2-Letter Date Code Match (e.g., "JE", "AL")
    const matchSimple = cleanSerial.match(/^([A-Z]{2})/);
    if (matchSimple) {
      const letters = matchSimple[1];
      const yearChar = letters[0];
      const monthChar = letters[1];

      const yearMap: Record<string, number[]> = {
        'A': [1989, 2015], 'B': [1990, 2016], 'C': [1991, 2017], 'D': [1992, 2018],
        'E': [1993, 2019], 'F': [1994, 2020], 'G': [1995, 2021], 'H': [1996, 2022],
        'I': [1997, 2023], 'J': [1998, 2024], 'K': [1999, 2025], 'L': [2000, 2026],
        'M': [2001], 'N': [2002], 'O': [2003], 'P': [2004], 'Q': [2005], 'R': [2006],
        'S': [2007], 'T': [2008], 'U': [2009], 'V': [2010], 'W': [2011], 'X': [2012],
        'Y': [2013], 'Z': [2014]
      };

      const monthMap: Record<string, string> = {
        'A': "January", 'B': "February", 'C': "March", 'D': "April", 'E': "May", 'F': "June",
        'G': "July", 'H': "August", 'I': "September", 'J': "October", 'K': "November", 'L': "December"
      };

      let possibleYears = yearMap[yearChar] || [];
      let exactYear = possibleYears[possibleYears.length - 1]; // Default to latest

      if (possibleYears.length > 1 && modelHint) {
        const era = getModelEraYears(modelHint);
        if (era) {
          const filtered = possibleYears.filter(y => y >= era.start && y <= era.end);
          if (filtered.length > 0) {
            possibleYears = filtered;
            exactYear = filtered[0]; // Use first matching year within era
          }
        }
      }

      const monthName = monthMap[monthChar];

      if (possibleYears.length > 0 && monthName) {
        const yearsStr = possibleYears.join(" or ");
        return {
          matchedBrand: "Roland",
          serialValue: 0,
          searchedSerial: str,
          allSerialsForBrand: [],
          possibleYearRange: `Manufactured in ${monthName} of ${yearsStr} (Prefix: ${letters})`,
          exactMatch: {
            id: "roland-decoded",
            brand: "Roland",
            year: exactYear,
            startingSerial: letters,
            endingSerial: monthName
          } as any
        };
      }
    }

    // 2. 6-digit numeric check fallback
    const digitsOnly = str.replace(/\D/g, "");
    const numericValue = parseInt(digitsOnly, 10);
    if (!isNaN(numericValue) && numericValue >= 100000 && numericValue <= 999999) {
      let year = 1972;
      if (numericValue < 150000) year = 1972;
      else if (numericValue < 200000) year = 1973;
      else if (numericValue < 250000) year = 1974;
      else if (numericValue < 300000) year = 1975;
      else if (numericValue < 350000) year = 1976;
      else if (numericValue < 400000) year = 1977;
      else if (numericValue < 450000) year = 1978;
      else if (numericValue < 500000) year = 1979;
      else if (numericValue < 550000) year = 1980;
      else if (numericValue < 600000) year = 1981;
      else if (numericValue < 650000) year = 1982;
      else if (numericValue < 700000) year = 1983;
      else if (numericValue < 750000) year = 1984;
      else if (numericValue < 800000) year = 1985;
      else if (numericValue < 850000) year = 1986;
      else if (numericValue < 900000) year = 1987;
      else year = 1988;

      return {
        matchedBrand: "Roland",
        serialValue: numericValue,
        searchedSerial: str,
        allSerialsForBrand: [],
        possibleYearRange: `Manufactured in ${year} (Sequential Pre-1989 Format)`,
        exactMatch: {
          id: "roland-decoded-numeric",
          brand: "Roland",
          year: year,
          startingSerial: String(numericValue)
        } as any
      };
    }

    // Default if unable to parse
    return {
      matchedBrand: "Roland",
      serialValue: 0,
      searchedSerial: str,
      allSerialsForBrand: [],
      possibleYearRange: "Could not decode Roland serial number. Modern format requires an alphanumeric code (e.g. 'ZA12345'), transition format requires a single-letter alphanumeric code (e.g. 'Z123456'), or legacy format requires a 6-digit number."
    };
  }

  const parsedInput = parseAlphanumericSerial(serialInput);
  if (!parsedInput) return null;

  const serials = await getSerialNumbers(brand);
  if (serials.length === 0) {
    return {
      matchedBrand: brand,
      serialValue: parsedInput.numericValue,
      searchedSerial: String(serialInput),
      allSerialsForBrand: [],
      possibleYearRange: "No reference records found for this brand."
    };
  }

  // Attempt to find bounding record: startingSerial <= serialNum <= endingSerial
  let exactMatch: RefSerialNumber | undefined = undefined;

  for (const s of serials) {
    const parsedStart = parseAlphanumericSerial(s.startingSerial);
    const parsedEnd = s.endingSerial ? parseAlphanumericSerial(s.endingSerial) : null;
    
    if (!parsedStart) continue;

    const hasEnding = parsedEnd !== null;
    const withinRange = parsedInput.numericValue >= parsedStart.numericValue && 
      (!hasEnding || parsedInput.numericValue <= parsedEnd!.numericValue);

    if (withinRange) {
      // Now check if letter parts match.
      const startLetter = parsedStart.letterPart;
      const endLetter = parsedEnd ? parsedEnd.letterPart : "";
      const userLetter = parsedInput.letterPart;

      let letterMatch = false;
      if (userLetter) {
        letterMatch = (startLetter === userLetter || endLetter === userLetter);
      } else {
        letterMatch = (startLetter === "" && endLetter === "");
      }

      if (letterMatch) {
        exactMatch = s;
        break;
      }
    }
  }

  // If no direct bounded box, find where it sits in the chronological list
  let rangeExplanation = "";
  if (!exactMatch) {
    const userLetter = parsedInput.letterPart;
    const relevantSerials = serials.filter(s => {
      const parsedStart = parseAlphanumericSerial(s.startingSerial);
      const parsedEnd = s.endingSerial ? parseAlphanumericSerial(s.endingSerial) : null;
      if (!parsedStart) return false;
      const startLetter = parsedStart.letterPart;
      const endLetter = parsedEnd ? parsedEnd.letterPart : "";
      if (userLetter) {
        return (startLetter === userLetter || endLetter === userLetter);
      } else {
        return (startLetter === "" && endLetter === "");
      }
    });

    const activeSerials = relevantSerials.length > 0 ? relevantSerials : serials;
    const sorted = [...activeSerials].sort((a, b) => {
      const pA = parseAlphanumericSerial(a.startingSerial);
      const pB = parseAlphanumericSerial(b.startingSerial);
      return (pA?.numericValue || 0) - (pB?.numericValue || 0);
    });
    
    const firstStart = sorted.length > 0 ? parseAlphanumericSerial(sorted[0].startingSerial) : null;
    const lastStart = sorted.length > 0 ? parseAlphanumericSerial(sorted[sorted.length - 1].startingSerial) : null;

    if (sorted.length > 0 && firstStart && parsedInput.numericValue < firstStart.numericValue) {
      rangeExplanation = `Before ${sorted[0].year} (Serials started at ${sorted[0].startingSerial})`;
    } else if (sorted.length > 0 && lastStart && parsedInput.numericValue > lastStart.numericValue) {
      rangeExplanation = `After ${sorted[sorted.length - 1].year} (Latest tracked start: ${sorted[sorted.length - 1].startingSerial})`;
    } else if (sorted.length > 1) {
      // Find the closest year it is larger than
      for (let i = 0; i < sorted.length - 1; i++) {
        const current = sorted[i];
        const next = sorted[i + 1];
        const pCurrent = parseAlphanumericSerial(current.startingSerial);
        const pNext = parseAlphanumericSerial(next.startingSerial);
        if (pCurrent && pNext && parsedInput.numericValue >= pCurrent.numericValue && parsedInput.numericValue < pNext.numericValue) {
          rangeExplanation = `Between ${current.year} and ${next.year}`;
          break;
        }
      }
    }

    if (!rangeExplanation) {
      rangeExplanation = "No matching range sits in this manufacturer's serial registry.";
    }
  } else {
    rangeExplanation = `Manufactured in ${exactMatch.year} (Serial starting: ${exactMatch.startingSerial}${exactMatch.endingSerial ? `, ending: ${exactMatch.endingSerial}` : ""})`;
  }

  return {
    exactMatch,
    possibleYearRange: rangeExplanation,
    matchedBrand: brand,
    serialValue: parsedInput.numericValue,
    searchedSerial: String(serialInput),
    allSerialsForBrand: serials
  };
}

// ==========================================
// FLEXIBLE MULTI-FORMAT DATA IMPORT SYSTEM
// ==========================================

export async function importReferenceLibrary(
  manufacturersRaw: any[],
  modelsRaw: any[],
  serialsRaw: any[]
): Promise<ImportResult> {
  const db = await openRefDB();
  const result: ImportResult = {
    success: true,
    insertedManufacturers: 0,
    insertedModels: 0,
    insertedSerialNumbers: 0,
    errors: [],
    warnings: []
  };

  const tx = db.transaction([STORE_MANUFACTURERS, STORE_MODELS, STORE_SERIAL_NUMBERS], "readwrite");
  const mStore = tx.objectStore(STORE_MANUFACTURERS);
  const modelStore = tx.objectStore(STORE_MODELS);
  const serialStore = tx.objectStore(STORE_SERIAL_NUMBERS);

  // 1. IMPORT MANUFACTURERS
  const existingManufacturers = new Set<string>();
  await new Promise<void>((resolve) => {
    const req = mStore.getAllKeys();
    req.onsuccess = () => {
      (req.result as string[]).forEach(k => existingManufacturers.add(k.trim().toLowerCase()));
      resolve();
    };
  });

  for (const m of manufacturersRaw) {
    if (!m.brand || typeof m.brand !== "string" || !m.brand.trim()) {
      result.warnings.push("Skipped invalid manufacturer record: missing brand name.");
      continue;
    }
    const brandTrim = m.brand.trim();
    const brandKey = brandTrim.toLowerCase();

    // Prevent duplicates
    if (existingManufacturers.has(brandKey)) {
      result.warnings.push(`Skipped duplicate manufacturer: "${brandTrim}" already exists in reference database.`);
      continue;
    }

    const manufacturerRecord: RefManufacturer = {
      brand: brandTrim,
      country: m.country ? String(m.country).trim() : undefined,
      foundedYear: m.foundedYear ? parseInt(String(m.foundedYear), 10) : undefined,
      notes: m.notes ? String(m.notes).trim() : undefined
    };

    mStore.put(manufacturerRecord);
    existingManufacturers.add(brandKey);
    result.insertedManufacturers++;
  }

  // 2. IMPORT MODELS
  // Fetch existing models for duplication validation
  const existingModelCombos = new Set<string>();
  await new Promise<void>((resolve) => {
    const req = modelStore.getAll();
    req.onsuccess = () => {
      (req.result as RefModel[]).forEach(item => {
        existingModelCombos.add(`${item.brand.trim().toLowerCase()}::${item.modelName.trim().toLowerCase()}`);
      });
      resolve();
    };
  });

  for (const item of modelsRaw) {
    if (!item.brand || !item.modelName) {
      result.warnings.push("Skipped invalid model record: missing brand or model designation.");
      continue;
    }
    const brand = String(item.brand).trim();
    const modelName = String(item.modelName).trim();
    const comboKey = `${brand.toLowerCase()}::${modelName.toLowerCase()}`;

    // Validate duplicates
    if (existingModelCombos.has(comboKey)) {
      result.warnings.push(`Skipped duplicate model: "${brand} - ${modelName}" already exists.`);
      continue;
    }

    // Validate type
    let pType: PianoType = "Other";
    const typeIn = String(item.pianoType || item.type).trim().toLowerCase();
    if (typeIn.includes("digital") || typeIn.includes("electric")) pType = "Digital Piano";
    else if (typeIn.includes("grand")) pType = "Grand";
    else if (typeIn.includes("upright")) pType = "Upright";
    else if (typeIn.includes("console")) pType = "Console";
    else if (typeIn.includes("spinet")) pType = "Spinet";

    const modelRecord: RefModel = {
      id: item.id || generateUUID(),
      brand,
      modelName,
      pianoType: pType,
      grandLengthInches: item.grandLengthInches ? parseFloat(String(item.grandLengthInches)) : undefined,
      grandLengthCm: item.grandLengthCm ? parseFloat(String(item.grandLengthCm)) : undefined,
      uprightHeightInches: item.uprightHeightInches ? parseFloat(String(item.uprightHeightInches)) : undefined,
      uprightHeightCm: item.uprightHeightCm ? parseFloat(String(item.uprightHeightCm)) : undefined,
      notes: item.notes ? String(item.notes).trim() : undefined,
      estimatedPriceMin: item.estimatedPriceMin ? parseFloat(String(item.estimatedPriceMin)) : (item.priceMin ? parseFloat(String(item.priceMin)) : undefined),
      estimatedPriceMax: item.estimatedPriceMax ? parseFloat(String(item.estimatedPriceMax)) : (item.priceMax ? parseFloat(String(item.priceMax)) : undefined),
      priceYear: item.priceYear ? parseInt(String(item.priceYear), 10) : (item.year ? parseInt(String(item.year), 10) : undefined),
      attributes: item.attributes || (item.specs ? { specs: item.specs } : undefined)
    };

    modelStore.put(modelRecord);
    existingModelCombos.add(comboKey);
    result.insertedModels++;
  }

  // 3. IMPORT SERIAL NUMBERS
  const existingSerialCombos = new Set<string>();
  await new Promise<void>((resolve) => {
    const req = serialStore.getAll();
    req.onsuccess = () => {
      (req.result as RefSerialNumber[]).forEach(item => {
        existingSerialCombos.add(`${item.brand.trim().toLowerCase()}::${item.year}`);
      });
      resolve();
    };
  });

  for (const s of serialsRaw) {
    if (!s.brand || s.year === undefined || s.startingSerial === undefined) {
      result.warnings.push("Skipped invalid serial record: missing brand, year, or starting serial value.");
      continue;
    }

    const brand = String(s.brand).trim();
    const year = parseInt(String(s.year), 10);
    
    const rawStart = String(s.startingSerial).trim();
    const startingSerial = /^\d+$/.test(rawStart) ? parseInt(rawStart, 10) : rawStart;

    const rawEnd = s.endingSerial ? String(s.endingSerial).trim() : undefined;
    const endingSerial = rawEnd ? (/^\d+$/.test(rawEnd) ? parseInt(rawEnd, 10) : rawEnd) : undefined;

    const parsedStart = parseAlphanumericSerial(startingSerial);

    if (isNaN(year) || !parsedStart) {
      result.warnings.push(`Skipped invalid serial values for brand: "${brand}", year: "${s.year}".`);
      continue;
    }

    const comboKey = `${brand.toLowerCase()}::${year}`;

    // Prevent yearly serial duplicates
    if (existingSerialCombos.has(comboKey)) {
      result.warnings.push(`Skipped duplicate serial sheet: "${brand}" already has a serial number record logged for year ${year}.`);
      continue;
    }

    const serialRecord: RefSerialNumber = {
      id: s.id || generateUUID(),
      brand,
      year,
      startingSerial,
      endingSerial
    };

    serialStore.put(serialRecord);
    existingSerialCombos.add(comboKey);
    result.insertedSerialNumbers++;
  }

  // Complete IndexedDB transaction safely
  return new Promise<ImportResult>((resolve) => {
    tx.oncomplete = () => {
      resolve(result);
    };
    tx.onerror = () => {
      result.success = false;
      result.errors.push("IndexedDB batch write transaction was aborted.");
      resolve(result);
    };
  });
}

/**
 * High-utility parser taking raw CSV text and generating rows of key-value pairs.
 */
export function parseCSVToObjects(csvText: string): Record<string, string>[] {
  const lines: string[] = [];
  let currentLine = "";
  let insideQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const char = csvText[i];
    if (char === '"') {
      insideQuotes = !insideQuotes;
    } else if ((char === "\n" || char === "\r") && !insideQuotes) {
      if (currentLine.trim()) {
        lines.push(currentLine);
      }
      currentLine = "";
      if (char === "\r" && csvText[i + 1] === "\n") {
        i++; // skip combined CRLF
      }
    } else {
      currentLine += char;
    }
  }
  if (currentLine.trim()) {
    lines.push(currentLine);
  }

  if (lines.length < 2) return [];

  // Parse headers
  const headers = splitCSVLine(lines[0]);
  const results: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = splitCSVLine(lines[i]);
    const rowObj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      rowObj[h] = values[idx] || "";
    });
    results.push(rowObj);
  }

  return results;
}

function splitCSVLine(line: string): string[] {
  const result: string[] = [];
  let cell = "";
  let insideQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      insideQuotes = !insideQuotes;
    } else if (char === "," && !insideQuotes) {
      result.push(cell.trim());
      cell = "";
    } else {
      cell += char;
    }
  }
  result.push(cell.trim());
  return result;
}
