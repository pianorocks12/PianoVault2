/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { Piano } from "./types";

// ============================================================================
// 1. CENTRALIZED ALIAS DICTIONARY
// ============================================================================
// Maps canonical terms or categories to alternative names, model series,
// or nicknames. Used for bi-directional search expansion.
export const SEARCH_ALIASES: Record<string, string[]> = {
  "Model D": ["d274", "d-274", "concert grand", "concert", "model d", "d"],
  "Model C": ["c227", "c-227", "semi-concert grand", "semi-concert"],
  "Model B": ["b211", "b-211", "music room grand", "music room"],
  "Model A": ["a188", "a-188", "parlor grand", "parlor"],
  "Model O": ["o180", "o-180", "parlor grand", "parlor"],
  "Model L": ["l179", "l-179", "baby grand"],
  "Model M": ["m170", "m-170", "baby grand"],
  "Model S": ["s155", "s-155", "baby grand"],
  "Imperial": ["290", "imperial 290", "97 keys", "extra bass keys"],
  "Concert Grand": ["concert", "concertgrand", "d274", "290", "sk-ex", "cfx", "sd-10", "d 282", "mistral", "cc", "model 1"],
  "Baby Grand": ["babygrand", "s155", "m170", "l179", "gl-10", "gl10", "gb1k", "model 50", "cupid"],
  "Parlor Grand": ["parlor", "parlorgrand", "o180", "a188", "rx-2", "rx2", "gx-2", "gx2", "model 57"],
  "Studio Upright": ["studioupright", "u1", "k-300", "k300", "js-121", "model 45", "up121"],
  "Professional Upright": ["professionalupright", "u3", "k-500", "k500", "concert 8", "js-131", "model 50", "up125", "u300", "u30a"],
  "Spinet": ["spinet", "acrosonic spinet"],
  "Console": ["console", "acrosonic console", "vertichord", "model 34", "up115"],
  "Electric": ["digital", "midi", "hybrid", "clavinova"],
  "Hybrid": ["avantgrand", "novus", "hybrid"],
  "Player Piano": ["player", "disklavier", "spirio", "pianola", "player piano"],
  "Silent Piano": ["silent", "anytime", "transacoustic", "silent piano"],
  "Transposing Piano": ["transpose", "transposing", "transposing piano"]
};

// ============================================================================
// 2. TEXT NORMALIZATION MODULE
// ============================================================================
// Cleans strings to ignore capitalization, accents, punctuation, hyphens, and spaces.
export function normalizeText(text: string): string {
  if (!text) return "";
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // Strip accents/diacritics
    .replace(/['’\"`\-–—_]/g, "") // Remove hyphens, apostrophes, quotes
    .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, "") // Remove other punctuation
    .replace(/\s+/g, " ") // Normalize multiple whitespace characters
    .trim();
}

export function stripAllSpacingAndFormatting(text: string): string {
  return normalizeText(text).replace(/\s+/g, "");
}

// ============================================================================
// 3. EDIT DISTANCE (FUZZY MATCHING) MODULE
// ============================================================================
// Computes Levenshtein distance between two strings.
export function getEditDistance(a: string, b: string): number {
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const matrix: number[][] = [];

  // Increment along the first column of each row
  for (let i = 0; i <= b.length; i++) {
    matrix[i] = [i];
  }

  // Increment each column in the first row
  for (let j = 0; j <= a.length; j++) {
    matrix[0][j] = j;
  }

  // Fill in the rest of the matrix
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1, // substitution
          matrix[i][j - 1] + 1,     // insertion
          matrix[i - 1][j] + 1      // deletion
        );
      }
    }
  }

  return matrix[b.length][a.length];
}

// Checks if a query token fuzzy-matches any word in the target string
export function checkFuzzyWordMatch(queryToken: string, targetString: string): boolean {
  if (queryToken.length < 3) return false; // Skip short words to prevent excessive noise
  const targetWords = targetString.toLowerCase().split(/\s+/).map(w => normalizeText(w)).filter(Boolean);
  
  for (const word of targetWords) {
    if (Math.abs(queryToken.length - word.length) > 2) continue; // Length diff heuristic optimization
    
    const dist = getEditDistance(queryToken, word);
    // Threshold increases with token length to allow natural spelling tolerances
    const threshold = queryToken.length <= 4 ? 1 : 2;
    if (dist <= threshold) {
      return true;
    }
  }
  return false;
}

// ============================================================================
// 4. PRECOMPUTED INDEXING MODULE
// ============================================================================
// Pre-normalizes piano records to avoid repeated normalization on every keystroke.
export interface NormalizedPiano {
  piano: Piano;
  brandNorm: string;
  brandNormStripped: string;
  modelNorm: string;
  modelNormStripped: string;
  typeNorm: string;
  sizeNorm: string;
  serialNorm: string;
  yearNorm: string;
  finishNorm: string;
  locationNorm: string;
  notesNorm: string;
  tagsNorm: string[];
  allMetadataNorm: string;
}

export function precomputeSearchIndex(pianos: Piano[]): NormalizedPiano[] {
  return pianos.map((p) => {
    const brandN = normalizeText(p.brand);
    const modelN = normalizeText(p.model);
    const typeN = normalizeText(p.type);
    const sizeN = normalizeText(p.size);
    const serialN = normalizeText(p.serialNumber || "");
    const yearN = normalizeText(p.year || "");
    const finishN = normalizeText(p.finishColor || "");
    const locationN = normalizeText(p.location || "");
    const notesN = normalizeText(p.notes || "");
    const tagsN = (p.tags || []).map(t => normalizeText(t));

    // Combine other miscellaneous specifications for deep metadata matching
    const digitalSpecs = [
      p.series, p.keyAction, p.keyMaterial, p.cabinetStyle,
      p.midi ? "midi" : "", p.usbMidi ? "usb" : "", p.bluetoothMidi ? "bluetooth" : ""
    ].filter(Boolean).map(s => normalizeText(s));

    const allMetadata = [
      brandN, modelN, typeN, sizeN, serialN, yearN, finishN, locationN,
      ...tagsN, ...digitalSpecs
    ].join(" ");

    return {
      piano: p,
      brandNorm: brandN,
      brandNormStripped: stripAllSpacingAndFormatting(p.brand),
      modelNorm: modelN,
      modelNormStripped: stripAllSpacingAndFormatting(p.model),
      typeNorm: typeN,
      sizeNorm: sizeN,
      serialNorm: serialN,
      yearNorm: yearN,
      finishNorm: finishN,
      locationNorm: locationN,
      notesNorm: notesN,
      tagsNorm: tagsN,
      allMetadataNorm: allMetadata
    };
  });
}

// ============================================================================
// 5. INTELLIGENT SCORING MODULE
// ============================================================================
// Computes a search relevance score for a piano given a raw query.
// Incorporates the Exact/Prefix/Partial/Fuzzy pipeline and Search Aliases.
export function scorePiano(np: NormalizedPiano, rawQuery: string): number {
  const normQuery = normalizeText(rawQuery);
  if (!normQuery) return 0;

  const strippedQuery = stripAllSpacingAndFormatting(rawQuery);
  const queryTokens = normQuery.split(/\s+/).filter(Boolean);
  if (queryTokens.length === 0) return 0;

  let score = 0;

  // 1. EXACT BRAND + MODEL COMBINATION (Score ceiling: 2000)
  const combinedBrandModel = np.brandNormStripped + np.modelNormStripped;
  const combinedModelBrand = np.modelNormStripped + np.brandNormStripped;
  if (combinedBrandModel === strippedQuery || combinedModelBrand === strippedQuery) {
    score += 2000;
  }

  // 2. EXACT MODEL MATCH (Score: 1500)
  if (np.modelNormStripped === strippedQuery) {
    score += 1500;
  }

  // 3. EXACT BRAND MATCH (Score: 1200)
  if (np.brandNormStripped === strippedQuery) {
    score += 1200;
  }

  // 4. PREFIX MATCHES ON CORE FIELDS
  if (np.brandNormStripped.startsWith(strippedQuery)) {
    score += 700;
  }
  if (np.modelNormStripped.startsWith(strippedQuery)) {
    score += 750;
  }

  // 5. BI-DIRECTIONAL ALIAS EXPANSION MATCHING
  // Check if query triggers an alias mapped to this piano's model or tags
  for (const [canonical, aliases] of Object.entries(SEARCH_ALIASES)) {
    const canonicalNorm = stripAllSpacingAndFormatting(canonical);
    
    // Scenario A: User types an alias (e.g. "D274"), matches piano's model (canonical e.g. "Model D-274")
    const isAliasQuery = aliases.some(a => stripAllSpacingAndFormatting(a) === strippedQuery);
    if (isAliasQuery) {
      if (
        np.modelNorm.includes(canonicalNorm) || 
        np.typeNorm.includes(canonicalNorm) || 
        np.tagsNorm.some(t => t.includes(canonicalNorm))
      ) {
        score += 850; // High alias match boost
      }
    }

    // Scenario B: User types canonical (e.g. "Model D"), matches piano with alias-specific data (e.g. "D-274")
    if (strippedQuery === canonicalNorm) {
      const hasAliasInSpecs = aliases.some(alias => {
        const aliasNorm = stripAllSpacingAndFormatting(alias);
        return np.modelNorm.includes(aliasNorm) || np.allMetadataNorm.includes(aliasNorm);
      });
      if (hasAliasInSpecs) {
        score += 800;
      }
    }
  }

  // 6. TOKEN-BY-TOKEN FIELD ANALYSIS (Allows multi-word matches across fields)
  let matchedAllTokens = true;

  for (const token of queryTokens) {
    let tokenMatched = false;

    // A. Brand Token Match
    if (np.brandNorm.includes(token)) {
      score += np.brandNorm === token ? 400 : 200;
      tokenMatched = true;
    }
    // B. Model Token Match
    else if (np.modelNorm.includes(token)) {
      score += np.modelNorm === token ? 450 : 250;
      tokenMatched = true;
    }
    // C. Type Token Match
    else if (np.typeNorm.includes(token)) {
      score += 150;
      tokenMatched = true;
    }
    // D. Tags Token Match
    else if (np.tagsNorm.some(t => t.includes(token))) {
      score += 120;
      tokenMatched = true;
    }
    // E. Metadata (Serial/Year/Finish/Location) Token Match
    else if (np.allMetadataNorm.includes(token)) {
      score += 100;
      tokenMatched = true;
    }
    // F. Notes Token Match
    else if (np.notesNorm.includes(token)) {
      score += 50;
      tokenMatched = true;
    }
    // G. Fuzzy Spellings Fallback
    else {
      // Check Brand Fuzzy spelling
      if (checkFuzzyWordMatch(token, np.piano.brand)) {
        score += 350;
        tokenMatched = true;
      }
      // Check Model Fuzzy spelling
      else if (checkFuzzyWordMatch(token, np.piano.model)) {
        score += 300;
        tokenMatched = true;
      }
    }

    if (!tokenMatched) {
      matchedAllTokens = false;
    }
  }

  // Large bonus if all tokens of a multi-word search are matched across any specs
  if (matchedAllTokens && queryTokens.length > 1) {
    score += 500;
  }

  return score;
}

// ============================================================================
// 6. SEARCH SUGGESTIONS GENERATOR
// ============================================================================
// Suggests completions dynamically based on current user inputs.
export function getSearchSuggestions(pianos: Piano[], query: string): string[] {
  const norm = normalizeText(query);
  if (!norm || norm.length < 2) return [];

  const suggestions = new Set<string>();

  // Extract candidate suggestions from fields
  pianos.forEach(p => {
    // Brand name suggestions
    if (p.brand && normalizeText(p.brand).startsWith(norm)) {
      suggestions.add(p.brand);
    }
    // Model name suggestions
    if (p.model && normalizeText(p.model).startsWith(norm)) {
      suggestions.add(p.model);
    }
    // Brand + Model combinations
    const combo = `${p.brand} ${p.model}`;
    if (normalizeText(combo).startsWith(norm)) {
      suggestions.add(combo);
    }
    // Tags suggestions
    if (p.tags) {
      p.tags.forEach(t => {
        if (normalizeText(t).startsWith(norm)) {
          suggestions.add(t);
        }
      });
    }
  });

  // Check alias dictionary for potential completions
  for (const [canonical, aliases] of Object.entries(SEARCH_ALIASES)) {
    if (normalizeText(canonical).startsWith(norm)) {
      suggestions.add(canonical);
    }
    aliases.forEach(a => {
      if (normalizeText(a).startsWith(norm)) {
        suggestions.add(a);
      }
    });
  }

  // Return top 6 completions sorted by length and alphabetical order
  return Array.from(suggestions)
    .sort((a, b) => a.length - b.length || a.localeCompare(b))
    .slice(0, 6);
}

// ============================================================================
// 7. ZERO RESULTS & SPELL-CHECK RECOVERY MODULE
// ============================================================================
// Generates spell-checks, nearby brands, and related models if search fails.
export function getAlternativeSuggestions(
  pianos: Piano[],
  query: string,
  referenceManufacturers: any[] = [],
  referenceModels: any[] = []
): { spellings: string[]; brands: string[]; models: string[] } {
  const norm = normalizeText(query);
  const results = {
    spellings: [] as string[],
    brands: [] as string[],
    models: [] as string[]
  };

  if (!norm) return results;

  const uniqueBrands = Array.from(new Set([
    ...pianos.map(p => p.brand),
    ...referenceManufacturers.map(m => m.brand)
  ]));

  const uniqueModels = Array.from(new Set([
    ...pianos.map(p => p.model),
    ...referenceModels.map(m => m.modelName)
  ]));

  // 1. Suggest Spellings & Nearby Brands (Edit Distance <= 3)
  const brandScores = uniqueBrands.map(b => ({
    name: b,
    distance: getEditDistance(norm, normalizeText(b))
  }));
  results.brands = brandScores
    .filter(s => s.distance <= 3)
    .sort((a, b) => a.distance - b.distance)
    .map(s => s.name)
    .slice(0, 4);

  // 2. Suggest Related Models (Edit Distance <= 3)
  const modelScores = uniqueModels.map(m => ({
    name: m,
    distance: getEditDistance(norm, normalizeText(m))
  }));
  results.models = modelScores
    .filter(s => s.distance <= 3)
    .sort((a, b) => a.distance - b.distance)
    .map(s => s.name)
    .slice(0, 4);

  // 3. Suggest general spellcheck corrections (e.g. "Steinway" for "stienway")
  if (results.brands.length > 0) {
    results.spellings.push(results.brands[0]);
  } else if (results.models.length > 0) {
    results.spellings.push(results.models[0]);
  }

  return results;
}

// ============================================================================
// 8. LOCAL RECENT SEARCHES PERSISTENCE MODULE
// ============================================================================
const RECENT_SEARCHES_KEY = "piano_recent_searches_v1";

export function getRecentSearches(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {
    console.error("Failed to read recent searches", e);
  }
  return [];
}

export function saveRecentSearch(query: string): void {
  const cleaned = query.trim();
  if (!cleaned) return;

  try {
    let list = getRecentSearches();
    // Filter duplicates
    list = list.filter(q => q.toLowerCase() !== cleaned.toLowerCase());
    // Prepend new search to front
    list.unshift(cleaned);
    // Limit to 15 searches (Requirement specifies last 10–20 searches)
    list = list.slice(0, 15);
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(list));
  } catch (e) {
    console.error("Failed to save recent search", e);
  }
}

export function clearRecentSearches(): void {
  try {
    localStorage.removeItem(RECENT_SEARCHES_KEY);
  } catch (e) {
    console.error("Failed to clear recent searches", e);
  }
}

// ============================================================================
// 9. HIGH-PERFORMANCE REACT PORTION ACCENT-INSENSITIVE TEXT HIGHLIGHTER
// ============================================================================
export function highlightText(
  text: string,
  query: string,
  highlightClass = "bg-amber-500/35 text-neutral-100 rounded-[2px] px-0.5 font-semibold"
): React.ReactNode {
  if (!text || !query || !query.trim()) return text;

  const normalizedQuery = query.toLowerCase().trim();
  const tokens = normalizedQuery.split(/\s+/).filter(t => t.length > 0);
  if (tokens.length === 0) return text;

  // Deduplicate and sort by length descending to prevent substring overlap issues
  const sortedTokens = [...new Set(tokens)].sort((a, b) => b.length - a.length);

  const escapedTokens = sortedTokens.map(t => t.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&'));

  // Map of basic characters to their accented versions to match accent-insensitively
  const accentRegexMap: Record<string, string> = {
    'a': '[aàáâãäåæā]',
    'e': '[eèéêëē]',
    'i': '[iìíîïī]',
    'o': '[oòóôõöøōœ]',
    'u': '[uùúûüū]',
    'c': '[cçć]',
    'n': '[nñń]'
  };

  const regexPatterns = escapedTokens.map(t => {
    let pattern = "";
    for (const char of t) {
      if (accentRegexMap[char]) {
        pattern += accentRegexMap[char];
      } else {
        pattern += char;
      }
    }
    return pattern;
  });

  try {
    // Generate patterns that allow optional non-alphanumeric spacing/separators (like spaces, hyphens, or apostrophes)
    const finalPatterns = regexPatterns.map(p => {
      const groups: string[] = [];
      let i = 0;
      while (i < p.length) {
        if (p[i] === '[') {
          let group = "";
          while (i < p.length && p[i] !== ']') {
            group += p[i];
            i++;
          }
          group += ']';
          i++;
          groups.push(group);
        } else if (p[i] === '\\') {
          groups.push(p.substr(i, 2));
          i += 2;
        } else {
          groups.push(p[i]);
          i++;
        }
      }
      return groups.join('[\\s\\-\'’]*');
    });

    const regex = new RegExp(`(${finalPatterns.join('|')})`, 'gi');
    const parts = text.split(regex);

    return React.createElement(
      React.Fragment,
      null,
      ...parts.map((part, index) => {
        if (index % 2 === 1) {
          return React.createElement(
            'mark',
            { key: index, className: highlightClass },
            part
          );
        }
        return part;
      })
    );
  } catch (e) {
    console.error("Highlighter regex error", e);
    return text;
  }
}

// ============================================================================
// 10. METRIC SIZING PARSER MODULE (For height/length range filters)
// ============================================================================
export interface ParsedSize {
  inches: number;
  cm: number;
}

export function parsePianoSize(sizeStr: string): ParsedSize | null {
  if (!sizeStr) return null;

  // Pattern A: feet and inches, e.g. 8' 11" or 5' 10 1/2"
  const ftInMatch = sizeStr.match(/(\d+)\s*'\s*(\d+)?\s*"/);
  if (ftInMatch) {
    const ft = parseInt(ftInMatch[1], 10);
    const inch = ftInMatch[2] ? parseInt(ftInMatch[2], 10) : 0;
    const inches = ft * 12 + inch;
    const cm = Math.round(inches * 2.54);
    return { inches, cm };
  }

  // Pattern B: single value inches, e.g. 52" or 52 in or 52 inches
  const inchMatch = sizeStr.match(/(\d+)\s*(?:"|in|inches)/i);
  if (inchMatch) {
    const inches = parseInt(inchMatch[1], 10);
    const cm = Math.round(inches * 2.54);
    return { inches, cm };
  }

  // Pattern C: centimeters, e.g. 131 cm or 131 centimeters
  const cmMatch = sizeStr.match(/(\d+)\s*(?:cm|centimeters)/i);
  if (cmMatch) {
    const cm = parseInt(cmMatch[1], 10);
    const inches = Math.round(cm / 2.54);
    return { inches, cm };
  }

  return null;
}
