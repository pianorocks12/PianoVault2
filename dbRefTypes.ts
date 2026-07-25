/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface RefManufacturer {
  brand: string;         // Unique identifier & Brand Name (e.g., "Steinway & Sons")
  country?: string;      // Country of origin (for future expansion)
  foundedYear?: number;   // Year of foundation (for future expansion)
  notes?: string;        // Optional general brand remarks
}

export type PianoType = "Grand" | "Upright" | "Console" | "Spinet" | "Digital" | "Digital Piano" | "Other";

export interface RefModel {
  id: string;                   // UUID or composite unique key
  brand: string;                // Brand reference (Foreign Key to RefManufacturer)
  modelName: string;            // Model designation (e.g., "Model D-274", "U3")
  pianoType: PianoType;
  
  // Dimensions - Grand (Length)
  grandLengthInches?: number;
  grandLengthCm?: number;
  
  // Dimensions - Upright / Console / Spinet (Height)
  uprightHeightInches?: number;
  uprightHeightCm?: number;
  
  notes?: string;               // Optional model-specific description
  
  // Estimated price fields
  estimatedPriceMin?: number;
  estimatedPriceMax?: number;
  priceYear?: number;
  
  /**
   * Future Expansion Dictionary:
   * Allows adding extra specifications (e.g. keyboard scale, weight, soundboard material, action type)
   * dynamically at runtime without breaking structural database schemas or requiring migration scripts.
   */
  attributes?: Record<string, any>;
}

export interface RefPrice {
  modelId: string;
  brand: string;
  modelName: string;
  estimatedPriceMin: number;
  estimatedPriceMax: number;
  priceYear: number;
}

export interface RefSerialNumber {
  id: string;               // Unique database primary key
  brand: string;            // Brand reference (Foreign Key to RefManufacturer)
  year: number;             // Calendar year
  startingSerial: string | number;   // Starting numeric or alphanumeric serial number for that year
  endingSerial?: string | number;    // Ending numeric or alphanumeric serial number (nullable if unknown or last year)
}

export interface ImportResult {
  success: boolean;
  insertedManufacturers: number;
  insertedModels: number;
  insertedSerialNumbers: number;
  errors: string[];
  warnings: string[];
}
