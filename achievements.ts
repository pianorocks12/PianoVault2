/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Piano, Achievement } from "./types";
import { resolveGeographics } from "./analyticsEngine";

/**
 * REUSABLE DATA STRUCTURE FOR ALL ACHIEVEMENTS
 */
export interface AchievementDefinition {
  id: string;
  title: string;          // Overall achievement title
  description: string;    // Base description of what to do
  category: "Collection" | "Brands" | "Playing" | "Exploration" | "Piano Types" | "Milestones" | "Statistics" | "Completion" | "Hidden Achievements";
  icon: string;           // Lucide icon component name
  isHidden?: boolean;     // Supports hidden achievements
  tiers: {
    name: string;
    goal: number;
  }[];
  calculateProgress: (pianos: Piano[]) => number;
  rewardData?: any;
}

/**
 * DEFINITIONS OF STANDARD ACHIEVEMENTS (NON-HIDDEN)
 */
export const NON_HIDDEN_DEFINITIONS: AchievementDefinition[] = [
  {
    id: "piano_collector",
    title: "Piano Collector",
    description: "Track unique instruments in your museum collection catalog.",
    category: "Collection",
    icon: "Music",
    tiers: [
      { name: "First Piano", goal: 1 },
      { name: "Small Collection", goal: 5 },
      { name: "Growing Collection", goal: 10 },
      { name: "Enthusiast", goal: 20 },
      { name: "Collector", goal: 50 },
      { name: "Curator", goal: 100 },
      { name: "Archivist", goal: 250 },
      { name: "Museum", goal: 500 },
      { name: "Piano Historian", goal: 1000 }
    ],
    calculateProgress: (pianos) => pianos.length
  },
  {
    id: "seen_pianos",
    title: "Seen Pianos",
    description: "See different pianos and record them in the visual log.",
    category: "Exploration",
    icon: "Eye",
    tiers: [
      { name: "Spotter Initiate", goal: 1 },
      { name: "Keen Eyes", goal: 5 },
      { name: "Sighter", goal: 10 },
      { name: "Observant", goal: 25 },
      { name: "Vigilant Scout", goal: 50 },
      { name: "Century Spotter", goal: 100 },
      { name: "Elite Observer", goal: 250 },
      { name: "Grand Inspector", goal: 500 },
      { name: "Omnipresent Sighter", goal: 1000 }
    ],
    calculateProgress: (pianos) => pianos.filter((p) => p.seen).length
  },
  {
    id: "played_pianos",
    title: "Played Pianos",
    description: "Play, test, and perform on different pianos.",
    category: "Playing",
    icon: "Award",
    tiers: [
      { name: "First Chord", goal: 1 },
      { name: "Practice Room", goal: 5 },
      { name: "Virtuoso in Training", goal: 10 },
      { name: "Recitalist", goal: 25 },
      { name: "Master Performer", goal: 50 },
      { name: "Concert Pianist", goal: 100 },
      { name: "Symphonic Legend", goal: 250 },
      { name: "Maestro", goal: 500 },
      { name: "Grand Maestro", goal: 1000 }
    ],
    calculateProgress: (pianos) => pianos.filter((p) => p.played).length
  },
  {
    id: "favorite_pianos",
    title: "Favorite Pianos",
    description: "Star exceptional pianos and add them to your highly rated list.",
    category: "Milestones",
    icon: "Heart",
    tiers: [
      { name: "First Love", goal: 1 },
      { name: "Curation Favorites", goal: 5 },
      { name: "Cherished Instruments", goal: 10 },
      { name: "Golden Registry", goal: 25 },
      { name: "Treasured Collection", goal: 50 },
      { name: "Beloved Museum", goal: 100 },
      { name: "Infinite Affection", goal: 250 }
    ],
    calculateProgress: (pianos) => pianos.filter((p) => p.favorite).length
  },
  {
    id: "different_brands",
    title: "Different Brands",
    description: "Discover instruments manufactured by different piano makers.",
    category: "Exploration",
    icon: "Globe",
    tiers: [
      { name: "Brand Discoverer", goal: 5 },
      { name: "Diverse Ear", goal: 10 },
      { name: "Global Connoisseur", goal: 25 },
      { name: "Universal Explorer", goal: 50 },
      { name: "Brand Master", goal: 75 },
      { name: "Curatorial Scholar", goal: 100 }
    ],
    calculateProgress: (pianos) => {
      const uniqueBrands = new Set(
        pianos.map((p) => p.brand.trim().toLowerCase()).filter(Boolean)
      );
      return uniqueBrands.size;
    }
  },
  {
    id: "grand_pianos",
    title: "Grand Pianos",
    description: "Track majestic, horizontal Grand pianos.",
    category: "Piano Types",
    icon: "Crown",
    tiers: [
      { name: "First Grand", goal: 1 },
      { name: "Grand Salon", goal: 5 },
      { name: "Majestic Hall", goal: 10 },
      { name: "Symphonic Hall", goal: 25 },
      { name: "Imperial Vault", goal: 50 },
      { name: "Grand Dynasty", goal: 100 }
    ],
    calculateProgress: (pianos) => pianos.filter((p) => p.type.toLowerCase().includes("grand")).length
  },
  {
    id: "upright_pianos",
    title: "Upright Pianos",
    description: "Track classical vertical Upright pianos.",
    category: "Piano Types",
    icon: "Columns4",
    tiers: [
      { name: "First Upright", goal: 1 },
      { name: "Classic Corner", goal: 5 },
      { name: "Cozy Parlor", goal: 10 },
      { name: "Upright Assembly", goal: 25 },
      { name: "Classic Orchestra", goal: 50 },
      { name: "Upright Legacy", goal: 100 }
    ],
    calculateProgress: (pianos) => pianos.filter((p) => p.type.toLowerCase().includes("upright")).length
  },
  {
    id: "digital_pianos",
    title: "Digital Pianos",
    description: "Track modern digital keyboards, stage synthesizers, and electric clavinovas.",
    category: "Piano Types",
    icon: "Zap",
    tiers: [
      { name: "Electric Pulse", goal: 1 },
      { name: "Synthesizer Scout", goal: 5 },
      { name: "MIDI Explorer", goal: 10 },
      { name: "Digital Pioneer", goal: 25 },
      { name: "Digital Maestro", goal: 50 }
    ],
    calculateProgress: (pianos) => pianos.filter((p) => p.type.toLowerCase().includes("digital")).length
  },
  {
    id: "player_pianos",
    title: "Player Pianos",
    description: "Track self-playing mechanical player pianos or solenoid systems.",
    category: "Piano Types",
    icon: "Tv",
    tiers: [
      { name: "Self-Playing", goal: 1 },
      { name: "Automata Scout", goal: 3 },
      { name: "Pianola Collector", goal: 5 },
      { name: "Mechanical Music", goal: 10 },
      { name: "Automated Symphony", goal: 25 }
    ],
    calculateProgress: (pianos) => pianos.filter((p) => p.type.toLowerCase().includes("player")).length
  },
  {
    id: "console_pianos",
    title: "Console Pianos",
    description: "Track distinct mid-height vertical Console pianos.",
    category: "Piano Types",
    icon: "Home",
    tiers: [
      { name: "Console Discovery", goal: 1 },
      { name: "Home Console", goal: 5 },
      { name: "Console Curator", goal: 10 },
      { name: "Console Master", goal: 25 }
    ],
    calculateProgress: (pianos) => pianos.filter((p) => p.type.toLowerCase().includes("console")).length
  },
  {
    id: "spinet_pianos",
    title: "Spinet Pianos",
    description: "Track compact, short-profile Spinet upright pianos.",
    category: "Piano Types",
    icon: "Layers",
    tiers: [
      { name: "Spinet Discovery", goal: 1 },
      { name: "Compact Spinet", goal: 5 },
      { name: "Spinet Enthusiast", goal: 10 },
      { name: "Spinet Curator", goal: 25 }
    ],
    calculateProgress: (pianos) => pianos.filter((p) => p.type.toLowerCase().includes("spinet")).length
  },
  {
    id: "steinway_collector",
    title: "Steinway Collector",
    description: "Track legendary Steinway & Sons pianos in your catalog.",
    category: "Brands",
    icon: "Sparkles",
    tiers: [
      { name: "First Encounter", goal: 1 },
      { name: "Explorer", goal: 5 },
      { name: "Enthusiast", goal: 10 },
      { name: "Collector", goal: 25 },
      { name: "Expert", goal: 50 },
      { name: "Master Collector", goal: 100 }
    ],
    calculateProgress: (pianos) => pianos.filter((p) => p.brand.toLowerCase().includes("steinway")).length
  },
  {
    id: "yamaha_explorer",
    title: "Yamaha Explorer",
    description: "Track brilliant Yamaha pianos in your catalog.",
    category: "Brands",
    icon: "Compass",
    tiers: [
      { name: "First Encounter", goal: 1 },
      { name: "Explorer", goal: 5 },
      { name: "Enthusiast", goal: 10 },
      { name: "Collector", goal: 25 },
      { name: "Expert", goal: 50 },
      { name: "Master Collector", goal: 100 }
    ],
    calculateProgress: (pianos) => pianos.filter((p) => p.brand.toLowerCase().includes("yamaha")).length
  },
  {
    id: "baldwin_collector",
    title: "Baldwin Collector",
    description: "Track powerful, rich Baldwin pianos in your catalog.",
    category: "Brands",
    icon: "Award",
    tiers: [
      { name: "First Encounter", goal: 1 },
      { name: "Explorer", goal: 5 },
      { name: "Enthusiast", goal: 10 },
      { name: "Collector", goal: 25 },
      { name: "Expert", goal: 50 },
      { name: "Master Collector", goal: 100 }
    ],
    calculateProgress: (pianos) => pianos.filter((p) => p.brand.toLowerCase().includes("baldwin")).length
  },
  {
    id: "kawai_explorer",
    title: "Kawai Explorer",
    description: "Track responsive Kawai pianos in your catalog.",
    category: "Brands",
    icon: "CheckSquare",
    tiers: [
      { name: "First Encounter", goal: 1 },
      { name: "Explorer", goal: 5 },
      { name: "Enthusiast", goal: 10 },
      { name: "Collector", goal: 25 },
      { name: "Expert", goal: 50 },
      { name: "Master Collector", goal: 100 }
    ],
    calculateProgress: (pianos) => pianos.filter((p) => p.brand.toLowerCase().includes("kawai")).length
  },
  {
    id: "mason_hamlin_collector",
    title: "Mason & Hamlin Collector",
    description: "Track rare, high-tension Mason & Hamlin pianos in your catalog.",
    category: "Brands",
    icon: "Bookmark",
    tiers: [
      { name: "First Encounter", goal: 1 },
      { name: "Explorer", goal: 5 },
      { name: "Enthusiast", goal: 10 },
      { name: "Collector", goal: 25 },
      { name: "Expert", goal: 50 },
      { name: "Master Collector", goal: 100 }
    ],
    calculateProgress: (pianos) => pianos.filter((p) => p.brand.toLowerCase().includes("mason") || p.brand.toLowerCase().includes("hamlin")).length
  },
  {
    id: "boston_collector",
    title: "Boston Collector",
    description: "Track exquisite Steinway-designed Boston pianos.",
    category: "Brands",
    icon: "Flag",
    tiers: [
      { name: "First Encounter", goal: 1 },
      { name: "Explorer", goal: 5 },
      { name: "Enthusiast", goal: 10 },
      { name: "Collector", goal: 25 },
      { name: "Expert", goal: 50 },
      { name: "Master Collector", goal: 100 }
    ],
    calculateProgress: (pianos) => pianos.filter((p) => p.brand.toLowerCase().includes("boston")).length
  },
  {
    id: "essex_collector",
    title: "Essex Collector",
    description: "Track beautifully styled, Steinway-designed Essex pianos.",
    category: "Brands",
    icon: "Feather",
    tiers: [
      { name: "First Encounter", goal: 1 },
      { name: "Explorer", goal: 5 },
      { name: "Enthusiast", goal: 10 },
      { name: "Collector", goal: 25 },
      { name: "Expert", goal: 50 },
      { name: "Master Collector", goal: 100 }
    ],
    calculateProgress: (pianos) => pianos.filter((p) => p.brand.toLowerCase().includes("essex")).length
  },
  {
    id: "young_chang_collector",
    title: "Young Chang Collector",
    description: "Track clear, singing Young Chang pianos in your catalog.",
    category: "Brands",
    icon: "Star",
    tiers: [
      { name: "First Encounter", goal: 1 },
      { name: "Explorer", goal: 5 },
      { name: "Enthusiast", goal: 10 },
      { name: "Collector", goal: 25 },
      { name: "Expert", goal: 50 },
      { name: "Master Collector", goal: 100 }
    ],
    calculateProgress: (pianos) => pianos.filter((p) => p.brand.toLowerCase().includes("young") || p.brand.toLowerCase().includes("chang")).length
  },
  {
    id: "samick_collector",
    title: "Samick Collector",
    description: "Track rich, dynamic Samick pianos in your catalog.",
    category: "Brands",
    icon: "Tag",
    tiers: [
      { name: "First Encounter", goal: 1 },
      { name: "Explorer", goal: 5 },
      { name: "Enthusiast", goal: 10 },
      { name: "Collector", goal: 25 },
      { name: "Expert", goal: 50 },
      { name: "Master Collector", goal: 100 }
    ],
    calculateProgress: (pianos) => pianos.filter((p) => p.brand.toLowerCase().includes("samick")).length
  },
  {
    id: "wurlitzer_collector",
    title: "Wurlitzer Collector",
    description: "Track vintage, resonant Wurlitzer pianos in your catalog.",
    category: "Brands",
    icon: "Volume2",
    tiers: [
      { name: "First Encounter", goal: 1 },
      { name: "Explorer", goal: 5 },
      { name: "Enthusiast", goal: 10 },
      { name: "Collector", goal: 25 },
      { name: "Expert", goal: 50 },
      { name: "Master Collector", goal: 100 }
    ],
    calculateProgress: (pianos) => pianos.filter((p) => p.brand.toLowerCase().includes("wurlitzer")).length
  },
  {
    id: "vintage_hunter",
    title: "Vintage Hunter",
    description: "Locate and register vintage pianos manufactured before the golden era of 1960.",
    category: "Exploration",
    icon: "Hourglass",
    tiers: [
      { name: "First Vintage", goal: 1 },
      { name: "Historic Scout", goal: 5 },
      { name: "Antique Enthusiast", goal: 10 },
      { name: "Piano Archaeologist", goal: 25 }
    ],
    calculateProgress: (pianos) => {
      return pianos.filter((p) => {
        const year = parseInt(p.year, 10);
        return !isNaN(year) && year > 0 && year < 1960;
      }).length;
    }
  },
  {
    id: "american_explorer",
    title: "American Explorer",
    description: "Find and record pianos across US states and territories, including Hawaii and Alaska.",
    category: "Exploration",
    icon: "Flag",
    tiers: [
      { name: "State Pioneer", goal: 1 },
      { name: "Continental Scout", goal: 3 },
      { name: "Coast to Coast", goal: 5 },
      { name: "Heartland Collector", goal: 10 },
      { name: "Fifty-State Route", goal: 20 },
      { name: "American Heritage Curator", goal: 35 },
      { name: "All-American Master", goal: 50 }
    ],
    calculateProgress: (pianos) => {
      const uniqueUSStates = new Set<string>();
      pianos.forEach((p) => {
        const geo = resolveGeographics(p);
        const isUS =
          geo.country === "America" ||
          geo.country === "US" ||
          geo.country === "United States" ||
          geo.state === "Hawaii" ||
          geo.state === "Alaska";
        if (isUS && geo.state && geo.state !== "Unknown State" && geo.state !== "Unknown") {
          uniqueUSStates.add(geo.state.trim().toLowerCase());
        }
      });
      return uniqueUSStates.size;
    }
  },
  {
    id: "asia_explorer",
    title: "Asia Explorer",
    description: "Discover and track pianos across Asian countries and regions.",
    category: "Exploration",
    icon: "Compass",
    tiers: [
      { name: "Far East Initiate", goal: 1 },
      { name: "Eastern Scout", goal: 3 },
      { name: "Asian Heritage", goal: 5 },
      { name: "Silk Road Curator", goal: 10 },
      { name: "Asian Continent Collector", goal: 20 },
      { name: "Pan-Asian Master", goal: 35 }
    ],
    calculateProgress: (pianos) => {
      const uniqueAsianRegions = new Set<string>();
      pianos.forEach((p) => {
        const geo = resolveGeographics(p);
        if (geo.continent === "Asia") {
          const region = (geo.state && geo.state !== "Unknown State") ? geo.state : geo.country;
          if (region && region !== "Unknown Country" && region !== "Unknown") {
            uniqueAsianRegions.add(region.trim().toLowerCase());
          }
        }
      });
      return uniqueAsianRegions.size;
    }
  },
  {
    id: "europe_explorer",
    title: "Europe Explorer",
    description: "Discover and track pianos across European nations and historic regions.",
    category: "Exploration",
    icon: "Landmark",
    tiers: [
      { name: "European Encounter", goal: 1 },
      { name: "Old World Scout", goal: 3 },
      { name: "Continental Maestro", goal: 5 },
      { name: "Euro Heritage", goal: 10 },
      { name: "Grand European Curator", goal: 20 },
      { name: "European Master", goal: 35 }
    ],
    calculateProgress: (pianos) => {
      const uniqueEuroRegions = new Set<string>();
      pianos.forEach((p) => {
        const geo = resolveGeographics(p);
        if (geo.continent === "Europe") {
          const region = (geo.state && geo.state !== "Unknown State") ? geo.state : geo.country;
          if (region && region !== "Unknown Country" && region !== "Unknown") {
            uniqueEuroRegions.add(region.trim().toLowerCase());
          }
        }
      });
      return uniqueEuroRegions.size;
    }
  },
  {
    id: "country_explorer",
    title: "Country Explorer",
    description: "Collect pianos across different countries worldwide, progressing to global completion.",
    category: "Exploration",
    icon: "Globe",
    tiers: [
      { name: "Local Origin", goal: 1 },
      { name: "Border Crosser", goal: 3 },
      { name: "International Curator", goal: 5 },
      { name: "Global Envoy", goal: 10 },
      { name: "World Traveler", goal: 20 },
      { name: "Multinational Collector", goal: 35 },
      { name: "All Countries Master", goal: 50 }
    ],
    calculateProgress: (pianos) => {
      const uniqueCountries = new Set<string>();
      pianos.forEach((p) => {
        const geo = resolveGeographics(p);
        if (
          geo.country &&
          geo.country !== "Unknown" &&
          geo.country !== "Unknown Country"
        ) {
          uniqueCountries.add(geo.country.trim().toLowerCase());
        }
      });
      return uniqueCountries.size;
    }
  },
  {
    id: "continent_explorer",
    title: "Continent Explorer",
    description: "Collect pianos in different continents, with each new continent unlocking a new level.",
    category: "Exploration",
    icon: "Map",
    tiers: [
      { name: "Home Continent", goal: 1 },
      { name: "Bicontinental Explorer", goal: 2 },
      { name: "Tricontinental Voyager", goal: 3 },
      { name: "Four-Corner Scholar", goal: 4 },
      { name: "Pentacontinental Curator", goal: 5 },
      { name: "Six Continents Master", goal: 6 },
      { name: "All Continents Legend", goal: 7 }
    ],
    calculateProgress: (pianos) => {
      const uniqueContinents = new Set<string>();
      pianos.forEach((p) => {
        const geo = resolveGeographics(p);
        if (
          geo.continent &&
          geo.continent !== "Unknown" &&
          geo.continent !== "Unknown Continent"
        ) {
          uniqueContinents.add(geo.continent.trim().toLowerCase());
        }
      });
      return uniqueContinents.size;
    }
  },
  {
    id: "tiers_master",
    title: "Tier Master",
    description: "Unlock progress tiers across different curatorial categories.",
    category: "Completion",
    icon: "Trophy",
    tiers: [
      { name: "Badge Initiate", goal: 5 },
      { name: "Badge Apprentice", goal: 10 },
      { name: "Badge Adept", goal: 25 },
      { name: "Badge Expert", goal: 50 },
      { name: "Badge Master", goal: 100 },
      { name: "Badge Grandmaster", goal: 150 }
    ],
    calculateProgress: (pianos) => {
      let count = 0;
      for (const otherDef of NON_HIDDEN_DEFINITIONS) {
        if (otherDef.id === "tiers_master") continue;
        const score = otherDef.calculateProgress(pianos);
        otherDef.tiers.forEach((tier) => {
          if (score >= tier.goal) count++;
        });
      }
      return count;
    }
  }
];

// Helper to count total tiers in standard non-hidden achievements dynamically
const totalNonHiddenTiers = NON_HIDDEN_DEFINITIONS.reduce((sum, d) => sum + d.tiers.length, 0);

/**
 * DEFINITIONS OF HIDDEN ACHIEVEMENTS
 */
export const HIDDEN_DEFINITIONS: AchievementDefinition[] = [
  {
    id: "piano_detective",
    title: "Piano Detective",
    description: "Unlock by entering serial numbers for 25 different pianos.",
    category: "Hidden Achievements",
    icon: "Search",
    isHidden: true,
    tiers: [{ name: "Piano Detective", goal: 25 }],
    calculateProgress: (pianos) => {
      const validSerials = pianos
        .map((p) => p.serialNumber?.trim())
        .filter((serial) => serial && serial.length > 0);
      return new Set(validSerials).size;
    }
  },
  {
    id: "time_traveler",
    title: "Time Traveler",
    description: "Record a piano built before 1900.",
    category: "Hidden Achievements",
    icon: "Clock",
    isHidden: true,
    tiers: [{ name: "Time Traveler", goal: 1 }],
    calculateProgress: (pianos) => {
      return pianos.some((p) => {
        const year = parseInt(p.year, 10);
        return !isNaN(year) && year > 0 && year < 1900;
      }) ? 1 : 0;
    }
  },
  {
    id: "century_collector",
    title: "Century Collector",
    description: "Record five pianos built before 1900.",
    category: "Hidden Achievements",
    icon: "Layers",
    isHidden: true,
    tiers: [{ name: "Century Collector", goal: 5 }],
    calculateProgress: (pianos) => {
      return pianos.filter((p) => {
        const year = parseInt(p.year, 10);
        return !isNaN(year) && year > 0 && year < 1900;
      }).length;
    }
  },
  {
    id: "around_the_world",
    title: "Around the World",
    description: "Track pianos in 100 different locations.",
    category: "Hidden Achievements",
    icon: "Globe",
    isHidden: true,
    tiers: [{ name: "Around the World", goal: 100 }],
    calculateProgress: (pianos) => {
      const locations = pianos
        .map((p) => p.location?.trim().toLowerCase())
        .filter((loc) => loc && loc.length > 0);
      return new Set(locations).size;
    }
  },
  {
    id: "completionist",
    title: "Completionist",
    description: "Unlock every non-hidden achievement tier.",
    category: "Hidden Achievements",
    icon: "Trophy",
    isHidden: true,
    tiers: [{ name: "Completionist", goal: totalNonHiddenTiers }],
    calculateProgress: (pianos) => {
      let count = 0;
      for (const otherDef of NON_HIDDEN_DEFINITIONS) {
        const score = otherDef.calculateProgress(pianos);
        otherDef.tiers.forEach((tier) => {
          if (score >= tier.goal) count++;
        });
      }
      return count;
    }
  },
  {
    id: "grand_tour",
    title: "Grand Tour",
    description: "Play at least one Grand piano from five different brands.",
    category: "Hidden Achievements",
    icon: "Compass",
    isHidden: true,
    tiers: [{ name: "Grand Tour", goal: 5 }],
    calculateProgress: (pianos) => {
      const playedGrands = pianos.filter((p) => p.played && p.type.toLowerCase().includes("grand"));
      const uniqueBrandsForPlayedGrands = new Set(
        playedGrands.map((p) => p.brand.trim().toLowerCase()).filter(Boolean)
      );
      return uniqueBrandsForPlayedGrands.size;
    }
  },
  {
    id: "brand_loyalist",
    title: "Brand Loyalist",
    description: "Record 25 pianos from the same brand.",
    category: "Hidden Achievements",
    icon: "Bookmark",
    isHidden: true,
    tiers: [{ name: "Brand Loyalist", goal: 25 }],
    calculateProgress: (pianos) => {
      const brandCounts: Record<string, number> = {};
      pianos.forEach((p) => {
        const b = p.brand.trim().toLowerCase();
        if (b) {
          brandCounts[b] = (brandCounts[b] || 0) + 1;
        }
      });
      const maxCount = Object.values(brandCounts).reduce((max, val) => Math.max(max, val), 0);
      return maxCount;
    }
  },
  {
    id: "lucky_number",
    title: "Lucky Number",
    description: "Record exactly 88 pianos in your collection.",
    category: "Hidden Achievements",
    icon: "Music",
    isHidden: true,
    tiers: [{ name: "Lucky Number", goal: 88 }],
    calculateProgress: (pianos) => {
      if (pianos.length === 88) return 88;
      return pianos.length;
    }
  },
  {
    id: "living_museum",
    title: "Living Museum",
    description: "Have at least one piano recorded from every decade between 1880 and today (using the Year field).",
    category: "Hidden Achievements",
    icon: "Home",
    isHidden: true,
    tiers: [{ name: "Living Museum", goal: 15 }],
    calculateProgress: (pianos) => {
      const decades = [1880, 1890, 1900, 1910, 1920, 1930, 1940, 1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020];
      const recordedDecades = new Set<number>();
      pianos.forEach((p) => {
        const year = parseInt(p.year, 10);
        if (!isNaN(year) && year >= 1880) {
          const decadeStart = Math.floor(year / 10) * 10;
          if (decades.includes(decadeStart)) {
            recordedDecades.add(decadeStart);
          } else if (decadeStart > 2020) {
            recordedDecades.add(2020);
          }
        }
      });
      return recordedDecades.size;
    }
  },
  {
    id: "marathon_collector",
    title: "Marathon Collector",
    description: "Record 10 new pianos within a rolling 24-hour period.",
    category: "Hidden Achievements",
    icon: "Zap",
    isHidden: true,
    tiers: [{ name: "Marathon Collector", goal: 10 }],
    calculateProgress: (pianos) => {
      const times = pianos
        .map((p) => {
          const d = p.createdAt ? new Date(p.createdAt).getTime() : 0;
          return d;
        })
        .filter((t) => t > 0)
        .sort((a, b) => a - b);

      if (times.length < 10) return times.length;

      let maxInWindow = 0;
      const dayMs = 24 * 60 * 60 * 1000;
      for (let i = 0; i < times.length; i++) {
        let count = 0;
        for (let j = i; j < times.length; j++) {
          if (times[j] - times[i] <= dayMs) {
            count++;
          } else {
            break;
          }
        }
        if (count > maxInWindow) {
          maxInWindow = count;
        }
      }
      return maxInWindow;
    }
  },
  {
    id: "piano_perfectionist",
    title: "Piano Perfectionist",
    description: "Record 100 pianos where Brand, Model, Type, Size, and Year are all filled in.",
    category: "Hidden Achievements",
    icon: "CheckCircle",
    isHidden: true,
    tiers: [{ name: "Piano Perfectionist", goal: 100 }],
    calculateProgress: (pianos) => {
      return pianos.filter((p) => {
        return p.brand?.trim() &&
               p.model?.trim() &&
               p.type?.trim() &&
               p.size?.trim() &&
               p.year?.trim();
      }).length;
    }
  }
];

export const ACHIEVEMENT_DEFINITIONS = [...NON_HIDDEN_DEFINITIONS, ...HIDDEN_DEFINITIONS];

/**
 * NEWEST UNIFIED SAVED PROGRESS SCHEME
 */
interface SavedStatusV2 {
  // achievementId -> Record<tierIndex, unlockedAtTimestampString>
  unlockedTiers: Record<string, Record<number, string>>;
}

/**
 * REDESIGNED PROGRESSION CHECKING SYSTEM
 * Automatically calculates progress, unlocks tiers, handles backward-compatible migrations,
 * and reports list of newly achieved levels.
 */
export function checkAchievements(pianos: Piano[]): {
  unlockedList: Achievement[];
  newlyUnlocked: Achievement[];
} {
  // 1. Fetch newer tiered progress storage
  const savedV2Raw = localStorage.getItem("piano_achievements_v2");
  let savedV2: SavedStatusV2 = savedV2Raw
    ? JSON.parse(savedV2Raw)
    : { unlockedTiers: {} };

  // 2. Backward Compatibility: Migrate from legacy v1 format if v2 is empty
  const savedV1Raw = localStorage.getItem("piano_achievements_v1");
  if (Object.keys(savedV2.unlockedTiers).length === 0 && savedV1Raw) {
    try {
      const savedV1: Record<string, { unlocked: boolean; unlockedAt?: string }> = JSON.parse(savedV1Raw);
      
      // Seed mapped milestones from legacy keys to newly tiered slots
      const migrate = (oldId: string, newId: string, tierIdx: number) => {
        if (savedV1[oldId]?.unlocked) {
          if (!savedV2.unlockedTiers[newId]) savedV2.unlockedTiers[newId] = {};
          const ts = savedV1[oldId].unlockedAt || new Date().toISOString();
          savedV2.unlockedTiers[newId][tierIdx] = ts;
          
          // Also auto-unlock any lower tiers if they were unlocked to preserve chronological continuity
          for (let i = 0; i < tierIdx; i++) {
            savedV2.unlockedTiers[newId][i] = ts;
          }
        }
      };

      migrate("first_piano", "piano_collector", 0);       // Goal 1
      migrate("first_grand", "grand_pianos", 0);          // Goal 1
      migrate("first_upright", "upright_pianos", 0);      // Goal 1
      migrate("played_10", "played_pianos", 2);           // Goal 10 (Tier index 2 is goal 10, auto unlocks 0 & 1)
      migrate("played_50", "played_pianos", 4);           // Goal 50 (Tier index 4 is goal 50)
      migrate("brands_25", "different_brands", 2);        // Goal 25 (Tier index 2 is goal 25)
      migrate("seen_100", "seen_pianos", 5);             // Goal 100 (Tier index 5 is goal 100)
      migrate("steinway_collector", "steinway_collector", 0); // Steinway Encounter (Goal 1, old was >=3 so they have at least 1)
      migrate("yamaha_explorer", "yamaha_explorer", 1);   // Yamaha Explorer (Goal 5, matches Tier index 1)
      migrate("vintage_hunter", "vintage_hunter", 0);     // Goal 1
    } catch (err) {
      console.error("Failed to migrate legacy achievements", err);
    }
  }

  const newlyUnlocked: Achievement[] = [];
  const updatedList: Achievement[] = [];

  // Deduplicate pianos array to ensure ONLY unique pianos are evaluated across all achievements
  const uniquePianoMap = new Map<string, Piano>();
  pianos.forEach((p, idx) => {
    const key = p.id ? String(p.id) : `${p.brand}-${p.locationName}-${p.location}-${p.serialNumber}-${idx}`;
    if (!uniquePianoMap.has(key)) {
      uniquePianoMap.set(key, p);
    }
  });
  const uniquePianos = Array.from(uniquePianoMap.values());

  // 3. Evaluate all achievements
  for (const def of ACHIEVEMENT_DEFINITIONS) {
    const currentProgress = def.calculateProgress(uniquePianos);

    // Build the list of tiers and populate state
    const processedTiers = def.tiers.map((tier, tIdx) => {
      const wasAlreadyUnlocked = !!(savedV2.unlockedTiers[def.id] && savedV2.unlockedTiers[def.id][tIdx]);
      const meetsGoal = currentProgress >= tier.goal;
      const unlockedNow = wasAlreadyUnlocked || meetsGoal;

      let unlockedAt = savedV2.unlockedTiers[def.id]?.[tIdx];
      if (meetsGoal && !wasAlreadyUnlocked) {
        unlockedAt = new Date().toISOString();
        if (!savedV2.unlockedTiers[def.id]) savedV2.unlockedTiers[def.id] = {};
        savedV2.unlockedTiers[def.id][tIdx] = unlockedAt;

        // If newly unlocked, create an overlay representation for the toast notification!
        const toastAchievement: Achievement = {
          id: `${def.id}_tier_${tIdx}`,
          title: tier.name,
          description: `Unlocked Tier ${tIdx + 1} of ${def.title}! Reached goal of ${tier.goal}.`,
          category: def.category,
          icon: def.icon,
          unlocked: true,
          unlockedAt,
          currentTierIndex: tIdx,
          totalTiers: def.tiers.length,
          tiers: [],
          currentProgress,
          nextTierGoal: 0,
          nextTierName: "",
          isFullyCompleted: false,
          completionPercentage: 100,
          isHidden: def.isHidden,
          originalTitle: def.title,
          originalDescription: def.description,
          originalIcon: def.icon,
          originalCategory: def.category
        };
        newlyUnlocked.push(toastAchievement);
      }

      return {
        name: tier.name,
        goal: tier.goal,
        unlocked: unlockedNow,
        unlockedAt
      };
    });

    // Determine currently active tier index (newest unlocked)
    let currentTierIndex = -1;
    processedTiers.forEach((t, index) => {
      if (t.unlocked) {
        currentTierIndex = index;
      }
    });

    const totalTiers = processedTiers.length;
    const isFullyCompleted = currentTierIndex === totalTiers - 1;
    
    // Find next tier goal
    const nextTierIdx = currentTierIndex + 1;
    const nextTierGoal = nextTierIdx < totalTiers ? processedTiers[nextTierIdx].goal : processedTiers[totalTiers - 1].goal;
    const nextTierName = nextTierIdx < totalTiers ? processedTiers[nextTierIdx].name : "Fully Completed";

    // Unlocked standard is true if at least Tier 1 (Index 0) is unlocked
    const unlocked = currentTierIndex >= 0;
    const unlockedAt = unlocked && currentTierIndex >= 0 ? processedTiers[currentTierIndex].unlockedAt : undefined;

    // Calculate completion percentage towards current/next milestone
    const baseGoal = currentTierIndex >= 0 ? processedTiers[currentTierIndex].goal : 0;
    const progressRange = nextTierGoal - baseGoal;
    const progressOffset = currentProgress - baseGoal;
    
    let completionPercentage = 0;
    if (isFullyCompleted) {
      completionPercentage = 100;
    } else {
      completionPercentage = progressRange > 0
        ? Math.min(100, Math.max(0, Math.round((progressOffset / progressRange) * 100)))
        : Math.min(100, Math.round((currentProgress / nextTierGoal) * 100));
    }

    // Adapt description dynamically to reflect the next goal
    const description = isFullyCompleted 
      ? `All ${totalTiers} tiers unlocked! ${def.description}`
      : `Progress towards ${nextTierName} (${currentProgress} / ${nextTierGoal}). ${def.description}`;

    // Adapt overall title to reflect current earned title
    const activeTitle = currentTierIndex >= 0 
      ? `${def.title}: ${processedTiers[currentTierIndex].name}`
      : `${def.title} (Locked)`;

    const rawAchievement: Achievement = {
      id: def.id,
      title: activeTitle,
      description,
      category: def.category,
      icon: def.icon,
      unlocked,
      unlockedAt,
      currentTierIndex,
      totalTiers,
      tiers: processedTiers,
      currentProgress,
      nextTierGoal,
      nextTierName,
      isFullyCompleted,
      completionPercentage,
      isHidden: def.isHidden,
      originalTitle: def.title,
      originalDescription: def.description,
      originalIcon: def.icon,
      originalCategory: def.category
    };

    // Mask the achievement if it is a hidden achievement and NOT unlocked yet!
    if (def.isHidden && !unlocked) {
      rawAchievement.title = "???";
      rawAchievement.description = "Unlock to reveal.";
      rawAchievement.category = "Hidden Achievements";
      rawAchievement.icon = "HelpCircle";
      rawAchievement.currentProgress = 0;
      rawAchievement.nextTierGoal = 0;
      rawAchievement.nextTierName = "???";
      rawAchievement.completionPercentage = 0;
      rawAchievement.tiers = [{ name: "Hidden Achievement", goal: 0, unlocked: false }];
    }

    updatedList.push(rawAchievement);
  }

  // 4. Store achievements to localStorage if updates occurred
  localStorage.setItem("piano_achievements_v2", JSON.stringify(savedV2));

  // Maintain sync to legacy v1 store for secondary pages/fallback compatibility
  const legacyStatus: Record<string, { unlocked: boolean; unlockedAt?: string }> = {};
  updatedList.forEach((ach) => {
    legacyStatus[ach.id] = {
      unlocked: ach.unlocked,
      unlockedAt: ach.unlockedAt
    };
  });
  localStorage.setItem("piano_achievements_v1", JSON.stringify(legacyStatus));

  return {
    unlockedList: updatedList,
    newlyUnlocked
  };
}
