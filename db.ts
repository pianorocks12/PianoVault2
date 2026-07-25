/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Piano } from "./types";

const DB_NAME = "PianoCollectionDB";
const DB_VERSION = 1;
const STORE_NAME = "pianos";

// Helper function to generate a secure random standard UUID v4
export function generateUUID(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  // Fallback UUID v4 generator
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// Keep generateId for backward compatibility or any loose references
export function generateId(): string {
  return generateUUID();
}

export function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => {
      reject(new Error("Failed to open IndexedDB"));
    };

    request.onsuccess = (event) => {
      resolve((event.target as IDBOpenDBRequest).result);
    };

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
  });
}

/**
 * Returns all active (non-deleted) pianos.
 * Used for general UI (stats, list, search, achievements).
 */
export async function getPianos(): Promise<Piano[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readonly");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.getAll();

    request.onsuccess = () => {
      const all = request.result as Piano[];
      const active = all.filter((p) => !p.deleted);
      resolve(active);
    };

    request.onerror = () => {
      reject(new Error("Failed to fetch pianos"));
    };
  });
}

/**
 * Returns ALL pianos in the local DB, including those soft-deleted.
 * Crucial for the sync engine to identify deleted records that need syncing.
 */
export async function getAllPianosRaw(): Promise<Piano[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readonly");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.getAll();

    request.onsuccess = () => {
      resolve(request.result as Piano[]);
    };

    request.onerror = () => {
      reject(new Error("Failed to fetch raw pianos"));
    };
  });
}

export async function getPiano(id: string): Promise<Piano | undefined> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readonly");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(id);

    request.onsuccess = () => {
      resolve(request.result as Piano | undefined);
    };

    request.onerror = () => {
      reject(new Error("Failed to fetch piano with id: " + id));
    };
  });
}

/**
 * Saves a piano to IndexedDB.
 * Automatically handles UUID generation, createdAt/updatedAt timestamp updates,
 * soft-delete flag, and marks the item for sync unless bypassSyncFlag is true.
 */
export async function savePiano(piano: Piano, bypassSyncFlag = false): Promise<string> {
  const db = await openDB();
  const id = piano.id || generateUUID();
  const now = new Date().toISOString();

  // Construct standard document structure
  const pianoToSave: Piano = {
    ...piano,
    id,
    createdAt: piano.createdAt || now,
    updatedAt: bypassSyncFlag ? (piano.updatedAt || now) : now,
    deleted: piano.deleted !== undefined ? piano.deleted : false,
    needsSync: bypassSyncFlag ? (piano.needsSync !== undefined ? piano.needsSync : false) : true,
  };

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.put(pianoToSave);

    request.onsuccess = () => {
      resolve(id);
    };

    request.onerror = () => {
      reject(new Error("Failed to save piano"));
    };
  });
}

/**
 * Performs a soft delete by marking the piano as deleted = true and needsSync = true.
 * This guarantees the deletion can be synchronized to the cloud.
 */
export async function deletePiano(id: string): Promise<void> {
  const piano = await getPiano(id);
  if (!piano) return;

  piano.deleted = true;
  piano.needsSync = true;
  piano.updatedAt = new Date().toISOString();

  await savePiano(piano, true); // bypassSyncFlag=true to respect our custom updatedAt and needsSync values
}

/**
 * Deletes a piano permanently from local database (used only for cloud sync cleanup
 * or complete reset - normally we use soft deletes)
 */
export async function hardDeletePiano(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.delete(id);

    request.onsuccess = () => {
      resolve();
    };

    request.onerror = () => {
      reject(new Error("Failed to hard delete piano"));
    };
  });
}

export async function clearAllPianos(): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.clear();

    request.onsuccess = () => {
      resolve();
    };

    request.onerror = () => {
      reject(new Error("Failed to clear database"));
    };
  });
}

// Pre-seeded pianos with high-quality descriptions, details, and permanent valid UUIDs
export const SEED_PIANOS: Piano[] = [
  {
    id: "b3a8e9df-c5e3-4d43-982c-497669d27f6e",
    brand: "Steinway & Sons",
    model: "Model D-274",
    type: "Grand",
    size: "8' 11\" (274 cm)",
    serialNumber: "612450",
    year: "2018",
    finishColor: "Polished Ebony",
    keys: 88,
    pedals: 3,
    location: "Symphony Hall, Main Stage",
    dateSeen: "2026-05-15",
    datePlayed: "2026-05-15",
    seen: true,
    played: true,
    rating: 10,
    condition: "Mint",
    notes: "The pinnacle of concert grands. Incredible dynamic range, extremely responsive action. The bass registers are rich and deep, while the high register sparkles without being harsh. Played Chopin's Ballade No. 1 and felt completely in control.",
    tags: ["Concert Grand", "Legendary", "Symphony"],
    favorite: true,
    photos: [],
    latitude: 42.3428,
    longitude: -71.0858,
    locationName: "Boston Symphony Hall",
    locationTimestamp: "2026-05-15T12:00:00.000Z",
    createdAt: "2026-05-15T12:00:00.000Z",
    updatedAt: "2026-05-15T12:00:00.000Z",
    deleted: false,
    needsSync: false,
  },
  {
    id: "8cf64e2a-1910-410a-8d14-38c64269d0bf",
    brand: "Yamaha",
    model: "U3",
    type: "Upright",
    size: "52\" (131 cm)",
    serialNumber: "6431980",
    year: "2015",
    finishColor: "Polished Ebony",
    keys: 88,
    pedals: 3,
    location: "Local Conservatory Practice Room 4",
    dateSeen: "2026-06-01",
    datePlayed: "2026-06-01",
    seen: true,
    played: true,
    rating: 8,
    condition: "Excellent",
    notes: "A workhorse upright. Very bright sound, typical of Yamaha. Excellent touch response. A perfect instrument for practicing technical passages. Keeps tuning extremely well despite heavy use.",
    tags: ["Upright", "Practice", "Consistently Good"],
    favorite: false,
    photos: [],
    latitude: 51.4996,
    longitude: -0.1770,
    locationName: "Royal College of Music",
    locationTimestamp: "2026-06-01T14:30:00.000Z",
    createdAt: "2026-06-01T14:30:00.000Z",
    updatedAt: "2026-06-01T14:30:00.000Z",
    deleted: false,
    needsSync: false,
  },
  {
    id: "97e411b4-2391-4c6e-8121-fbb3cb4fa682",
    brand: "Bösendorfer",
    model: "Imperial 290",
    type: "Grand",
    size: "9' 6\" (290 cm)",
    serialNumber: "48920",
    year: "2020",
    finishColor: "Satin Black",
    keys: 97,
    pedals: 3,
    location: "Elite Piano Salon, Beverly Hills",
    dateSeen: "2026-06-20",
    datePlayed: "2026-06-20",
    seen: true,
    played: true,
    rating: 10,
    condition: "Mint",
    notes: "One of the world's most unique instruments. Features 97 keys, extending the lower register. The lower keys are colored black. The resonant board produces an orchestral sound. Played Bach-Busoni Chaconne and the extra bass strings added an incredible warmth and overtone resonance.",
    tags: ["97-Keys", "Rare", "Masterpiece"],
    favorite: true,
    photos: [],
    latitude: 34.0736,
    longitude: -118.4004,
    locationName: "Elite Salon Beverly Hills",
    locationTimestamp: "2026-06-20T16:15:00.000Z",
    createdAt: "2026-06-20T16:15:00.000Z",
    updatedAt: "2026-06-20T16:15:00.000Z",
    deleted: false,
    needsSync: false,
  },
  {
    id: "19c30e72-d5cb-4235-9856-1cb7da26154c",
    brand: "Kawai",
    model: "K-500",
    type: "Upright",
    size: "51\" (130 cm)",
    serialNumber: "268412",
    year: "2021",
    finishColor: "Polished Mahogany",
    keys: 88,
    pedals: 3,
    location: "Piano Dealer Showroom",
    dateSeen: "2026-07-01",
    datePlayed: "2026-07-01",
    seen: true,
    played: true,
    rating: 8,
    condition: "New",
    notes: "Features Kawai's Millennium III carbon fiber action. Very warm, mellow tone compared to the Yamaha U3. The keys feel slightly heavier but extremely solid. Polished mahogany cabinet looks gorgeous.",
    tags: ["Upright", "Warm Tone", "Carbon Fiber Action"],
    favorite: false,
    photos: [],
    latitude: 35.6634,
    longitude: 139.7050,
    locationName: "Kawai Tokyo Showroom",
    locationTimestamp: "2026-07-01T10:00:00.000Z",
    createdAt: "2026-07-01T10:00:00.000Z",
    updatedAt: "2026-07-01T10:00:00.000Z",
    deleted: false,
    needsSync: false,
  },
];

export async function checkAndSeedDatabase(): Promise<Piano[]> {
  const existing = await getPianos();
  if (existing.length === 0) {
    for (const piano of SEED_PIANOS) {
      await savePiano(piano, true); // bypassSyncFlag=true so we don't mark seed data as needing sync
    }
    return SEED_PIANOS;
  }
  return existing;
}
