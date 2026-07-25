/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Safety helpers for the Community Map feature. Kept isolated from firebaseService
 * so the fuzzing math is easy to audit/test on its own.
 */

import { Piano } from "../types";

export const COMMUNITY_NOTE_MAX_LENGTH = 500;

/**
 * Gate for community sharing eligibility. We require a serial number and a year
 * to be on file before a piano can be shared — this is a data-quality/intentionality
 * gate (make sure this is a real, fully-catalogued entry, not a half-filled draft),
 * NOT a signal that the serial number itself gets published. The serial number is
 * never copied into the public listing.
 */
export function getCommunityEligibility(piano: Piano): { eligible: boolean; missing: string[] } {
  const missing: string[] = [];
  if (!piano.serialNumber || !piano.serialNumber.trim()) missing.push("Serial Number");
  if (!piano.year || !piano.year.trim()) missing.push("Year");
  return { eligible: missing.length === 0, missing };
}

/**
 * Deterministically hash a string into a 32-bit unsigned int.
 * Used to seed the fuzzed-location offset so it's stable across re-shares/edits
 * instead of jumping to a new random spot every time.
 */
function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Simple seeded PRNG (mulberry32) so the same pianoId always yields the same offset.
function seededRandom(seed: number): () => number {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MIN_FUZZ_METERS = 100;
const MAX_FUZZ_METERS = 150;

/**
 * Produces a stable, randomized lat/lng within ~100-150m of the true location.
 * Stable means: calling this again with the same pianoId + coordinates always
 * returns the same fuzzed point, so the public pin doesn't visibly relocate
 * every time the owner edits the listing.
 */
export function getFuzzedCoords(pianoId: string, lat: number, lng: number): { lat: number; lng: number } {
  const rand = seededRandom(hashSeed(pianoId));
  const angle = rand() * 2 * Math.PI;
  const distanceMeters = MIN_FUZZ_METERS + rand() * (MAX_FUZZ_METERS - MIN_FUZZ_METERS);

  // Convert a meter offset at a given bearing into a lat/lng delta.
  const earthRadius = 6378137; // meters
  const dLat = (distanceMeters * Math.cos(angle)) / earthRadius;
  const dLng = (distanceMeters * Math.sin(angle)) / (earthRadius * Math.cos((Math.PI * lat) / 180));

  return {
    lat: lat + (dLat * 180) / Math.PI,
    lng: lng + (dLng * 180) / Math.PI,
  };
}

export function truncateNote(note: string | undefined | null): string | undefined {
  if (!note) return undefined;
  const trimmed = note.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, COMMUNITY_NOTE_MAX_LENGTH);
}

/**
 * Produces a stable hash of a piano's brand + serial number, used ONLY to detect
 * whether the same physical instrument has already been shared by someone else.
 * The raw serial number is never stored or transmitted — only this hash.
 *
 * Honest limitation: this is a plain SHA-256 hash with no server-side secret
 * (this app has no backend function), so it's obfuscation rather than strong
 * secrecy — a short/guessable serial could in principle be confirmed by hash-
 * guessing. It's good enough to stop accidental duplicate pins, which is its
 * only job.
 */
export async function getSerialHash(brand: string, serialNumber: string): Promise<string> {
  const normalized = `${normalizeForHash(brand)}|${normalizeForHash(serialNumber)}`;
  const encoded = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function normalizeForHash(value: string): string {
  return (value || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}
