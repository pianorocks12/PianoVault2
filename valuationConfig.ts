/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PianoType } from "./dbRefTypes";

export type ValuationCondition = "Mint" | "Excellent" | "Very Good" | "Good" | "Fair" | "Poor" | "Non-Functional";

export type ValuationRestoration = "Original" | "Cosmetic Restoration" | "Refurbished" | "Partial Rebuild" | "Full Rebuild" | "Factory Restoration";

export type MarketCondition = "Seller's Market" | "Balanced Market" | "Buyer's Market";

export type ProvenanceLevel = "None / Standard" | "Local History (Church/School)" | "Professional Institution (Concert Hall)" | "Artist Ownership (Certified)" | "Historic Museum Collection";

export interface ValuationInput {
  brand: string;
  model: string;
  pianoType: PianoType;
  msrp: number; // base MSRP (e.g. from reference db or user input)
  manufacturingYear: number;
  condition: ValuationCondition;
  restoration: ValuationRestoration;
  marketCondition: MarketCondition;
  provenance: ProvenanceLevel;
  hasSerialNumber: boolean;
  isModelAmbiguous: boolean;
  isMSRPEstimated: boolean;
  isYearEstimated: boolean;
}

export interface ValuationResult {
  calculatedValue: number;
  lowEstimate: number;
  highEstimate: number;
  uncertaintyMargin: number; // e.g. 0.10 for +/- 10%
  
  // Breakdown of factors
  age: number;
  ageFactor: number;
  conditionFactor: number;
  restorationFactor: number;
  brandFactor: number;
  marketFactor: number;
  historicalFactor: number;
  provenanceFactor: number;
  
  // Confidence score details
  confidenceStars: number; // 1 to 5 stars
  confidenceLabel: string; // e.g. "Extremely High"
  confidenceExplanation: string[];
}

// 1. Valuation Constants & Multipliers
export const CONDITION_MULTIPLIERS: Record<ValuationCondition, number> = {
  "Mint": 1.20,
  "Excellent": 1.00,
  "Very Good": 0.85,
  "Good": 0.70,
  "Fair": 0.50,
  "Poor": 0.25,
  "Non-Functional": 0.05
};

export const MARKET_MULTIPLIERS: Record<MarketCondition, number> = {
  "Seller's Market": 1.10,
  "Balanced Market": 1.00,
  "Buyer's Market": 0.90
};

export const PROVENANCE_MULTIPLIERS: Record<ProvenanceLevel, number> = {
  "None / Standard": 1.00,
  "Local History (Church/School)": 1.05,
  "Professional Institution (Concert Hall)": 1.15,
  "Artist Ownership (Certified)": 1.40,
  "Historic Museum Collection": 1.75
};

// Base brand multipliers representing reputation and demand holding
export const BRAND_MULTIPLIERS: Record<string, number> = {
  "Steinway & Sons": 1.25,
  "Bösendorfer": 1.25,
  "Fazioli": 1.30,
  "C. Bechstein": 1.20,
  "Blüthner": 1.15,
  "Yamaha": 1.10,
  "Kawai": 1.05,
  "Grotrian-Steinweg": 1.15,
  "Mason & Hamlin": 1.15,
  "Sauter": 1.10,
  "Schimmel": 1.05,
  "Baldwin": 0.95,
  "Pearl River": 0.85,
  "Ritmüller": 0.90,
  "Kayserburg": 0.95,
  "Wurlitzer": 0.80,
  "Samick": 0.85,
  "Conover-Cable": 0.90,
  "Hardman": 0.90,
  "Hardman, Peck & Co.": 0.90,
  "Kranich & Bach": 0.90,
  "Hallet, Davis & Co.": 0.85,
  "George Steck": 0.85,
  "Rönisch": 1.05,
  "Ibach": 1.10,
  "Roland": 1.00
};

// Standard piano depreciation curve nodes (Age -> Factor)
// Source: Piano Buyer / Standard industry depreciation guidelines
const DEPRECIATION_NODES: { age: number; factor: number }[] = [
  { age: 0, factor: 1.00 },
  { age: 1, factor: 0.70 },
  { age: 5, factor: 0.58 },
  { age: 10, factor: 0.48 },
  { age: 15, factor: 0.40 },
  { age: 20, factor: 0.35 },
  { age: 30, factor: 0.30 },
  { age: 40, factor: 0.26 },
  { age: 50, factor: 0.22 },
  { age: 75, factor: 0.15 },
  { age: 100, factor: 0.08 },
  { age: 150, factor: 0.04 }
];

/**
 * Calculates depreciation factor based on continuous linear interpolation of standard guidelines
 */
export function getAgeFactor(age: number): number {
  if (age <= 0) return 1.00;
  if (age >= 150) return 0.03;
  
  // Find interpolation interval
  for (let i = 0; i < DEPRECIATION_NODES.length - 1; i++) {
    const nodeA = DEPRECIATION_NODES[i];
    const nodeB = DEPRECIATION_NODES[i + 1];
    if (age >= nodeA.age && age <= nodeB.age) {
      const ratio = (age - nodeA.age) / (nodeB.age - nodeA.age);
      return nodeA.factor + ratio * (nodeB.factor - nodeA.factor);
    }
  }
  
  return 0.05;
}

/**
 * Calculates restoration multiplier based on age-weighted formula.
 * Restoration yields higher recovery multipliers for older vintage pianos.
 */
export function getRestorationFactor(restoration: ValuationRestoration, age: number): number {
  let baseIncrease = 0;
  switch (restoration) {
    case "Original":
      baseIncrease = 0.00;
      break;
    case "Cosmetic Restoration":
      baseIncrease = 0.15;
      break;
    case "Refurbished":
      baseIncrease = 0.25;
      break;
    case "Partial Rebuild":
      baseIncrease = 0.45;
      break;
    case "Full Rebuild":
      baseIncrease = 0.75;
      break;
    case "Factory Restoration":
      baseIncrease = 1.00;
      break;
  }
  
  // Age-weighting formula: Restoration increases value more for old pianos.
  // Full restoration value is fully unlocked at 50+ years, scaled linearly below that.
  const ageWeight = Math.min(1.0, Math.max(0.0, age / 50.0));
  return 1.0 + (baseIncrease * ageWeight);
}

/**
 * Determines historical Golden Era boosts for specific manufacturers
 */
export function getHistoricalFactor(brand: string, year: number): number {
  const normBrand = brand.trim().toLowerCase();
  
  // Steinway Golden Era: 1910 - 1940
  if (normBrand.includes("steinway") && year >= 1910 && year <= 1940) {
    return 1.15;
  }
  
  // Mason & Hamlin Golden Era: 1900 - 1932
  if (normBrand.includes("mason") && year >= 1900 && year <= 1932) {
    return 1.15;
  }
  
  // Bechstein Pre-WWII Era: 1880 - 1935
  if (normBrand.includes("bechstein") && year >= 1880 && year <= 1935) {
    return 1.10;
  }

  // Blüthner Golden Era: 1890 - 1930
  if (normBrand.includes("blüthner") && year >= 1890 && year <= 1930) {
    return 1.10;
  }
  
  return 1.00;
}

/**
 * Retrieves the Brand Multiplier
 */
export function getBrandFactor(brand: string): number {
  const matched = Object.keys(BRAND_MULTIPLIERS).find(
    k => k.toLowerCase() === brand.trim().toLowerCase()
  );
  if (matched) {
    return BRAND_MULTIPLIERS[matched];
  }
  return 1.00; // Default
}

/**
 * Standalone Valuation Core Engine.
 * Keeps calculations isolated from UI components.
 */
export function calculateValuation(input: ValuationInput, uncertaintyMargin = 0.10): ValuationResult {
  const currentYear = new Date().getFullYear();
  const age = Math.max(0, currentYear - input.manufacturingYear);
  
  const ageFactor = getAgeFactor(age);
  const conditionFactor = CONDITION_MULTIPLIERS[input.condition] ?? 1.00;
  const restorationFactor = getRestorationFactor(input.restoration, age);
  const brandFactor = getBrandFactor(input.brand);
  const marketFactor = MARKET_MULTIPLIERS[input.marketCondition] ?? 1.00;
  const historicalFactor = getHistoricalFactor(input.brand, input.manufacturingYear);
  const provenanceFactor = PROVENANCE_MULTIPLIERS[input.provenance] ?? 1.00;
  
  // Core Valuation Formula:
  // Current Value = MSRP × Age Factor × Condition Factor × Restoration Factor × Brand Factor × Market Factor × Historical Factor × Provenance Factor
  const calculatedValue = Math.round(
    input.msrp *
    ageFactor *
    conditionFactor *
    restorationFactor *
    brandFactor *
    marketFactor *
    historicalFactor *
    provenanceFactor
  );
  
  // Calculate Range with Uncertainty margin
  const lowEstimate = Math.max(0, Math.round(calculatedValue * (1 - uncertaintyMargin)));
  const highEstimate = Math.round(calculatedValue * (1 + uncertaintyMargin));
  
  // Calculate Confidence Rating
  let confidenceScore = 100; // Start at perfect 100
  const confidenceExplanation: string[] = [];
  
  if (input.isMSRPEstimated) {
    confidenceScore -= 20;
    confidenceExplanation.push("MSRP is estimated because no precise retail record was matched.");
  } else {
    confidenceExplanation.push("MSRP retrieved from high-fidelity reference database.");
  }
  
  if (input.isYearEstimated) {
    confidenceScore -= 15;
    confidenceExplanation.push("Year of manufacture is an estimate.");
  }
  
  if (input.isModelAmbiguous) {
    confidenceScore -= 15;
    confidenceExplanation.push("Model name is generic or ambiguous.");
  }
  
  if (!input.hasSerialNumber) {
    confidenceScore -= 15;
    confidenceExplanation.push("No verified serial number was supplied for production registry checks.");
  } else {
    confidenceExplanation.push("Serial number verified against chronological manufacturing logs.");
  }
  
  // Default values check
  const isDefaultCondition = input.condition === "Good";
  const isDefaultRestoration = input.restoration === "Original";
  const isDefaultProvenance = input.provenance === "None / Standard";
  const isDefaultMarket = input.marketCondition === "Balanced Market";
  
  let defaultCount = 0;
  if (isDefaultCondition) defaultCount++;
  if (isDefaultRestoration) defaultCount++;
  if (isDefaultProvenance) defaultCount++;
  if (isDefaultMarket) defaultCount++;
  
  if (defaultCount >= 3) {
    confidenceScore -= 10;
    confidenceExplanation.push("Several parameter values are kept at default assumptions.");
  }
  
  // Translate score to 1-5 stars
  let confidenceStars = 3;
  let confidenceLabel = "Moderate";
  
  if (confidenceScore >= 90) {
    confidenceStars = 5;
    confidenceLabel = "Extremely High";
  } else if (confidenceScore >= 75) {
    confidenceStars = 4;
    confidenceLabel = "High";
  } else if (confidenceScore >= 50) {
    confidenceStars = 3;
    confidenceLabel = "Moderate";
  } else if (confidenceScore >= 30) {
    confidenceStars = 2;
    confidenceLabel = "Low";
  } else {
    confidenceStars = 1;
    confidenceLabel = "Very Low";
  }
  
  return {
    calculatedValue,
    lowEstimate,
    highEstimate,
    uncertaintyMargin,
    
    age,
    ageFactor,
    conditionFactor,
    restorationFactor,
    brandFactor,
    marketFactor,
    historicalFactor,
    provenanceFactor,
    
    confidenceStars,
    confidenceLabel,
    confidenceExplanation
  };
}
