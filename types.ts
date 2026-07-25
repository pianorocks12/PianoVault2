/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Piano {
  id?: string;
  brand: string;
  model: string;
  type: string; // "Grand" | "Upright" | "Console" | "Spinet" | "Digital" | "Player" | "Other"
  size: string;
  serialNumber: string;
  year: string; // optional or empty
  finishColor: string;
  keys: number; // e.g., 88, 85, 76
  pedals: number; // e.g., 3, 2, 1, 0
  location: string;
  dateSeen: string; // YYYY-MM-DD
  datePlayed: string; // YYYY-MM-DD
  seen: boolean;
  played: boolean;
  rating: number; // 1-10
  condition: string; // "New" | "Mint" | "Excellent" | "Good" | "Fair" | "Poor"
  notes: string;
  tags: string[];
  favorite: boolean;
  photos: string[]; // Base64 data URLs
  createdAt: string;
  updatedAt?: string;
  deleted?: boolean;
  needsSync?: boolean;
  hasCloudPhotos?: boolean;
  cloudPhotoCount?: number;

  // Digital Piano specific fields
  series?: string;
  keyAction?: string;
  keyMaterial?: string;
  escapementSimulation?: boolean;
  hasSpeakers?: boolean;

  // Connectivity
  midi?: boolean;
  usbMidi?: boolean;
  usbAudio?: boolean;
  bluetoothMidi?: boolean;
  bluetoothAudio?: boolean;
  wifi?: boolean;
  lineOut?: boolean;
  lineIn?: boolean;
  headphoneJacks?: boolean;
  microphoneInput?: boolean;
  sustainPedalInput?: boolean;
  triplePedalSupport?: boolean;

  // Features
  touchScreen?: boolean;
  lcdDisplay?: boolean;
  recordingFunction?: boolean;
  metronome?: boolean;
  rhythmStyles?: boolean;
  autoAccompaniment?: boolean;
  splitMode?: boolean;
  dualVoice?: boolean;
  layerMode?: boolean;
  lessonMode?: boolean;
  transpose?: boolean;
  tuningAdjustment?: boolean;

  // Cabinet
  cabinetStyle?: string;

  // Geolocation Map coordinates
  latitude?: number;
  longitude?: number;
  locationName?: string;
  locationTimestamp?: string;

  // Tuning Log
  tuned?: boolean;
  tuningLogs?: TuningEntry[];

  // Community Map sharing (local cache of what's published to the shared/public map)
  communityShared?: boolean;
  communityPrivacyLevel?: CommunityPrivacyLevel; // "exact" | "fuzzed" | "hidden"
  communityPublicNote?: string; // separate from private `notes` — this is the only note text ever made public
  communityIncludePhotos?: boolean;
  communitySharedAt?: string;
  communityUpdatedAt?: string;
  // Persisted fuzzed coordinates so the public pin doesn't jump around between shares
  communityFuzzedLat?: number;
  communityFuzzedLng?: number;
}

/**
 * How precisely a shared piano's location is shown on the Community Map.
 * - exact: true coordinates are shown
 * - fuzzed: a randomized point within ~100-150m is shown, stable across re-shares
 * - hidden: no pin at all; only an optional free-text location label (e.g. "Downtown neighborhood") is shown
 */
export type CommunityPrivacyLevel = "exact" | "fuzzed" | "hidden";

/**
 * The public-facing document stored in the shared `publicPianos` Firestore collection.
 * This is intentionally a small, separate subset of a Piano's fields — private fields
 * (serial number, exact private notes, owner identity beyond an opaque uid) are never
 * copied here.
 */
export interface PublicPianoListing {
  id: string; // same id as the source Piano document
  ownerUid: string; // used only for Firestore rule ownership checks; never displayed
  brand: string;
  model: string;
  type: string;
  year?: string;
  condition?: string;
  keys?: number;
  pedals?: number;
  publicNote?: string; // from communityPublicNote, max 500 chars — never the private `notes` field
  photos?: string[]; // only present if the owner opted in via communityIncludePhotos
  privacyLevel: CommunityPrivacyLevel;
  latitude?: number; // present unless privacyLevel === "hidden"
  longitude?: number;
  locationLabel?: string; // owner-editable free text, e.g. "Riverside neighborhood"
  sharedAt: string;
  updatedAt: string;
  // Hash of normalized brand+serial, used only to detect "this same physical piano
  // is already listed" before publishing. Never the raw serial number.
  serialHash?: string;
}

/** A user report flagging a public community map listing for review. */
export type CommunityReportType =
  | "flag" // plain user report against a listing
  | "duplicate_add_info" // suggestion: add/correct info on an existing listing
  | "duplicate_update_location" // suggestion: update location on an existing listing
  | "duplicate_new_listing"; // informational: a second listing was created despite a serial match

/** The subset of a public listing's fields an operator (or a suggestion) can propose changing. */
export interface CommunityListingEditableFields {
  brand?: string;
  model?: string;
  type?: string;
  year?: string;
  condition?: string;
  keys?: number;
  pedals?: number;
  publicNote?: string;
  locationLabel?: string;
  privacyLevel?: CommunityPrivacyLevel;
  latitude?: number;
  longitude?: number;
}

export interface CommunityReport {
  id?: string;
  pianoId: string; // the listing this report concerns (existing listing for suggestions; the new listing for duplicate_new_listing)
  reason: string;
  details?: string;
  reporterUid: string;
  createdAt: string;
  type?: CommunityReportType; // defaults to "flag" when absent (plain reports filed before this feature)
  relatedPianoId?: string; // for duplicate_* types: the other listing involved in the match
  proposedChanges?: CommunityListingEditableFields; // for duplicate_add_info / duplicate_update_location suggestions
}

export type CommunityRole = "operator" | "manager" | "user";

export interface CommunityUserRecord {
  uid: string;
  username?: string;
  email?: string;
  role: CommunityRole;
  isBlocked?: boolean;
  listingCount?: number;
  updatedAt?: string;
}

export interface TuningEntry {
  id: string;
  dateTuned: string; // YYYY-MM-DD
  notes?: string;
}

export interface FormCustomizationSettings {
  enableTunerLogs?: boolean; // Default: false
  showSerialNumber?: boolean; // Default: true
  showYearBuilt?: boolean; // Default: true
  showDimensionsSize?: boolean; // Default: true
  showFinishColor?: boolean; // Default: true
  showKeysPedals?: boolean; // Default: true
  showCondition?: boolean; // Default: true
  showRating?: boolean; // Default: true
  showSeenPlayedDates?: boolean; // Default: true
  showFavoriteToggle?: boolean; // Default: true
  showNotesTags?: boolean; // Default: true
  showPhotos?: boolean; // Default: true
  showMapLocation?: boolean; // Default: true
  showEstimatedValue?: boolean; // Default: true
}

export function getFormCustomization(settings?: AppSettings): Required<FormCustomizationSettings> {
  return {
    enableTunerLogs: false,
    showSerialNumber: true,
    showYearBuilt: true,
    showDimensionsSize: true,
    showFinishColor: true,
    showKeysPedals: true,
    showCondition: true,
    showRating: true,
    showSeenPlayedDates: true,
    showFavoriteToggle: true,
    showNotesTags: true,
    showPhotos: true,
    showMapLocation: true,
    showEstimatedValue: true,
    ...settings?.formCustomization,
  };
}

export interface UserSession {
  username: string;
  isLoggedIn: boolean;
}

export interface SyncHistoryItem {
  id: string;
  timestamp: string;
  uploaded: number;
  downloaded: number;
  deleted: number;
  conflicts: number;
  durationMs: number;
  status: "success" | "error";
  errorMessage?: string;
}

export interface Achievement {
  id: string;
  title: string;          // Current tier name or overall title
  description: string;    // Current tier description
  category: string;
  icon: string;           // Name of Lucide icon
  unlocked: boolean;      // True if at least the first tier is unlocked
  unlockedAt?: string;    // Timestamp of the first unlock or latest unlock

  // Tiered Progression properties
  currentTierIndex: number;  // 0-indexed, -1 if no tiers unlocked yet
  totalTiers: number;
  tiers: {
    name: string;
    goal: number;
    unlocked: boolean;
    unlockedAt?: string;
  }[];
  currentProgress: number;
  nextTierGoal: number;
  nextTierName: string;
  isFullyCompleted: boolean;
  completionPercentage: number;

  // Hidden achievement properties
  isHidden?: boolean;
  originalTitle?: string;
  originalDescription?: string;
  originalIcon?: string;
  originalCategory?: string;
}

export interface AppSettings {
  theme: "light" | "dark";
  accentColor: string; // Hex color code
  animations: boolean;
  premiumThemeId?: string; // ID of the premium gallery theme
  woodGrainPattern?: string; // Custom selected wood grain pattern
  woodGrainOpacity?: number; // Custom selected wood grain opacity (default 0.22)
  cardOpacity?: number; // Custom selected card opacity / frosted glass transparency (default 0.60)
  formCustomization?: FormCustomizationSettings;
}

export interface AppBackup {
  pianos: Piano[];
  settings: AppSettings;
  achievements: { id: string; unlocked: boolean; unlockedAt?: string }[];
  backupDate: string;
  version: string;
}

export interface PatchNoteEntry {
  version: string;
  date: string;
  title: string;
  summary: string;
  changes: string[];
}

/**
 * Formats a string date (usually YYYY-MM-DD) into "Month Day Year" format.
 * E.g., "2026-07-13" -> "July 13, 2026"
 */
export function formatDateMonthDayYear(dateStr?: string): string {
  if (!dateStr) return "N/A";
  try {
    const parts = dateStr.split("-");
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1; // 0-based
      const day = parseInt(parts[2], 10);
      const date = new Date(year, month, day);
      if (!isNaN(date.getTime())) {
        return date.toLocaleDateString("en-US", {
          month: "long",
          day: "numeric",
          year: "numeric"
        });
      }
    }
    const date = new Date(dateStr);
    if (!isNaN(date.getTime())) {
      return date.toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric"
      });
    }
  } catch (e) {
    console.error("Error parsing date", e);
  }
  return dateStr;
}


