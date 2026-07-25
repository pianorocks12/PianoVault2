/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp, getApps, getApp } from "firebase/app";
import { 
  initializeFirestore, 
  doc, 
  getDoc, 
  setDoc, 
  deleteDoc,
  collection, 
  getDocs, 
  query, 
  where 
} from "firebase/firestore";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "firebase/auth";
import firebaseConfig from "../firebase-applet-config.json";
import { Piano, SyncHistoryItem, UserSession, PublicPianoListing, CommunityReport, CommunityPrivacyLevel, CommunityRole, CommunityUserRecord, CommunityListingEditableFields, CommunityReportType } from "./types";
import { getAllPianosRaw, savePiano, getPiano } from "./db";

export const OPERATOR_EMAIL = "elijah_seabaugh@pianovault.com";
import { compressPhotoToMaxSize } from "./utils/photoCompression";
import { getCommunityEligibility, getFuzzedCoords, truncateNote, getSerialHash } from "./utils/communityPrivacy";

// Initialize Firebase App, Firestore, and Auth
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
const dbId = (firebaseConfig as any).firestoreDatabaseId || "(default)";
export const db = initializeFirestore(app, {
  experimentalAutoDetectLongPolling: true,
}, dbId);
export const auth = getAuth(app);

// Keep local session UID synchronized with Firebase Auth state
onAuthStateChanged(auth, (user) => {
  if (user) {
    localStorage.setItem(SESSION_UID_KEY, user.uid);
  }
});

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid || null,
      email: auth.currentUser?.email || null,
      emailVerified: auth.currentUser?.emailVerified || null,
      isAnonymous: auth.currentUser?.isAnonymous || null,
      tenantId: auth.currentUser?.tenantId || null,
      providerInfo: auth.currentUser?.providerData || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Format a stringified JSON Firestore error into a clean, human-readable user message.
 */
export function formatFirestoreError(error: any): string {
  if (!error) return "An unexpected database error occurred.";
  const msg = error.message || String(error);
  if (msg.trim().startsWith("{") && msg.trim().endsWith("}")) {
    try {
      const parsed = JSON.parse(msg);
      if (parsed && typeof parsed === "object" && "error" in parsed) {
        const cleanText = String(parsed.error);
        if (cleanText.includes("Failed to get document because the client is offline") || cleanText.includes("offline")) {
          return "Database connection failed. Please check your internet connection or check if Firebase is online.";
        }
        if (cleanText.includes("permission-denied") || cleanText.includes("insufficient permissions")) {
          return "Access denied. You do not have permissions to perform this operation.";
        }
        return cleanText;
      }
    } catch {
      // ignore and fallback
    }
  }
  return msg;
}

// LOCAL STORAGE KEYS
const SESSION_KEY = "piano_logged_in_user_v1";
const SESSION_UID_KEY = "piano_logged_in_uid_v1";
const SYNC_HISTORY_KEY = "piano_sync_history_v1";
const LAST_SYNC_TIME_KEY = "piano_last_sync_time_v1";

/**
 * Normalizes username by trimming and converting to lowercase
 */
export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

/**
 * Constructs a synthetic email internal identifier from a username.
 * Uses a valid top-level domain (@pianovault.com) and sanitizes special characters
 * to ensure Firebase Authentication email validation always succeeds.
 */
export function usernameToEmail(username: string): string {
  const clean = normalizeUsername(username);
  const safeLocalPart = clean.replace(/[^a-z0-9._-]/g, "_") || "user";
  return `${safeLocalPart}@pianovault.com`;
}

/**
 * Recursively removes all undefined properties from an object so Firestore setDoc does not throw.
 */
export function cleanUndefined<T>(obj: T): T {
  if (obj === null || obj === undefined) {
    return obj;
  }
  if (Array.isArray(obj)) {
    return obj.map(item => cleanUndefined(item)) as any;
  }
  if (typeof obj === "object") {
    const cleaned: any = {};
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        const val = obj[key];
        if (val !== undefined) {
          cleaned[key] = cleanUndefined(val);
        }
      }
    }
    return cleaned;
  }
  return obj;
}

/**
 * Gets the current logged in user UID if available.
 */
export function getCurrentUserUid(): string | null {
  if (auth.currentUser) {
    return auth.currentUser.uid;
  }
  return localStorage.getItem(SESSION_UID_KEY) || null;
}

/**
 * Gets the user identifier to use for Firestore paths.
 */
export function getUserPathId(): string {
  const uid = getCurrentUserUid();
  if (uid) return uid;
  const session = getCurrentSession();
  return session.username;
}

/**
 * Gets the current logged in user session.
 */
export function getCurrentSession(): UserSession {
  const username = localStorage.getItem(SESSION_KEY);
  const uid = getCurrentUserUid();
  return {
    username: username || "",
    isLoggedIn: !!(username && (auth.currentUser || uid))
  };
}

/**
 * Log out current user
 */
export function logOutUser(): void {
  signOut(auth).catch((err) => console.warn("Firebase Auth signOut error:", err));
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(SESSION_UID_KEY);
  localStorage.removeItem(LAST_SYNC_TIME_KEY);
}

/**
 * Checks if the client has an active internet connection.
 */
export function isOnline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine;
}

// CLIENT-SIDE RATE LIMITING
const failedLoginAttempts = new Map<string, { count: number; lockedUntil: number }>();

function checkRateLimit(username: string): void {
  const record = failedLoginAttempts.get(username);
  if (record && record.lockedUntil > Date.now()) {
    const secondsRemaining = Math.ceil((record.lockedUntil - Date.now()) / 1000);
    throw new Error(`Too many failed sign-in attempts. Please wait ${secondsRemaining} seconds before trying again.`);
  }
}

function recordFailedAttempt(username: string): void {
  const now = Date.now();
  const record = failedLoginAttempts.get(username) || { count: 0, lockedUntil: 0 };
  if (record.lockedUntil > 0 && record.lockedUntil <= now) {
    record.count = 0;
    record.lockedUntil = 0;
  }
  record.count += 1;
  if (record.count >= 5) {
    record.lockedUntil = now + 30000; // 30 seconds cooldown after 5 failed attempts
  }
  failedLoginAttempts.set(username, record);
}

function recordSuccessfulAttempt(username: string): void {
  failedLoginAttempts.delete(username);
}

/**
 * Legacy PBKDF2 hash verification helper used exclusively for migrating old pre-Firebase Auth user documents.
 */
async function hashPassword(password: string, saltHex: string): Promise<string> {
  const encoder = new TextEncoder();
  const passwordBytes = encoder.encode(password);
  
  const matches = saltHex.match(/.{1,2}/g);
  if (!matches) {
    throw new Error("Invalid salt format");
  }
  const saltBytes = new Uint8Array(matches.map(byte => parseInt(byte, 16)));

  const baseKey = await crypto.subtle.importKey(
    "raw",
    passwordBytes,
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: saltBytes,
      iterations: 150000,
      hash: "SHA-256"
    },
    baseKey,
    256
  );

  const derivedArray = new Uint8Array(derivedBits);
  return Array.from(derivedArray, byte => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Sign Up User using real Firebase Authentication (Email/Password with synthetic email)
 */
export async function signUpUser(username: string, password: string): Promise<void> {
  if (!username.trim()) throw new Error("Username is required");
  if (!password) throw new Error("Password is required");

  const cleanUsername = normalizeUsername(username);

  if (!isOnline()) {
    throw new Error("You must be online to create an account.");
  }

  const email = usernameToEmail(cleanUsername);

  try {
    const userCred = await createUserWithEmailAndPassword(auth, email, password);
    const uid = userCred.user.uid;

    // Save profile doc under /users/{uid}/profile/user_profile
    const profileRef = doc(db, "users", uid, "profile", "user_profile");
    await setDoc(profileRef, {
      username: cleanUsername,
      createdAt: new Date().toISOString()
    });

    recordSuccessfulAttempt(cleanUsername);
    localStorage.setItem(SESSION_KEY, cleanUsername);
    localStorage.setItem(SESSION_UID_KEY, uid);
    localStorage.removeItem(LAST_SYNC_TIME_KEY);
  } catch (error: any) {
    console.warn("SignUp Error (handled):", error);
    if (error.code === "auth/operation-not-allowed") {
      throw new Error("Email/Password authentication is not enabled in your Firebase project. Please enable Email/Password under Firebase Console > Authentication > Sign-in method.");
    }
    if (error.code === "auth/invalid-email") {
      throw new Error("Invalid username format for authentication. Please use standard alphanumeric characters.");
    }
    if (error.code === "auth/email-already-in-use" || (error.message && error.message.includes("already in use"))) {
      throw new Error("Username is already taken.");
    }
    if (error.code === "auth/weak-password") {
      throw new Error("Password is too weak. Please use at least 6 characters.");
    }
    if (error.message && (error.message.includes("offline") || error.message.includes("network"))) {
      throw new Error("You must be online to create an account. Please check your connection.");
    }
    throw new Error(error.message || "Failed to create account. Check your network connection.");
  }
}

/**
 * Sign In User using Firebase Authentication with automated legacy account migration path
 */
export async function signInUser(username: string, password: string): Promise<void> {
  if (!username.trim()) throw new Error("Username is required");
  if (!password) throw new Error("Password is required");

  const cleanUsername = normalizeUsername(username);

  if (!isOnline()) {
    throw new Error("You must be online to sign in.");
  }

  // Check rate limits
  checkRateLimit(cleanUsername);

  const email = usernameToEmail(cleanUsername);

  // 1. Attempt standard Firebase Auth sign-in
  try {
    const userCred = await signInWithEmailAndPassword(auth, email, password);
    const uid = userCred.user.uid;

    // Ensure profile document exists at new location
    const newProfileRef = doc(db, "users", uid, "profile", "user_profile");
    try {
      const snap = await getDoc(newProfileRef);
      if (!snap.exists()) {
        await setDoc(newProfileRef, {
          username: cleanUsername,
          createdAt: new Date().toISOString()
        });
      }
    } catch (e) {
      console.warn("Profile check failed:", e);
    }

    recordSuccessfulAttempt(cleanUsername);
    localStorage.setItem(SESSION_KEY, cleanUsername);
    localStorage.setItem(SESSION_UID_KEY, uid);
    localStorage.removeItem(LAST_SYNC_TIME_KEY);
    return;
  } catch (authError: any) {
    if (authError.code === "auth/operation-not-allowed") {
      throw new Error("Email/Password authentication is not enabled in your Firebase project. Please enable Email/Password under Firebase Console > Authentication > Sign-in method.");
    }
    if (
      authError.code === "auth/invalid-credential" || 
      authError.code === "auth/user-not-found" || 
      authError.code === "auth/wrong-password"
    ) {
      // User is either not in Firebase Auth yet or entered invalid credentials. Proceed to legacy check.
    } else if (authError.message && (authError.message.includes("offline") || authError.message.includes("network"))) {
      throw new Error("You must be online to sign in. Please check your connection.");
    }
  }

  // 2. Legacy Account Lookup & Migration Path
  let legacySnap;
  const legacyProfileRef = doc(db, "users", cleanUsername, "profile", "user_profile");
  try {
    legacySnap = await getDoc(legacyProfileRef);
  } catch (e: any) {
    recordFailedAttempt(cleanUsername);
    throw new Error("Incorrect username or password.");
  }

  if (!legacySnap || !legacySnap.exists()) {
    recordFailedAttempt(cleanUsername);
    throw new Error("Incorrect username or password.");
  }

  const legacyData = legacySnap.data();
  let isPasswordValid = false;

  // Check legacy PBKDF2 hash or plaintext password
  if (legacyData.passwordHash && legacyData.salt) {
    const computedHash = await hashPassword(password, legacyData.salt);
    if (computedHash === legacyData.passwordHash) {
      isPasswordValid = true;
    }
  } else if (legacyData.password !== undefined) {
    if (legacyData.password === password) {
      isPasswordValid = true;
    }
  }

  if (!isPasswordValid) {
    recordFailedAttempt(cleanUsername);
    throw new Error("Incorrect username or password.");
  }

  // Legacy credentials verified! Migrate user account to Firebase Auth:
  let newUid = "";
  try {
    let userCred;
    try {
      userCred = await createUserWithEmailAndPassword(auth, email, password);
    } catch (createErr: any) {
      if (createErr.code === "auth/email-already-in-use") {
        userCred = await signInWithEmailAndPassword(auth, email, password);
      } else {
        throw createErr;
      }
    }
    newUid = userCred.user.uid;

    // A. Save profile under new UID path
    const newProfileRef = doc(db, "users", newUid, "profile", "user_profile");
    await setDoc(newProfileRef, {
      username: cleanUsername,
      createdAt: legacyData.createdAt || new Date().toISOString()
    });

    // B. Copy existing piano library records from /users/{cleanUsername}/library to /users/{newUid}/library
    try {
      const legacyLibraryRef = collection(db, "users", cleanUsername, "library");
      const legacyPianosSnap = await getDocs(legacyLibraryRef);
      for (const pDoc of legacyPianosSnap.docs) {
        const pianoData = pDoc.data();
        const newPianoRef = doc(db, "users", newUid, "library", pDoc.id);
        await setDoc(newPianoRef, pianoData);

        // Copy photos subcollection
        try {
          const legacyPhotosRef = collection(db, "users", cleanUsername, "library", pDoc.id, "photos");
          const legacyPhotosSnap = await getDocs(legacyPhotosRef);
          for (const phDoc of legacyPhotosSnap.docs) {
            const newPhotoRef = doc(db, "users", newUid, "library", pDoc.id, "photos", phDoc.id);
            await setDoc(newPhotoRef, phDoc.data());
            try { await deleteDoc(phDoc.ref); } catch {}
          }
        } catch {}

        try { await deleteDoc(pDoc.ref); } catch {}
      }
      try { await deleteDoc(legacyProfileRef); } catch {}
    } catch (dataMigrateErr) {
      console.warn("Legacy piano library migration details:", dataMigrateErr);
    }

    // Success! Save session
    recordSuccessfulAttempt(cleanUsername);
    localStorage.setItem(SESSION_KEY, cleanUsername);
    localStorage.setItem(SESSION_UID_KEY, newUid);
    localStorage.removeItem(LAST_SYNC_TIME_KEY);
  } catch (migrError: any) {
    console.warn("Migration Error:", migrError);
    if (migrError.message && (migrError.message.includes("offline") || migrError.message.includes("network"))) {
      throw new Error("Network connection required for account migration. Please check your connection.");
    }
    throw new Error(migrError.message || "Failed to complete account security upgrade. Please try again.");
  }
}

/**
 * Retrieves Sync History items from localStorage
 */
export function getSyncHistory(): SyncHistoryItem[] {
  const data = localStorage.getItem(SYNC_HISTORY_KEY);
  if (!data) return [];
  try {
    return JSON.parse(data);
  } catch {
    return [];
  }
}

/**
 * Appends an item to Sync History
 */
export function addSyncHistoryItem(item: Omit<SyncHistoryItem, "id">): void {
  const history = getSyncHistory();
  const newItem: SyncHistoryItem = {
    ...item,
    id: "sync_" + Date.now().toString(36) + Math.random().toString(36).substring(2, 5)
  };
  const updated = [newItem, ...history].slice(0, 50);
  localStorage.setItem(SYNC_HISTORY_KEY, JSON.stringify(updated));
}

/**
 * Clears Sync History
 */
export function clearSyncHistory(): void {
  localStorage.removeItem(SYNC_HISTORY_KEY);
}

/**
 * Offline-First Sync Engine for PianoVault.
 */
export async function syncLibrary(): Promise<Omit<SyncHistoryItem, "id" | "status" | "errorMessage" | "timestamp">> {
  const startTime = Date.now();
  const session = getCurrentSession();
  
  if (!session.isLoggedIn) {
    throw new Error("You must be logged in to sync your library.");
  }

  if (!isOnline()) {
    throw new Error("Offline. Changes will sync the next time you press Sync Library while connected.");
  }

  const userPathId = getUserPathId();

  let uploadedCount = 0;
  let downloadedCount = 0;
  let deletedCount = 0;
  let conflictCount = 0;

  try {
    const localPianos = await getAllPianosRaw();
    const lastSyncTimeStr = localStorage.getItem(LAST_SYNC_TIME_KEY) || "1970-01-01T00:00:00.000Z";
    
    const libraryCollectionRef = collection(db, "users", userPathId, "library");
    const downloadQuery = query(
      libraryCollectionRef,
      where("updatedAt", ">", lastSyncTimeStr)
    );

    let querySnapshot;
    try {
      querySnapshot = await getDocs(downloadQuery);
    } catch (e: any) {
      if (e.message && e.message.includes("{\"error\"")) {
        throw e;
      }
      handleFirestoreError(e, OperationType.LIST, `users/${userPathId}/library`);
    }
    const cloudUpdates: Piano[] = [];
    querySnapshot.forEach((docSnap) => {
      cloudUpdates.push(docSnap.data() as Piano);
    });

    for (const cloudPiano of cloudUpdates) {
      const localPiano = localPianos.find((p) => p.id === cloudPiano.id);

      if (localPiano) {
        const cloudTime = new Date(cloudPiano.updatedAt || "").getTime();
        const localTime = new Date(localPiano.updatedAt || "").getTime();

        if (cloudTime > localTime) {
          const mergedPiano: Piano = {
            ...cloudPiano,
            photos: localPiano.photos || [],
            needsSync: false
          };
          
          await savePiano(mergedPiano, true);
          
          if (cloudPiano.deleted) {
            deletedCount++;
          } else {
            downloadedCount++;
          }
        } else if (localTime > cloudTime) {
          if (localPiano.needsSync) {
            conflictCount++;
          }
        } else {
          if (localPiano.needsSync) {
            const mergedPiano: Piano = {
              ...localPiano,
              needsSync: false
            };
            await savePiano(mergedPiano, true);
          }
        }
      } else {
        const newLocalPiano: Piano = {
          ...cloudPiano,
          photos: [],
          needsSync: false
        };
        await savePiano(newLocalPiano, true);
        
        if (cloudPiano.deleted) {
          deletedCount++;
        } else {
          downloadedCount++;
        }
      }
    }

    const refreshedLocalPianos = await getAllPianosRaw();
    const pendingUploads = refreshedLocalPianos.filter((p) => p.needsSync);

    for (const localNeedsSync of pendingUploads) {
      const pianoToUpload: Piano = {
        ...localNeedsSync,
        photos: []
      };

      const docRef = doc(db, "users", userPathId, "library", localNeedsSync.id!);
      try {
        await setDoc(docRef, cleanUndefined(pianoToUpload));
      } catch (e: any) {
        if (e.message && e.message.includes("{\"error\"")) {
          throw e;
        }
        handleFirestoreError(e, OperationType.WRITE, `users/${userPathId}/library/${localNeedsSync.id}`);
      }

      const syncedPiano: Piano = {
        ...localNeedsSync,
        needsSync: false
      };
      await savePiano(syncedPiano, true);

      uploadedCount++;
      if (localNeedsSync.deleted) {
        deletedCount++;
      }
    }

    const finishedTime = new Date(Date.now() - 5000).toISOString();
    localStorage.setItem(LAST_SYNC_TIME_KEY, finishedTime);

    const durationMs = Date.now() - startTime;
    const summary = {
      uploaded: uploadedCount,
      downloaded: downloadedCount,
      deleted: deletedCount,
      conflicts: conflictCount,
      durationMs
    };

    addSyncHistoryItem({
      timestamp: new Date().toISOString(),
      uploaded: uploadedCount,
      downloaded: downloadedCount,
      deleted: deletedCount,
      conflicts: conflictCount,
      durationMs,
      status: "success"
    });

    return summary;

  } catch (error: any) {
    console.warn("Sync Process Error (handled):", error);
    const durationMs = Date.now() - startTime;
    addSyncHistoryItem({
      timestamp: new Date().toISOString(),
      uploaded: uploadedCount,
      downloaded: downloadedCount,
      deleted: deletedCount,
      conflicts: conflictCount,
      durationMs,
      status: "error",
      errorMessage: error.message || "Unknown synchronization interruption"
    });
    throw error;
  }
}

/**
 * Returns number of local records pending sync
 */
export async function getPendingSyncCount(): Promise<number> {
  try {
    const raw = await getAllPianosRaw();
    return raw.filter((p) => p.needsSync).length;
  } catch {
    return 0;
  }
}

export interface FieldConflict {
  key: string;
  label: string;
  localValue: any;
  onlineValue: any;
}

export interface PianoConflict {
  id: string;
  brand: string;
  model: string;
  localPiano: Piano;
  onlinePiano: Piano;
  fields: FieldConflict[];
}

export interface DeepSyncPrepped {
  localPianos: Piano[];
  onlinePianos: Piano[];
  localOnly: Piano[];
  onlineOnly: Piano[];
  nonConflictingMerged: Piano[];
  conflicts: PianoConflict[];
}

const COMPARED_KEYS = [
  "brand", "model", "type", "size", "serialNumber", "year", "finishColor",
  "keys", "pedals", "location", "dateSeen", "datePlayed", "seen", "played",
  "rating", "condition", "notes", "favorite", "deleted",
  "series", "keyAction", "keyMaterial", "hasSpeakers", "cabinetStyle",
  "midi", "usbMidi", "usbAudio", "bluetoothMidi", "bluetoothAudio", "wifi",
  "lineOut", "lineIn", "headphoneJacks", "microphoneInput", "sustainPedalInput",
  "triplePedalSupport",
  "touchScreen", "lcdDisplay", "recordingFunction", "metronome", "rhythmStyles",
  "autoAccompaniment", "splitMode", "dualVoice", "layerMode", "lessonMode",
  "transpose", "tuningAdjustment"
];

export const FIELD_LABELS: Record<string, string> = {
  brand: "Brand / Manufacturer",
  model: "Model Name / Number",
  type: "Instrument Type",
  size: "Size (Dimensions)",
  serialNumber: "Serial Number",
  year: "Manufacture Year",
  finishColor: "Finish / Color",
  keys: "Number of Keys",
  pedals: "Number of Pedals",
  location: "Current Location",
  dateSeen: "Date Last Seen",
  datePlayed: "Date Last Played",
  seen: "Marked as Seen",
  played: "Marked as Played",
  rating: "Personal Rating",
  condition: "Physical Condition",
  notes: "Curator's Notes",
  favorite: "Starred Favorite",
  deleted: "Status (Active vs. Deleted)",
  series: "Product Series",
  keyAction: "Key Action Type",
  keyMaterial: "Key Material",
  hasSpeakers: "Onboard Speakers",
  cabinetStyle: "Cabinet Style",
  midi: "Standard MIDI ports",
  usbMidi: "USB MIDI",
  usbAudio: "USB Audio Interface",
  bluetoothMidi: "Bluetooth MIDI",
  bluetoothAudio: "Bluetooth Audio Support",
  wifi: "Wi-Fi Connectivity",
  lineOut: "Line-Out Ports",
  lineIn: "Line-In Ports",
  headphoneJacks: "Headphone Jacks",
  microphoneInput: "Microphone Input",
  sustainPedalInput: "Sustain Pedal Input",
  triplePedalSupport: "Triple Pedal Board Support",
  touchScreen: "Touch Screen Interface",
  lcdDisplay: "LCD/LED Screen",
  recordingFunction: "Onboard MIDI Recorder",
  metronome: "Built-in Metronome",
  rhythmStyles: "Rhythm Accompaniment Styles",
  autoAccompaniment: "Auto-Accompaniment Backing",
  splitMode: "Keyboard Split Mode",
  dualVoice: "Dual Voice (Layering)",
  layerMode: "Layer Mode",
  lessonMode: "Lesson / Education Suite",
  transpose: "Key Transposition",
  tuningAdjustment: "Master Tuning Calibration"
};

function isEmpty(val: any): boolean {
  return val === undefined || val === null || val === "";
}

/**
 * Prepares a full, deep library synchronization.
 */
export async function prepareDeepSync(username: string): Promise<DeepSyncPrepped> {
  const localPianos = await getAllPianosRaw();
  const userPathId = getUserPathId();
  const libraryCollectionRef = collection(db, "users", userPathId, "library");

  let querySnapshot;
  try {
    querySnapshot = await getDocs(libraryCollectionRef);
  } catch (e: any) {
    if (e.message && e.message.includes("{\"error\"")) {
      throw e;
    }
    handleFirestoreError(e, OperationType.LIST, `users/${userPathId}/library`);
  }

  const onlinePianos: Piano[] = [];
  querySnapshot.forEach((docSnap) => {
    onlinePianos.push(docSnap.data() as Piano);
  });

  const localOnly: Piano[] = [];
  const onlineOnly: Piano[] = [];
  const nonConflictingMerged: Piano[] = [];
  const conflicts: PianoConflict[] = [];

  const onlineMap = new Map<string, Piano>();
  onlinePianos.forEach((p) => {
    if (p.id) onlineMap.set(p.id, p);
  });

  const processedOnlineIds = new Set<string>();

  for (const local of localPianos) {
    const online = onlineMap.get(local.id!);
    if (!online) {
      localOnly.push(local);
    } else {
      processedOnlineIds.add(online.id!);

      const fieldConflicts: FieldConflict[] = [];
      const mergedFields: any = {};

      for (const key of COMPARED_KEYS) {
        const localVal = (local as any)[key];
        const onlineVal = (online as any)[key];

        if (localVal === onlineVal) {
          mergedFields[key as keyof Piano] = localVal;
        } else if (isEmpty(localVal) && !isEmpty(onlineVal)) {
          mergedFields[key as keyof Piano] = onlineVal;
        } else if (!isEmpty(localVal) && isEmpty(onlineVal)) {
          mergedFields[key as keyof Piano] = localVal;
        } else {
          fieldConflicts.push({
            key,
            label: FIELD_LABELS[key] || key,
            localValue: localVal,
            onlineValue: onlineVal
          });
        }
      }

      const localTags = local.tags || [];
      const onlineTags = online.tags || [];
      const mergedTags = Array.from(new Set([...localTags, ...onlineTags]));

      if (fieldConflicts.length === 0) {
        const mergedPiano: Piano = {
          ...local,
          ...online,
          ...mergedFields,
          tags: mergedTags,
          photos: local.photos || [],
          needsSync: true
        };
        nonConflictingMerged.push(mergedPiano);
      } else {
        conflicts.push({
          id: local.id!,
          brand: local.brand,
          model: local.model,
          localPiano: local,
          onlinePiano: online,
          fields: fieldConflicts
        });
      }
    }
  }

  for (const online of onlinePianos) {
    if (!processedOnlineIds.has(online.id!)) {
      onlineOnly.push(online);
    }
  }

  return {
    localPianos,
    onlinePianos,
    localOnly,
    onlineOnly,
    nonConflictingMerged,
    conflicts
  };
}

/**
 * Saves and uploads a set of resolved/merged pianos.
 */
export async function executeDeepSyncWrite(
  username: string, 
  pianosToSave: { local: Piano; upload: boolean; download: boolean }[]
): Promise<Omit<SyncHistoryItem, "id" | "status" | "errorMessage" | "timestamp">> {
  const startTime = Date.now();
  let uploadedCount = 0;
  let downloadedCount = 0;
  let deletedCount = 0;
  const userPathId = getUserPathId();

  for (const item of pianosToSave) {
    const { local, upload, download } = item;

    if (download) {
      await savePiano(local, true);
      downloadedCount++;
    }

    if (upload) {
      const docRef = doc(db, "users", userPathId, "library", local.id!);
      try {
        await setDoc(docRef, cleanUndefined({
          ...local,
          photos: []
        }));
      } catch (e: any) {
        if (e.message && e.message.includes("{\"error\"")) {
          throw e;
        }
        handleFirestoreError(e, OperationType.WRITE, `users/${userPathId}/library/${local.id}`);
      }

      await savePiano({
        ...local,
        needsSync: false
      }, true);

      uploadedCount++;
    }

    if (local.deleted) {
      deletedCount++;
    }
  }

  const finishedTime = new Date(Date.now() - 5000).toISOString();
  localStorage.setItem(LAST_SYNC_TIME_KEY, finishedTime);

  const durationMs = Date.now() - startTime;
  const summary = {
    uploaded: uploadedCount,
    downloaded: downloadedCount,
    deleted: deletedCount,
    conflicts: 0,
    durationMs
  };

  addSyncHistoryItem({
    timestamp: new Date().toISOString(),
    uploaded: uploadedCount,
    downloaded: downloadedCount,
    deleted: deletedCount,
    conflicts: 0,
    durationMs,
    status: "success"
  });

  return summary;
}

/**
 * Uploads an individual piano photo to Firestore.
 */
export async function uploadIndividualPianoPhoto(
  username: string,
  pianoId: string,
  photoIndex: number,
  dataUrl: string
): Promise<{ compressedDataUrl: string; photoCount: number }> {
  if (!username) throw new Error("Must be logged in to upload piano photos.");
  if (!pianoId) throw new Error("Invalid piano ID.");
  if (!dataUrl) throw new Error("No photo data provided.");

  if (!isOnline()) {
    throw new Error("You are offline. Connect to the internet to upload photos.");
  }

  const compressedDataUrl = await compressPhotoToMaxSize(dataUrl, 700 * 1024);
  const userPathId = getUserPathId();
  const photoDocId = `photo_${photoIndex}`;
  const photoRef = doc(db, "users", userPathId, "library", pianoId, "photos", photoDocId);

  try {
    await setDoc(photoRef, {
      id: photoDocId,
      pianoId,
      dataUrl: compressedDataUrl,
      updatedAt: new Date().toISOString()
    });
  } catch (e: any) {
    if (e.message && e.message.includes("{\"error\"")) {
      throw e;
    }
    handleFirestoreError(e, OperationType.WRITE, `users/${userPathId}/library/${pianoId}/photos/${photoDocId}`);
  }

  const pianoRef = doc(db, "users", userPathId, "library", pianoId);
  let localPiano = await getPiano(pianoId);
  const newCloudPhotoCount = Math.max(photoIndex + 1, localPiano?.cloudPhotoCount || 1);

  if (localPiano) {
    localPiano = {
      ...localPiano,
      hasCloudPhotos: true,
      cloudPhotoCount: newCloudPhotoCount
    };
    await savePiano(localPiano, true);
  }

  try {
    const existingDocSnap = await getDoc(pianoRef);
    if (existingDocSnap.exists()) {
      const currentPianoData = existingDocSnap.data() as Piano;
      await setDoc(pianoRef, cleanUndefined({
        ...currentPianoData,
        hasCloudPhotos: true,
        cloudPhotoCount: Math.max(newCloudPhotoCount, currentPianoData.cloudPhotoCount || 1)
      }));
    }
  } catch (e: any) {
    console.warn("Could not update piano document hasCloudPhotos flag on Firestore:", e);
  }

  return { compressedDataUrl, photoCount: newCloudPhotoCount };
}

/**
 * Checks if cloud photos exist for a given piano in Firestore.
 */
export async function checkCloudPhotoAvailable(
  username: string,
  pianoId: string
): Promise<{ available: boolean; count: number }> {
  if (!username || !pianoId || !isOnline()) {
    return { available: false, count: 0 };
  }

  const userPathId = getUserPathId();
  const photosCollRef = collection(db, "users", userPathId, "library", pianoId, "photos");

  try {
    const snaps = await getDocs(photosCollRef);
    if (!snaps.empty) {
      return { available: true, count: snaps.size };
    }
  } catch (e) {
    console.warn("Failed checking cloud photo availability:", e);
  }

  return { available: false, count: 0 };
}

/**
 * Downloads all cloud photos for an individual piano and saves them into local storage.
 */
export async function downloadAllCloudPhotosForPiano(
  username: string,
  pianoId: string
): Promise<string[]> {
  if (!username) throw new Error("Must be logged in to download cloud photos.");
  if (!pianoId) throw new Error("Invalid piano ID.");

  if (!isOnline()) {
    throw new Error("You are offline. Connect to the internet to download photos.");
  }

  const userPathId = getUserPathId();
  const photosCollRef = collection(db, "users", userPathId, "library", pianoId, "photos");

  let querySnap;
  try {
    querySnap = await getDocs(photosCollRef);
  } catch (e: any) {
    if (e.message && e.message.includes("{\"error\"")) {
      throw e;
    }
    handleFirestoreError(e, OperationType.LIST, `users/${userPathId}/library/${pianoId}/photos`);
  }

  if (querySnap.empty) {
    throw new Error("No cloud photos found for this piano.");
  }

  const downloadedPhotos: { index: number; dataUrl: string }[] = [];
  querySnap.forEach((docSnap) => {
    const data = docSnap.data();
    if (data && data.dataUrl) {
      const idx = parseInt((docSnap.id || "0").replace("photo_", ""), 10) || 0;
      downloadedPhotos.push({ index: idx, dataUrl: data.dataUrl });
    }
  });

  downloadedPhotos.sort((a, b) => a.index - b.index);
  const photoUrls = downloadedPhotos.map((p) => p.dataUrl);

  const localPiano = await getPiano(pianoId);
  if (localPiano) {
    const existingPhotos = localPiano.photos || [];
    const combinedPhotos = [...existingPhotos];

    photoUrls.forEach((url) => {
      if (!combinedPhotos.includes(url)) {
        combinedPhotos.push(url);
      }
    });

    const updatedPiano: Piano = {
      ...localPiano,
      photos: combinedPhotos.length > 0 ? combinedPhotos : photoUrls,
      hasCloudPhotos: true
    };

    await savePiano(updatedPiano, true);
  }

  return photoUrls;
}

// ---------------------------------------------------------------------------
// Community Map
//
// A piano is only ever published here if its owner explicitly opts in on that
// specific piano. Published documents live in a separate top-level
// `publicPianos` collection — never the private `users/{uid}/library` tree —
// and only ever contain the small subset of fields defined on
// PublicPianoListing. The private `notes` field, serial number, and username
// are never copied into a public listing.
// ---------------------------------------------------------------------------

export interface ShareToCommunityOptions {
  privacyLevel: CommunityPrivacyLevel;
  publicNote?: string;
  includePhotos?: boolean;
  locationLabel?: string;
}

/**
 * Resolves the Community Map role and blocked status for the current active user.
 * Primary operator is elijah_seabaugh@pianovault.com.
 */
export async function getCurrentUserRole(): Promise<{ role: CommunityRole; isBlocked: boolean; uid: string; email?: string; username?: string }> {
  const uid = getCurrentUserUid();
  const session = getCurrentSession();
  const firebaseUser = auth.currentUser;

  const userEmail = (firebaseUser?.email || session?.username || "").toLowerCase().trim();
  const username = (session?.username || "").toLowerCase().trim();

  // Primary operator check
  if (userEmail === OPERATOR_EMAIL || username === OPERATOR_EMAIL || username === "elijah_seabaugh") {
    return {
      role: "operator",
      isBlocked: false,
      uid: uid || "elijah_seabaugh",
      email: OPERATOR_EMAIL,
      username: username || "elijah_seabaugh"
    };
  }

  if (!uid) {
    return { role: "user", isBlocked: false, uid: "" };
  }

  try {
    const roleDocRef = doc(db, "communityUserRoles", uid);
    const snap = await getDoc(roleDocRef);
    if (snap.exists()) {
      const data = snap.data();
      return {
        role: (data.role as CommunityRole) || "user",
        isBlocked: !!data.isBlocked,
        uid,
        email: data.email || userEmail || undefined,
        username: data.username || username || undefined
      };
    }
  } catch (e) {
    console.warn("Could not fetch user role doc:", e);
  }

  return { role: "user", isBlocked: false, uid, email: userEmail, username };
}

/**
 * Checks whether another public listing already exists for the same physical piano
 * (same brand + serial number), so the UI can warn before creating a second pin.
 * Returns the matching listing, or null if there's no match. Ignores the piano's
 * own existing listing (re-sharing/editing your own piano is never a "duplicate").
 */
export async function checkSerialDuplicate(piano: Piano): Promise<PublicPianoListing | null> {
  const uid = getCurrentUserUid();

  // Check if this exact piano ID is already published in publicPianos
  if (piano.id) {
    try {
      const existingDoc = await getDoc(doc(db, "publicPianos", piano.id));
      if (existingDoc.exists()) {
        const data = existingDoc.data() as Omit<PublicPianoListing, "id">;
        if (data.ownerUid === uid) {
          return { id: existingDoc.id, ...data };
        }
      }
    } catch (e) {
      console.warn("Error checking existing piano doc:", e);
    }
  }

  if (!piano.serialNumber || !piano.brand) return null;
  const hash = await getSerialHash(piano.brand, piano.serialNumber);
  try {
    const q = query(collection(db, "publicPianos"), where("serialHash", "==", hash));
    const snap = await getDocs(q);

    // If the current user already uploaded a piano with this serial, prioritize returning that match
    if (uid) {
      const sameUserMatch = snap.docs.find((d) => d.data().ownerUid === uid && d.id !== piano.id);
      if (sameUserMatch) {
        return { id: sameUserMatch.id, ...(sameUserMatch.data() as Omit<PublicPianoListing, "id">) };
      }
    }

    const diffUserMatch = snap.docs.find((d) => d.id !== piano.id);
    if (!diffUserMatch) return null;
    return { id: diffUserMatch.id, ...(diffUserMatch.data() as Omit<PublicPianoListing, "id">) };
  } catch (e) {
    // Non-fatal: if the duplicate check itself fails (e.g. offline), don't block sharing on it.
    console.warn("Community Map duplicate check failed:", e);
    return null;
  }
}

/**
 * Publishes (or re-publishes, on edit) a piano to the shared Community Map.
 * Throws if the piano is missing the required serial number / year, if the
 * user isn't logged in, or if a location is required but unavailable.
 */
export async function shareToCommunityMap(piano: Piano, options: ShareToCommunityOptions): Promise<Piano> {
  const uid = getCurrentUserUid();
  if (!uid) {
    throw new Error("You must be logged in to share to the Community Map.");
  }

  // Check if user is blocked from uploading
  const roleInfo = await getCurrentUserRole();
  if (roleInfo.isBlocked) {
    throw new Error("Your account has been blocked from uploading to the Community Map by an operator.");
  }

  if (!piano.id) {
    throw new Error("This piano must be saved before it can be shared.");
  }

  // If attempting a new share (not an edit of an already shared listing), prevent re-uploading if this user already uploaded it
  if (!piano.communityShared) {
    const duplicate = await checkSerialDuplicate(piano);
    if (duplicate && duplicate.ownerUid === uid) {
      throw new Error("you already uploaded this piano");
    }
  }

  const eligibility = getCommunityEligibility(piano);
  if (!eligibility.eligible) {
    throw new Error(`Add ${eligibility.missing.join(" and ")} before sharing to the Community Map.`);
  }

  const hasCoords = typeof piano.latitude === "number" && typeof piano.longitude === "number";
  if (options.privacyLevel !== "hidden" && !hasCoords) {
    throw new Error("This piano needs a map location before it can be shared as exact or approximate.");
  }

  let publicLat: number | undefined;
  let publicLng: number | undefined;
  let fuzzedLat: number | undefined;
  let fuzzedLng: number | undefined;

  if (options.privacyLevel === "exact" && hasCoords) {
    publicLat = piano.latitude;
    publicLng = piano.longitude;
  } else if (options.privacyLevel === "fuzzed" && hasCoords) {
    if (typeof piano.communityFuzzedLat === "number" && typeof piano.communityFuzzedLng === "number") {
      fuzzedLat = piano.communityFuzzedLat;
      fuzzedLng = piano.communityFuzzedLng;
    } else {
      const fuzzed = getFuzzedCoords(piano.id, piano.latitude as number, piano.longitude as number);
      fuzzedLat = fuzzed.lat;
      fuzzedLng = fuzzed.lng;
    }
    publicLat = fuzzedLat;
    publicLng = fuzzedLng;
  }
  // privacyLevel === "hidden" -> no coordinates published at all.

  const nowIso = new Date().toISOString();
  const publicNote = truncateNote(options.publicNote);
  const serialHash = piano.serialNumber ? await getSerialHash(piano.brand, piano.serialNumber) : undefined;

  const listing: PublicPianoListing = cleanUndefined({
    id: piano.id,
    ownerUid: uid,
    brand: String(piano.brand || "Unknown").trim(),
    model: String(piano.model || "Unknown").trim(),
    type: String(piano.type || "Upright").trim(),
    year: piano.year ? String(piano.year).trim() : undefined,
    condition: piano.condition ? String(piano.condition).trim() : undefined,
    keys: typeof piano.keys === "number" && !isNaN(piano.keys) ? Number(piano.keys) : (piano.keys ? parseInt(String(piano.keys), 10) || undefined : undefined),
    pedals: typeof piano.pedals === "number" && !isNaN(piano.pedals) ? Number(piano.pedals) : (piano.pedals ? parseInt(String(piano.pedals), 10) || undefined : undefined),
    publicNote,
    photos: options.includePhotos && piano.photos && piano.photos.length > 0 ? piano.photos.slice(0, 3) : undefined,
    privacyLevel: options.privacyLevel,
    latitude: typeof publicLat === "number" && !isNaN(publicLat) ? publicLat : undefined,
    longitude: typeof publicLng === "number" && !isNaN(publicLng) ? publicLng : undefined,
    locationLabel: options.locationLabel?.trim() || undefined,
    sharedAt: piano.communitySharedAt || nowIso,
    updatedAt: nowIso,
    serialHash,
  });

  try {
    const listingRef = doc(db, "publicPianos", piano.id);
    await setDoc(listingRef, listing);
  } catch (e) {
    handleFirestoreError(e, piano.communityShared ? OperationType.UPDATE : OperationType.CREATE, `publicPianos/${piano.id}`);
  }

  const updatedPiano: Piano = {
    ...piano,
    communityShared: true,
    communityPrivacyLevel: options.privacyLevel,
    communityPublicNote: publicNote,
    communityIncludePhotos: !!options.includePhotos,
    communitySharedAt: listing.sharedAt,
    communityUpdatedAt: nowIso,
    communityFuzzedLat: fuzzedLat,
    communityFuzzedLng: fuzzedLng,
  };
  await savePiano(updatedPiano, true);
  return updatedPiano;
}

/** Removes a piano's listing from the Community Map. Always allowed for the owner, any time. */
export async function unshareFromCommunityMap(piano: Piano): Promise<Piano> {
  const uid = getCurrentUserUid();
  if (!uid) {
    throw new Error("You must be logged in to manage Community Map sharing.");
  }
  if (!piano.id) return piano;

  try {
    await deleteDoc(doc(db, "publicPianos", piano.id));
  } catch (e) {
    handleFirestoreError(e, OperationType.DELETE, `publicPianos/${piano.id}`);
  }

  const updatedPiano: Piano = {
    ...piano,
    communityShared: false,
  };
  await savePiano(updatedPiano, true);
  return updatedPiano;
}

/** Fetches all currently-published Community Map listings. Requires an authenticated session. */
export async function fetchCommunityPianos(): Promise<PublicPianoListing[]> {
  const uid = getCurrentUserUid();
  if (!uid) {
    throw new Error("You must be logged in to view the Community Map.");
  }
  try {
    const snap = await getDocs(collection(db, "publicPianos"));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PublicPianoListing, "id">) }));
  } catch (e) {
    handleFirestoreError(e, OperationType.LIST, "publicPianos");
  }
}

/**
 * Files a report against a Community Map listing (e.g. inappropriate content,
 * incorrect/unsafe location, spam). Reports are write-only from the client —
 * they're reviewed out-of-band, not readable back through the app.
 */
export async function reportCommunityPiano(pianoId: string, reason: string, details?: string): Promise<void> {
  const uid = getCurrentUserUid();
  if (!uid) {
    throw new Error("You must be logged in to report a listing.");
  }
  const report: CommunityReport = cleanUndefined({
    pianoId,
    reason,
    details: details?.trim() ? details.trim().slice(0, 500) : undefined,
    reporterUid: uid,
    createdAt: new Date().toISOString(),
  });
  try {
    const reportRef = doc(collection(db, "publicPianoReports"));
    await setDoc(reportRef, report);
  } catch (e) {
    handleFirestoreError(e, OperationType.CREATE, "publicPianoReports");
  }
}

/**
 * Fetches all user reports against Community Map listings.
 * Allowed for Operators and Managers.
 */
export async function fetchCommunityReports(): Promise<CommunityReport[]> {
  const uid = getCurrentUserUid();
  if (!uid) {
    throw new Error("You must be logged in to access moderation reports.");
  }
  try {
    const snap = await getDocs(collection(db, "publicPianoReports"));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommunityReport, "id">) }));
  } catch (e) {
    handleFirestoreError(e, OperationType.LIST, "publicPianoReports");
  }
}

/**
 * Dismisses/ignores a report without deleting the target listing.
 * Allowed for Operators and Managers.
 */
export async function dismissCommunityReport(reportId: string): Promise<void> {
  if (!reportId) return;
  try {
    await deleteDoc(doc(db, "publicPianoReports", reportId));
  } catch (e) {
    handleFirestoreError(e, OperationType.DELETE, `publicPianoReports/${reportId}`);
  }
}

/**
 * Removes a pin/listing from the Community Map and dismisses related reports.
 * Allowed for Operators and Managers.
 */
export async function removeCommunityListingAdmin(pianoId: string): Promise<void> {
  if (!pianoId) return;
  try {
    // 1. Delete the public listing
    await deleteDoc(doc(db, "publicPianos", pianoId));

    // 2. Clean up any reports for this piano
    try {
      const reportsSnap = await getDocs(query(collection(db, "publicPianoReports"), where("pianoId", "==", pianoId)));
      const deletePromises = reportsSnap.docs.map((r) => deleteDoc(r.ref));
      await Promise.all(deletePromises);
    } catch (reportErr) {
      console.warn("Could not clean up reports for removed piano:", reportErr);
    }
  } catch (e) {
    handleFirestoreError(e, OperationType.DELETE, `publicPianos/${pianoId}`);
  }
}

/**
 * Fetches user records, total uploaded listings count, and role/block status.
 * Allowed for Operators only.
 */
export async function fetchCommunityUserRecords(): Promise<CommunityUserRecord[]> {
  const uid = getCurrentUserUid();
  if (!uid) throw new Error("You must be logged in to view community users.");

  try {
    // 1. Fetch public listings to aggregate count per ownerUid
    const listingsSnap = await getDocs(collection(db, "publicPianos"));
    const listings = listingsSnap.docs.map(d => d.data() as PublicPianoListing);
    const userListingCounts: Record<string, number> = {};
    listings.forEach((l) => {
      if (l.ownerUid) {
        userListingCounts[l.ownerUid] = (userListingCounts[l.ownerUid] || 0) + 1;
      }
    });

    // 2. Fetch role records
    let roleDocsMap: Record<string, CommunityUserRecord> = {};
    try {
      const rolesSnap = await getDocs(collection(db, "communityUserRoles"));
      rolesSnap.docs.forEach((d) => {
        const data = d.data();
        roleDocsMap[d.id] = {
          uid: d.id,
          role: data.role || "user",
          isBlocked: !!data.isBlocked,
          username: data.username,
          email: data.email,
          updatedAt: data.updatedAt
        };
      });
    } catch (roleErr) {
      console.warn("Notice: could not load role docs, falling back to listing users", roleErr);
    }

    // 3. Merge all unique user UIDs
    const allUids = Array.from(new Set([...Object.keys(userListingCounts), ...Object.keys(roleDocsMap)]));

    const records: CommunityUserRecord[] = allUids.map((userUid) => {
      const roleRecord = roleDocsMap[userUid];
      const count = userListingCounts[userUid] || 0;

      const isPrimaryOp = roleRecord?.email?.toLowerCase() === OPERATOR_EMAIL ||
                          roleRecord?.username?.toLowerCase() === "elijah_seabaugh" ||
                          userUid === "elijah_seabaugh";

      return {
        uid: userUid,
        username: roleRecord?.username || (userUid.length > 20 ? `User ${userUid.slice(0, 6)}` : userUid),
        email: roleRecord?.email,
        role: isPrimaryOp ? "operator" : (roleRecord?.role || "user"),
        isBlocked: isPrimaryOp ? false : !!roleRecord?.isBlocked,
        listingCount: count,
        updatedAt: roleRecord?.updatedAt
      };
    });

    return records;
  } catch (e) {
    handleFirestoreError(e, OperationType.LIST, "communityUserRoles");
  }
}

/**
 * Updates a user's moderation role and blocked status.
 * Allowed for Operators only.
 */
export async function setCommunityUserRoleAndBlock(
  targetUid: string,
  role: CommunityRole,
  isBlocked: boolean,
  username?: string,
  email?: string
): Promise<void> {
  const uid = getCurrentUserUid();
  if (!uid) throw new Error("Authentication required.");

  try {
    const docRef = doc(db, "communityUserRoles", targetUid);
    const payload: CommunityUserRecord = cleanUndefined({
      uid: targetUid,
      role,
      isBlocked: !!isBlocked,
      username: username?.trim() || undefined,
      email: email?.trim() || undefined,
      updatedAt: new Date().toISOString()
    });
    await setDoc(docRef, payload, { merge: true });
  } catch (e) {
    handleFirestoreError(e, OperationType.WRITE, `communityUserRoles/${targetUid}`);
  }
}

// ---------------------------------------------------------------------------
// Duplicate-serial suggestions & operator listing edits
//
// When a share attempt matches an existing listing's serialHash, the UI offers
// three paths: suggest an info addition, suggest a location update, or post a
// new pin anyway. The first two never touch the existing listing directly —
// they file a report with a proposed change for an operator to review and
// apply. The third creates a normal second listing and also files a report so
// an operator sees both pins together.
// ---------------------------------------------------------------------------

interface SubmitDuplicateSuggestionParams {
  existingListingId: string;
  type: "duplicate_add_info" | "duplicate_update_location";
  proposedChanges: CommunityListingEditableFields;
  details?: string;
}

/** Files a suggested change against an existing listing (never applied automatically). */
export async function submitDuplicateSuggestion(params: SubmitDuplicateSuggestionParams): Promise<void> {
  const uid = getCurrentUserUid();
  if (!uid) {
    throw new Error("You must be logged in to suggest a change.");
  }
  const report: CommunityReport = cleanUndefined({
    pianoId: params.existingListingId,
    reason:
      params.type === "duplicate_add_info"
        ? "Suggested additional information (possible duplicate serial)"
        : "Suggested location update (possible duplicate serial)",
    details: params.details?.trim() ? params.details.trim().slice(0, 500) : undefined,
    reporterUid: uid,
    createdAt: new Date().toISOString(),
    type: params.type,
    proposedChanges: cleanUndefined(params.proposedChanges),
  });
  try {
    const reportRef = doc(collection(db, "publicPianoReports"));
    await setDoc(reportRef, report);
  } catch (e) {
    handleFirestoreError(e, OperationType.CREATE, "publicPianoReports");
  }
}

/** Files an informational report linking a newly-created listing to the existing one it matched on serial. */
export async function flagPossibleDuplicateListing(newListingId: string, existingListingId: string): Promise<void> {
  const uid = getCurrentUserUid();
  if (!uid) return; // best-effort — don't block the share that already succeeded
  const report: CommunityReport = cleanUndefined({
    pianoId: newListingId,
    reason: "Shared as a new listing despite matching an existing listing's serial number",
    reporterUid: uid,
    createdAt: new Date().toISOString(),
    type: "duplicate_new_listing" as CommunityReportType,
    relatedPianoId: existingListingId,
  });
  try {
    const reportRef = doc(collection(db, "publicPianoReports"));
    await setDoc(reportRef, report);
  } catch (e) {
    console.warn("Could not file duplicate-listing report:", e);
  }
}

/**
 * Directly edits a public listing's content fields. Allowed for operators (and,
 * per Firestore rules, the listing's own owner) — ownerUid can never be changed
 * through this path.
 */
export async function updateCommunityListingAdmin(pianoId: string, changes: CommunityListingEditableFields): Promise<void> {
  const uid = getCurrentUserUid();
  if (!uid) throw new Error("Authentication required.");
  try {
    const listingRef = doc(db, "publicPianos", pianoId);
    const snap = await getDoc(listingRef);
    if (!snap.exists()) throw new Error("This listing no longer exists.");
    const current = snap.data() as PublicPianoListing;
    const updated: PublicPianoListing = cleanUndefined({
      ...current,
      ...changes,
      id: pianoId,
      ownerUid: current.ownerUid, // never reassignable through this path
      updatedAt: new Date().toISOString(),
    });
    await setDoc(listingRef, updated);
  } catch (e) {
    handleFirestoreError(e, OperationType.UPDATE, `publicPianos/${pianoId}`);
  }
}

/** Applies a suggestion report's (possibly operator-edited) changes to its target listing, then resolves the report. */
export async function applyReportSuggestion(report: CommunityReport, changes: CommunityListingEditableFields): Promise<void> {
  await updateCommunityListingAdmin(report.pianoId, changes);
  if (report.id) {
    await dismissCommunityReport(report.id);
  }
}
