/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo, useEffect, useRef } from "react";
import { Piano } from "../types";
import PianoDiscoveryMap from "./PianoDiscoveryMap";
import { 
  Search, 
  SlidersHorizontal, 
  Grid, 
  List, 
  Star, 
  MapPin, 
  Eye, 
  CheckCircle,
  X,
  ArrowUpDown,
  Compass,
  Sliders,
  Sparkles,
  ArrowRight,
  Check,
  History,
  Info,
  Globe,
  Ruler,
  HelpCircle,
  Cloud,
  Wrench
} from "lucide-react";
import { 
  normalizeText, 
  precomputeSearchIndex, 
  scorePiano, 
  getSearchSuggestions, 
  getAlternativeSuggestions, 
  getRecentSearches, 
  saveRecentSearch, 
  clearRecentSearches, 
  highlightText, 
  parsePianoSize 
} from "../searchEngine";
import { getManufacturers, getModels } from "../dbRef";

interface MissingField {
  key: string;
  label: string;
}

export function getMissingPianoFields(piano: Piano): MissingField[] {
  const missing: MissingField[] = [];
  
  const typeLower = piano.type?.toLowerCase() || "";
  const isDigitalOrHybrid = 
    typeLower.includes("digital") || 
    typeLower.includes("electric") || 
    typeLower.includes("hybrid") || 
    typeLower.includes("clavinova") || 
    typeLower.includes("synthesizer") || 
    typeLower.includes("keyboard") ||
    (piano.tags || []).some((t) => {
      const tl = t.toLowerCase();
      return tl.includes("digital") || tl.includes("hybrid") || tl.includes("electric");
    });

  if (!piano.brand?.trim()) missing.push({ key: "brand", label: "Manufacturer Brand" });
  if (!piano.model?.trim()) missing.push({ key: "model", label: "Model Number/Name" });
  if (!piano.type?.trim()) missing.push({ key: "type", label: "Acoustic Architecture Type" });
  
  // Physical dimensions/size is only required for acoustic instruments, not digital/hybrid pianos
  if (!isDigitalOrHybrid && !piano.size?.trim()) {
    missing.push({ key: "size", label: "Physical Dimensions / Size" });
  }

  if (!piano.serialNumber?.trim()) {
    missing.push({ key: "serialNumber", label: "Serial Number" });
  } else if (["n/a", "na"].includes(piano.serialNumber.trim().toLowerCase())) {
    // There is no serial number, but the completed check in the Catalog is satisfied
  }
  if (!piano.year?.trim()) missing.push({ key: "year", label: "Year of Manufacture" });
  if (!piano.finishColor?.trim()) missing.push({ key: "finishColor", label: "Cabinet Finish & Color" });
  if (!piano.location?.trim()) missing.push({ key: "location", label: "Exhibition Location" });
  if (piano.latitude === undefined || piano.longitude === undefined) missing.push({ key: "mapLocation", label: "Map Location (Geotag)" });
  if (!piano.notes?.trim()) missing.push({ key: "notes", label: "Timbre & Curator Notes" });
  if (!piano.tags || piano.tags.length === 0) missing.push({ key: "tags", label: "At least one Exhibition Tag" });

  // Digital-specific catalog fields
  if (isDigitalOrHybrid) {
    if (!piano.series?.trim()) missing.push({ key: "series", label: "Digital Series" });
    if (!piano.keyMaterial?.trim()) missing.push({ key: "keyMaterial", label: "Keybed Material" });
    if (!piano.cabinetStyle?.trim()) missing.push({ key: "cabinetStyle", label: "Cabinet Style" });
  }

  return missing;
}

interface PianoListProps {
  pianos: Piano[];
  onSelectPiano: (piano: Piano) => void;
  onAddNewPiano: () => void;
  initialFavoriteFilter?: boolean;
  onAddNewPianoAtCoords?: (lat: number, lng: number) => void;
  initialSearchQuery?: string;
  onSearchQueryChange?: (query: string) => void;
  onOpenTuningLog?: (piano: Piano) => void;
}

export default function PianoList({ 
  pianos, 
  onSelectPiano, 
  onAddNewPiano, 
  initialFavoriteFilter = false, 
  onAddNewPianoAtCoords,
  initialSearchQuery = "",
  onSearchQueryChange,
  onOpenTuningLog
}: PianoListProps) {
  // Dual-state for smooth responsive typing via debounced searching
  const [rawSearchQuery, setRawSearchQuery] = useState(initialSearchQuery);
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const [layoutMode, setLayoutMode] = useState<"grid" | "list" | "map">("grid");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [activeBubblePiano, setActiveBubblePiano] = useState<Piano | null>(null);

  // Search Suggestion and Focus state
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  // Filters State
  const [filterBrand, setFilterBrand] = useState("all");
  const [filterType, setFilterType] = useState("all");
  const [filterSeen, setFilterSeen] = useState("all"); // "all", "seen", "unseen"
  const [filterPlayed, setFilterPlayed] = useState("all"); // "all", "played", "unplayed"
  const [filterFavorite, setFilterFavorite] = useState(initialFavoriteFilter);
  
  // Custom smart filters
  const [filterArchitecture, setFilterArchitecture] = useState("all"); // "all", "grand", "upright", "digital"
  const [filterCountry, setFilterCountry] = useState("all");
  const [filterSizeRange, setFilterSizeRange] = useState("all"); // "all", "small", "medium", "large"

  // Sorting State
  const [sortBy, setSortBy] = useState<keyof Piano | "brand-desc" | "rating-desc" | "dateSeen-desc" | "datePlayed-desc">("brand");

  // Load baseline reference records from IndexDB for brand validation and smart recommendations
  const [refManufacturers, setRefManufacturers] = useState<any[]>([]);
  const [refModels, setRefModels] = useState<any[]>([]);

  useEffect(() => {
    const loadRefData = async () => {
      try {
        const m = await getManufacturers();
        const mod = await getModels();
        setRefManufacturers(m);
        setRefModels(mod);
      } catch (e) {
        console.error("Failed to load reference metadata", e);
      }
    };
    loadRefData();
  }, []);

  // Sync recent searches from localStorage
  useEffect(() => {
    setRecentSearches(getRecentSearches());
  }, []);

  // Debounce the search input to maintain smooth typing responsiveness
  useEffect(() => {
    const handler = setTimeout(() => {
      setSearchQuery(rawSearchQuery);
      if (onSearchQueryChange) {
        onSearchQueryChange(rawSearchQuery);
      }
    }, 180);
    return () => clearTimeout(handler);
  }, [rawSearchQuery, onSearchQueryChange]);

  // Handle click outside of suggestions menu to close it
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Quick Action Search Executer
  const executeSearch = (val: string) => {
    setRawSearchQuery(val);
    setSearchQuery(val);
    if (onSearchQueryChange) {
      onSearchQueryChange(val);
    }
    if (val.trim()) {
      saveRecentSearch(val);
      setRecentSearches(getRecentSearches());
    }
    setShowSuggestions(false);
    setActiveSuggestionIndex(-1);
  };

  // Get unique brands and types in the database for dropdown populate
  const uniqueBrands = useMemo(() => {
    const brands = pianos.map((p) => p.brand.trim()).filter(Boolean);
    return Array.from(new Set(brands)).sort();
  }, [pianos]);

  const uniqueTypes = useMemo(() => {
    const types = pianos.map((p) => p.type.trim()).filter(Boolean);
    return Array.from(new Set(types)).sort();
  }, [pianos]);

  // Helper map to lookup countries for brands
  const brandCountryMap = useMemo(() => {
    const map = new Map<string, string>();
    refManufacturers.forEach(m => {
      if (m.brand && m.country) {
        map.set(m.brand.toLowerCase(), m.country);
      }
    });
    return map;
  }, [refManufacturers]);

  // Extract unique countries dynamically represented in user's collection
  const availableCountries = useMemo(() => {
    const countries = new Set<string>();
    pianos.forEach(p => {
      const country = brandCountryMap.get(p.brand.toLowerCase());
      if (country) {
        countries.add(country);
      }
    });
    return Array.from(countries).sort();
  }, [pianos, brandCountryMap]);

  // Precompute the search index of user pianos for O(1) keyword lookups
  const indexedPianos = useMemo(() => {
    return precomputeSearchIndex(pianos);
  }, [pianos]);

  // Filter & Search Logic
  const scoredFilteredPianos = useMemo(() => {
    const filtered = indexedPianos.filter(({ piano, brandNorm, typeNorm, allMetadataNorm }) => {
      // 1. Brand Filter
      if (filterBrand !== "all" && piano.brand !== filterBrand) return false;

      // 2. Type Filter
      if (filterType !== "all" && piano.type !== filterType) return false;

      // 3. Seen Filter
      if (filterSeen === "seen" && !piano.seen) return false;
      if (filterSeen === "unseen" && piano.seen) return false;

      // 4. Played Filter
      if (filterPlayed === "played" && !piano.played) return false;
      if (filterPlayed === "unplayed" && piano.played) return false;

      // 5. Favorite Filter
      if (filterFavorite && !piano.favorite) return false;

      // 6. Architecture Category Filter
      if (filterArchitecture !== "all") {
        const typeLower = piano.type.toLowerCase();
        if (filterArchitecture === "grand" && !typeLower.includes("grand")) return false;
        if (filterArchitecture === "upright" && !typeLower.includes("upright") && !typeLower.includes("vertical") && !typeLower.includes("console") && !typeLower.includes("spinet")) return false;
        if (filterArchitecture === "digital" && !typeLower.includes("digital") && !typeLower.includes("hybrid") && !typeLower.includes("electric")) return false;
      }

      // 7. Country of Origin Filter
      if (filterCountry !== "all") {
        const country = brandCountryMap.get(piano.brand.toLowerCase());
        if (country !== filterCountry) return false;
      }

      // 8. Physical Size Range Filter
      if (filterSizeRange !== "all") {
        const parsed = parsePianoSize(piano.size);
        if (!parsed) return false;

        const typeLower = piano.type.toLowerCase();
        if (typeLower.includes("grand")) {
          // Grands: Small < 65" (165cm), Medium 65"-79" (165-200cm), Large > 79" (200cm)
          if (filterSizeRange === "small" && parsed.inches >= 65) return false;
          if (filterSizeRange === "medium" && (parsed.inches < 65 || parsed.inches > 79)) return false;
          if (filterSizeRange === "large" && parsed.inches <= 79) return false;
        } else {
          // Uprights: Console/Spinet < 44", Studio 44"-48", Professional > 48"
          if (filterSizeRange === "small" && parsed.inches >= 44) return false;
          if (filterSizeRange === "medium" && (parsed.inches < 44 || parsed.inches > 48)) return false;
          if (filterSizeRange === "large" && parsed.inches <= 48) return false;
        }
      }

      return true;
    });

    // Compute search score for each piano record
    const scored = filtered.map(np => {
      const score = searchQuery.trim() ? scorePiano(np, searchQuery) : 1;
      return {
        ...np,
        searchScore: score
      };
    });

    // If search is active, filter out records with no match (score = 0)
    if (searchQuery.trim()) {
      return scored.filter(item => item.searchScore > 0);
    }

    return scored;
  }, [indexedPianos, searchQuery, filterBrand, filterType, filterSeen, filterPlayed, filterFavorite, filterArchitecture, filterCountry, filterSizeRange, brandCountryMap]);

  // Extract pure pianos list for backward compatible rendering
  const filteredPianos = useMemo(() => {
    return scoredFilteredPianos.map(item => item.piano);
  }, [scoredFilteredPianos]);

  // Sort Logic
  const sortedPianos = useMemo(() => {
    const sorted = [...scoredFilteredPianos];
    sorted.sort((a, b) => {
      // Sort by search score descending as primary when search query is entered and sortBy is default "brand"
      if (searchQuery.trim() && sortBy === "brand") {
        if (b.searchScore !== a.searchScore) {
          return b.searchScore - a.searchScore;
        }
      }

      let fieldA: any;
      let fieldB: any;
      let desc = false;

      if (sortBy === "brand-desc") {
        fieldA = a.piano.brand; fieldB = b.piano.brand; desc = true;
      } else if (sortBy === "rating-desc") {
        fieldA = a.piano.rating; fieldB = b.piano.rating; desc = true;
      } else if (sortBy === "dateSeen-desc") {
        fieldA = a.piano.dateSeen; fieldB = b.piano.dateSeen; desc = true;
      } else if (sortBy === "datePlayed-desc") {
        fieldA = a.piano.datePlayed; fieldB = b.piano.datePlayed; desc = true;
      } else {
        fieldA = a.piano[sortBy as keyof Piano];
        fieldB = b.piano[sortBy as keyof Piano];
      }

      // Safeguard against missing/null values
      if (fieldA === undefined || fieldA === null) fieldA = "";
      if (fieldB === undefined || fieldB === null) fieldB = "";

      // Number comparison
      if (typeof fieldA === "number" && typeof fieldB === "number") {
        return desc ? fieldB - fieldA : fieldA - fieldB;
      }

      // Boolean comparison
      if (typeof fieldA === "boolean" && typeof fieldB === "boolean") {
        return desc 
          ? (fieldB ? 1 : 0) - (fieldA ? 1 : 0)
          : (fieldA ? 1 : 0) - (fieldB ? 1 : 0);
      }

      // String comparison
      return desc 
        ? String(fieldB).localeCompare(String(fieldA)) 
        : String(fieldA).localeCompare(String(fieldB));
    });

    return sorted.map(item => item.piano);
  }, [scoredFilteredPianos, sortBy, searchQuery]);

  // Compute dynamic suggestions / corrections when search yields zero results
  const zeroResultsAlternatives = useMemo(() => {
    if (sortedPianos.length > 0 || !searchQuery.trim()) return [];
    return getAlternativeSuggestions(pianos, searchQuery, refManufacturers, refModels);
  }, [sortedPianos.length, searchQuery, pianos, refManufacturers, refModels]);

  // Reset Filters helper
  const resetFilters = () => {
    setFilterBrand("all");
    setFilterType("all");
    setFilterSeen("all");
    setFilterPlayed("all");
    setFilterFavorite(false);
    setFilterArchitecture("all");
    setFilterCountry("all");
    setFilterSizeRange("all");
    setRawSearchQuery("");
    setSearchQuery("");
    if (onSearchQueryChange) {
      onSearchQueryChange("");
    }
  };

  const hasActiveFilters = 
    filterBrand !== "all" || 
    filterType !== "all" || 
    filterSeen !== "all" || 
    filterPlayed !== "all" || 
    filterFavorite || 
    filterArchitecture !== "all" ||
    filterCountry !== "all" ||
    filterSizeRange !== "all" ||
    rawSearchQuery !== "";

  // Dynamic search suggestions list
  const suggestions = useMemo(() => {
    return getSearchSuggestions(pianos, rawSearchQuery);
  }, [rawSearchQuery, pianos]);

  return (
    <div className="space-y-6" id="piano-list-view">
      
      {/* Search and Layout Toolbar (High-End Gallery Aesthetics) */}
      <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center justify-between border-b border-neutral-800 pb-4">
        {/* Search Input with Autocomplete Suggestion Flyout */}
        <div className="relative flex-1 max-w-md" ref={searchContainerRef}>
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-neutral-500 pointer-events-none" />
          <input
            type="text"
            placeholder="Search brand, model, tags, serial..."
            value={rawSearchQuery}
            onFocus={() => setShowSuggestions(true)}
            onChange={(e) => {
              setRawSearchQuery(e.target.value);
              setShowSuggestions(true);
              setActiveSuggestionIndex(-1);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveSuggestionIndex(prev => {
                  const count = suggestions.length + (recentSearches.length > 0 ? recentSearches.length : 0);
                  if (count === 0) return -1;
                  return prev < count - 1 ? prev + 1 : 0;
                });
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveSuggestionIndex(prev => {
                  const count = suggestions.length + (recentSearches.length > 0 ? recentSearches.length : 0);
                  if (count === 0) return -1;
                  return prev > 0 ? prev - 1 : count - 1;
                });
              } else if (e.key === "Enter") {
                e.preventDefault();
                if (activeSuggestionIndex >= 0) {
                  const merged = [...suggestions, ...recentSearches];
                  if (merged[activeSuggestionIndex]) {
                    executeSearch(merged[activeSuggestionIndex]);
                  }
                } else {
                  executeSearch(rawSearchQuery);
                }
              } else if (e.key === "Escape") {
                setShowSuggestions(false);
              }
            }}
            className="w-full pl-11 pr-10 py-2.5 bg-neutral-900 border border-neutral-850 rounded-xl text-sm text-neutral-100 placeholder-neutral-500 focus:border-amber-500 focus:outline-none transition-all font-sans"
          />
          {rawSearchQuery && (
            <button 
              onClick={() => {
                setRawSearchQuery("");
                setSearchQuery("");
                if (onSearchQueryChange) onSearchQueryChange("");
              }}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-300 focus:outline-none cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {/* Autocomplete dropdown flyout */}
          {showSuggestions && (suggestions.length > 0 || recentSearches.length > 0) && (
            <div className="absolute top-full left-0 right-0 mt-2 z-50 bg-neutral-950/95 border border-neutral-800 rounded-xl shadow-2xl backdrop-blur-md overflow-hidden animate-fade-in divide-y divide-neutral-900/60 max-h-80 overflow-y-auto custom-scrollbar">
              {/* Autocomplete Suggestions */}
              {suggestions.length > 0 && (
                <div className="p-2">
                  <div className="px-2.5 py-1 text-[9px] font-mono uppercase tracking-wider text-neutral-500 font-bold flex items-center gap-1.5">
                    <Sparkles className="w-3 h-3 text-amber-500" />
                    <span>Smart Matches</span>
                  </div>
                  <div className="space-y-0.5 mt-1">
                    {suggestions.map((suggestion, idx) => {
                      const isSelected = idx === activeSuggestionIndex;
                      return (
                        <button
                          key={`sug-${idx}`}
                          type="button"
                          onClick={() => executeSearch(suggestion)}
                          className={`w-full text-left px-2.5 py-1.5 text-xs rounded-lg transition-colors flex items-center justify-between cursor-pointer focus:outline-none ${
                            isSelected ? "bg-amber-500 text-neutral-950 font-bold" : "text-neutral-300 hover:bg-neutral-900/50"
                          }`}
                        >
                          <span className="truncate">{suggestion}</span>
                          <span className={`text-[8px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded ${isSelected ? "bg-neutral-950/20 text-neutral-950" : "bg-amber-500/10 text-amber-500"}`}>
                            Catalog Match
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Recent searches history */}
              {recentSearches.length > 0 && (
                <div className="p-2">
                  <div className="px-2.5 py-1 text-[9px] font-mono uppercase tracking-wider text-neutral-500 font-bold flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <History className="w-3 h-3 text-neutral-500" />
                      <span>Recent Searches</span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        clearRecentSearches();
                        setRecentSearches([]);
                      }}
                      className="text-[9px] text-rose-500 hover:text-rose-400 font-bold hover:underline bg-transparent border-none cursor-pointer focus:outline-none uppercase"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="space-y-0.5 mt-1">
                    {recentSearches.map((term, idx) => {
                      const adjustedIdx = suggestions.length + idx;
                      const isSelected = adjustedIdx === activeSuggestionIndex;
                      return (
                        <button
                          key={`rec-${idx}`}
                          type="button"
                          onClick={() => executeSearch(term)}
                          className={`w-full text-left px-2.5 py-1.5 text-xs rounded-lg transition-colors flex items-center gap-2 cursor-pointer focus:outline-none ${
                            isSelected ? "bg-amber-500 text-neutral-950 font-bold" : "text-neutral-400 hover:bg-neutral-900/50 text-neutral-350"
                          }`}
                        >
                          <History className={`w-3.5 h-3.5 flex-shrink-0 ${isSelected ? "text-neutral-950/60" : "text-neutral-500"}`} />
                          <span className="truncate">{term}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Toolbar Controls */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Advanced Filter Toggle */}
          <button
            onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
            className={`flex items-center gap-2 px-4 py-2.5 border rounded-xl text-xs font-bold transition-all cursor-pointer focus:outline-none ${
              showAdvancedFilters || hasActiveFilters
                ? "bg-amber-500/10 border-amber-500 text-amber-500"
                : "bg-neutral-900/40 border-neutral-805 hover:border-neutral-700 text-neutral-300"
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Showroom Filters</span>
            {hasActiveFilters && (
              <span className="ml-1 bg-amber-500 text-neutral-950 px-1.5 py-0.2 rounded-full font-mono text-[9px] font-black">
                *
              </span>
            )}
          </button>

          {/* Sorter Dropdown with custom borders */}
          <div className="relative flex items-center bg-neutral-900/40 border border-neutral-800 rounded-xl px-3.5 py-1.5 hover:border-neutral-700 transition-colors">
            <ArrowUpDown className="w-3.5 h-3.5 text-neutral-500 mr-2" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-transparent border-none text-xs font-bold text-neutral-300 focus:ring-0 focus:outline-none py-1 pr-6 cursor-pointer select-none"
            >
              <option value="brand" className="bg-neutral-900">Brand (A-Z)</option>
              <option value="brand-desc" className="bg-neutral-900">Brand (Z-A)</option>
              <option value="model" className="bg-neutral-900">Model</option>
              <option value="rating-desc" className="bg-neutral-900">Rating (Highest)</option>
              <option value="dateSeen-desc" className="bg-neutral-900">Recently Seen</option>
              <option value="datePlayed-desc" className="bg-neutral-900">Recently Played</option>
              <option value="year" className="bg-neutral-900">Year Built</option>
            </select>
          </div>

          {/* Layout Switcher (Grid / List / Map Layout mode selection) */}
          <div className="flex bg-neutral-900 p-1.5 rounded-xl border border-neutral-800">
            <button
              onClick={() => setLayoutMode("grid")}
              className={`p-1.5 rounded-lg transition-all cursor-pointer focus:outline-none ${
                layoutMode === "grid" ? "bg-amber-500 text-neutral-950 shadow-sm font-bold" : "text-neutral-500 hover:text-neutral-300"
              }`}
              title="Grid Layout"
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setLayoutMode("list")}
              className={`p-1.5 rounded-lg transition-all cursor-pointer focus:outline-none ${
                layoutMode === "list" ? "bg-amber-500 text-neutral-950 shadow-sm font-bold" : "text-neutral-500 hover:text-neutral-300"
              }`}
              title="List Layout"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              onClick={() => setLayoutMode("map")}
              className={`p-1.5 rounded-lg transition-all cursor-pointer focus:outline-none ${
                layoutMode === "map" ? "bg-amber-500 text-neutral-950 shadow-sm font-bold" : "text-neutral-500 hover:text-neutral-300"
              }`}
              title="Map Layout"
            >
              <MapPin className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Advanced Filters Panel */}
      {showAdvancedFilters && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-neutral-900/60 border border-neutral-800 p-5 rounded-2xl animate-fade-in text-xs">
          
          {/* Brand Filter */}
          <div className="flex flex-col gap-1.5">
            <label className="font-bold text-neutral-400 uppercase tracking-wider text-[10px]">Manufacturer</label>
            <select
              value={filterBrand}
              onChange={(e) => setFilterBrand(e.target.value)}
              className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-amber-500 cursor-pointer"
            >
              <option value="all">All Brands</option>
              {uniqueBrands.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>

          {/* Type Filter */}
          <div className="flex flex-col gap-1.5">
            <label className="font-bold text-neutral-400 uppercase tracking-wider text-[10px]">Acoustic Architecture</label>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-amber-500 cursor-pointer"
            >
              <option value="all">All Types</option>
              {uniqueTypes.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          {/* Architecture Category Filter */}
          <div className="flex flex-col gap-1.5">
            <label className="font-bold text-neutral-400 uppercase tracking-wider text-[10px]">Architecture Class</label>
            <select
              value={filterArchitecture}
              onChange={(e) => setFilterArchitecture(e.target.value)}
              className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-amber-500 cursor-pointer"
            >
              <option value="all">All Classes</option>
              <option value="grand">Grands</option>
              <option value="upright">Uprights / Verticals</option>
              <option value="digital">Digital / Hybrids</option>
            </select>
          </div>

          {/* Country of Origin Filter */}
          <div className="flex flex-col gap-1.5">
            <label className="font-bold text-neutral-400 uppercase tracking-wider text-[10px]">Country of Origin</label>
            <select
              value={filterCountry}
              onChange={(e) => setFilterCountry(e.target.value)}
              className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-amber-500 cursor-pointer"
            >
              <option value="all">All Countries</option>
              {availableCountries.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          {/* Physical Size Class Filter */}
          <div className="flex flex-col gap-1.5">
            <label className="font-bold text-neutral-400 uppercase tracking-wider text-[10px]">Physical Size Class</label>
            <select
              value={filterSizeRange}
              onChange={(e) => setFilterSizeRange(e.target.value)}
              className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-amber-500 cursor-pointer"
            >
              <option value="all">All Sizes</option>
              <option value="small">Small (Console/Spinet / Grand &lt; 5'5")</option>
              <option value="medium">Medium (Studio / Grand 5'5"-6'7")</option>
              <option value="large">Large (Professional / Concert &gt; 6'7")</option>
            </select>
          </div>

          {/* Seen Filter */}
          <div className="flex flex-col gap-1.5">
            <label className="font-bold text-neutral-400 uppercase tracking-wider text-[10px]">Seen Status</label>
            <select
              value={filterSeen}
              onChange={(e) => setFilterSeen(e.target.value)}
              className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-amber-500 cursor-pointer"
            >
              <option value="all">All Records</option>
              <option value="seen">Seen Only</option>
              <option value="unseen">Unseen Only</option>
            </select>
          </div>

          {/* Played Filter */}
          <div className="flex flex-col gap-1.5">
            <label className="font-bold text-neutral-400 uppercase tracking-wider text-[10px]">Performance Played</label>
            <select
              value={filterPlayed}
              onChange={(e) => setFilterPlayed(e.target.value)}
              className="w-full px-3 py-2 bg-neutral-950 border border-neutral-800 rounded-lg text-neutral-200 focus:outline-none focus:border-amber-500 cursor-pointer"
            >
              <option value="all">All Records</option>
              <option value="played">Played Only</option>
              <option value="unplayed">Unplayed Only</option>
            </select>
          </div>

          {/* Favorites Filter Button */}
          <div className="flex flex-col justify-end">
            <button
              onClick={() => setFilterFavorite(!filterFavorite)}
              className={`flex items-center justify-center gap-2 py-2 border rounded-lg font-bold transition-all cursor-pointer text-xs h-[38px] ${
                filterFavorite 
                  ? "bg-amber-500/10 border-amber-500 text-amber-500" 
                  : "bg-neutral-950 border-neutral-805 text-neutral-400 hover:text-neutral-200 hover:border-neutral-700"
              }`}
            >
              <Star className={`w-4 h-4 ${filterFavorite ? "fill-amber-500" : ""}`} />
              <span>Favorites Only</span>
            </button>
          </div>
        </div>
      )}

      {/* Matching summary & reset action */}
      {hasActiveFilters && (
        <div className="flex items-center justify-between bg-neutral-950/40 px-5 py-3 border border-neutral-800/80 rounded-xl animate-fade-in">
          <div className="text-xs text-neutral-400 font-medium">
            Found <span className="text-neutral-100 font-bold">{sortedPianos.length}</span> matching exhibition pieces.
          </div>
          <button
            onClick={resetFilters}
            className="text-xs text-amber-500 hover:text-amber-400 font-bold transition-all flex items-center gap-1 underline cursor-pointer"
          >
            <span>Reset Active Filters</span>
          </button>
        </div>
      )}

      {/* Main Piano List Render */}
      {sortedPianos.length === 0 ? (
        <div className="premium-card bg-neutral-900/40 border border-neutral-800 rounded-2xl p-16 text-center space-y-5">
          <div className="text-4xl">🎼</div>
          <h4 className="text-base font-serif font-bold text-neutral-200">No matching specimens located.</h4>
          <p className="text-xs text-neutral-500 max-w-sm mx-auto leading-relaxed">Adjust your showroom filters or search query to explore the instrument database, or register a new specimen.</p>
          
          {zeroResultsAlternatives.length > 0 && (
            <div className="bg-neutral-950/80 border border-neutral-850 p-4 rounded-xl max-w-md mx-auto space-y-2.5 animate-fade-in text-left">
              <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-neutral-400 font-bold">
                <HelpCircle className="w-3.5 h-3.5 text-amber-500" />
                <span>Did you mean?</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {zeroResultsAlternatives.map((alt, idx) => (
                  <button
                    key={`alt-${idx}`}
                    onClick={() => executeSearch(alt)}
                    className="px-2.5 py-1.5 bg-neutral-900 hover:bg-amber-500 hover:text-neutral-950 text-neutral-300 font-bold rounded-lg text-xs cursor-pointer transition-all border border-neutral-800 hover:border-transparent active:scale-95"
                  >
                    {alt}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-center gap-3 pt-2">
            {hasActiveFilters && (
              <button
                onClick={resetFilters}
                className="px-4 py-2.5 bg-neutral-950 border border-neutral-800 hover:border-neutral-700 text-neutral-300 text-xs font-bold rounded-xl cursor-pointer transition-all active:scale-95"
              >
                Clear Filters
              </button>
            )}
            <button
              onClick={onAddNewPiano}
              className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-neutral-950 text-xs font-bold rounded-xl cursor-pointer transition-all active:scale-95"
            >
              Register New Piano
            </button>
          </div>
        </div>
      ) : layoutMode === "map" ? (
        /* MAP LAYOUT (Interactive Satellite Mapping) */
        <PianoDiscoveryMap
          pianos={pianos}
          onSelectPiano={onSelectPiano}
          onAddNewPianoAtCoords={onAddNewPianoAtCoords}
          interactiveMode={false}
        />
      ) : layoutMode === "grid" ? (
        /* GRID LAYOUT (Luxury Showcase Cards) */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {sortedPianos.map((piano) => (
            <div
              key={piano.id}
              onClick={() => onSelectPiano(piano)}
              className="group frosted-card rounded-2xl overflow-hidden hover:border-amber-500/45 transition-all duration-300 flex flex-col cursor-pointer museum-glow hover:-translate-y-1.5"
            >
              {/* Photo header portrait style */}
              <div className="relative aspect-[16/10] w-full bg-stone-950 border-b border-neutral-800/40 overflow-hidden flex items-center justify-center">
                {/* Completion Status Badge overlay (top-left) */}
                {(() => {
                  const missingFields = getMissingPianoFields(piano);
                  const isComplete = missingFields.length === 0;
                  return (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!isComplete) {
                          setActiveBubblePiano(piano);
                        }
                      }}
                      className={`absolute top-3 left-3 z-20 flex items-center justify-center w-7 h-7 rounded-full shadow-md backdrop-blur-md transition-all border ${
                        isComplete
                          ? "bg-emerald-500/95 border-emerald-400 text-white cursor-default"
                          : "bg-rose-655 bg-rose-600 border-rose-400 text-white cursor-pointer hover:scale-110 hover:bg-rose-500 active:scale-95"
                      }`}
                      title={isComplete ? "Specimen fully documented" : "Specimen incomplete (Click to see what's missing)"}
                    >
                      {isComplete ? (
                        <Check className="w-3.5 h-3.5 text-white stroke-[3.5px]" />
                      ) : (
                        <X className="w-3.5 h-3.5 text-white stroke-[3.5px]" />
                      )}
                    </button>
                  );
                })()}

                {piano.photos && piano.photos.length > 0 ? (
                  <img
                    src={piano.photos[0]}
                    alt={`${piano.brand} ${piano.model}`}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  /* Elegant Vector Key representation for lack of photos */
                  <div className="w-full h-full bg-stone-950 flex flex-col justify-between relative overflow-hidden select-none">
                    <div className="flex-1 flex flex-col justify-center items-center p-4 relative z-10">
                      <span className="text-[8px] font-mono font-black text-amber-500/85 uppercase tracking-widest bg-amber-500/5 border border-amber-500/10 px-2 py-0.5 rounded mb-2">
                        Catalog Specimen
                      </span>
                      <h4 className="font-serif text-lg font-bold text-stone-200 keep-text-white tracking-wider text-center max-w-[90%] truncate">
                        {highlightText(piano.brand, searchQuery)}
                      </h4>
                      <p className="text-[10px] text-stone-400 keep-text-light-gray font-mono uppercase tracking-wide">Model {highlightText(piano.model, searchQuery)}</p>
                      
                      {piano.hasCloudPhotos && (!piano.photos || piano.photos.length === 0) && (
                        <span className="text-[9px] font-mono font-bold text-amber-400 bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 rounded-full mt-2 flex items-center gap-1 shadow-sm">
                          <Cloud className="w-3 h-3 text-amber-400" />
                          <span>Picture available to sync</span>
                        </span>
                      )}
                    </div>
                    {/* Beautiful proportional piano keys (C to C, 2 Octaves) */}
                    <div className="w-full h-[45%] relative border-t border-stone-800/80">
                      <div className="absolute inset-0 flex">
                        {Array.from({ length: 15 }).map((_, index) => (
                          <div 
                            key={index} 
                            className="flex-1 bg-gradient-to-b from-stone-100 to-white border-r border-stone-300 last:border-r-0 rounded-b-[1px] shadow-[inset_0_-2px_2px_rgba(0,0,0,0.1),0_1px_1px_rgba(0,0,0,0.15)]"
                          />
                        ))}
                      </div>
                      {[1, 2, 4, 5, 6, 8, 9, 11, 12, 13].map((boundaryIndex) => {
                        const leftPercent = (boundaryIndex * 100) / 15;
                        return (
                          <div
                            key={boundaryIndex}
                            className="absolute top-0 bg-gradient-to-b from-stone-800 via-stone-900 to-neutral-950 rounded-b-[2px] shadow-[0_1.5px_2px_rgba(0,0,0,0.35)]"
                            style={{
                              left: `calc(${leftPercent}% - 1.85%)`,
                              width: "3.7%",
                              height: "60%",
                              zIndex: 10,
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Rating overlay badge */}
                <div className="absolute bottom-3 right-3 bg-neutral-950/80 backdrop-blur-md border border-neutral-800/60 px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold text-amber-500 flex items-center gap-1 shadow-sm">
                  <span>★ {piano.rating}/10</span>
                </div>

                {/* Favorite badge overlay */}
                {piano.favorite && (
                  <div className="absolute top-3 right-3 bg-amber-500 border border-amber-600 p-1.5 rounded-full text-neutral-950 shadow-md">
                    <Star className="w-3.5 h-3.5 fill-neutral-950 text-neutral-950" />
                  </div>
                )}

                {/* Instrument Architecture Type badge */}
                <div className="absolute bottom-3 left-3 bg-amber-500 text-neutral-950 px-2.5 py-0.5 rounded text-[9px] uppercase font-mono tracking-widest font-black">
                  {piano.type}
                </div>
              </div>

              {/* Specs & description */}
              <div className="p-5 flex-1 flex flex-col justify-between space-y-4 text-left">
                <div className="space-y-1.5">
                  <h3 className="font-serif text-lg font-bold tracking-wide text-neutral-100 group-hover:text-amber-500 transition-colors leading-tight">
                    {highlightText(piano.brand, searchQuery)}
                  </h3>
                  <div className="flex items-center gap-1.5 text-xs text-neutral-400 font-sans">
                    <span className="font-semibold">Model {highlightText(piano.model, searchQuery)}</span>
                    {piano.year && (
                      <>
                        <span className="text-neutral-600">&bull;</span>
                        <span className="font-mono">{piano.year}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Custom Location & State logs */}
                <div className="space-y-2.5 border-t border-neutral-800 pt-3.5 text-[11px] text-neutral-400">
                  {piano.location ? (
                    <div className="flex items-center gap-1.5 truncate">
                      <MapPin className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
                      <span className="truncate font-medium">{highlightText(piano.location, searchQuery)}</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-neutral-600 italic">
                      <MapPin className="w-3.5 h-3.5 text-neutral-800 flex-shrink-0" />
                      <span>Showroom unlogged</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between border-t border-neutral-950 pt-2 font-mono uppercase text-[9px] tracking-wider text-neutral-500">
                    <div className="flex items-center gap-3">
                      {piano.seen && (
                        <div className="flex items-center gap-1">
                          <Eye className="w-3 h-3 text-amber-500" />
                          <span>Seen</span>
                        </div>
                      )}
                      {piano.played && (
                        <div className="flex items-center gap-1">
                          <CheckCircle className="w-3 h-3 text-emerald-500" />
                          <span>Played</span>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onOpenTuningLog) {
                          onOpenTuningLog(piano);
                        } else {
                          onSelectPiano(piano);
                        }
                      }}
                      className={`flex items-center gap-1 px-2 py-0.5 rounded font-bold font-mono text-[9px] tracking-wider transition-all cursor-pointer active:scale-95 ${
                        (piano.tuned || (piano.tuningLogs && piano.tuningLogs.length > 0))
                          ? "bg-sky-500/15 border border-sky-500/35 text-sky-400 hover:bg-sky-500/25 hover:text-sky-300"
                          : "bg-neutral-900 border border-neutral-800 text-neutral-500 hover:text-neutral-300 hover:bg-neutral-850"
                      }`}
                      title="Click to view and edit tuning logs"
                    >
                      <Wrench className={`w-3 h-3 ${(piano.tuned || (piano.tuningLogs && piano.tuningLogs.length > 0)) ? "text-sky-400" : "text-neutral-500"}`} />
                      <span>{(piano.tuned || (piano.tuningLogs && piano.tuningLogs.length > 0)) ? "Tuned" : "+ Tuning"}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* LIST LAYOUT (Refined Display Rows) */
        <div className="space-y-3">
          {sortedPianos.map((piano) => (
            <div
              key={piano.id}
              onClick={() => onSelectPiano(piano)}
              className="group frosted-card rounded-2xl overflow-hidden hover:border-amber-500/40 transition-all duration-300 flex items-center p-3.5 cursor-pointer gap-5 hover:-translate-x-1"
            >
              {/* Thumbnail frame with zoom effect */}
              <div className="relative w-16 h-16 rounded-xl bg-neutral-950 border border-neutral-850 overflow-hidden flex items-center justify-center flex-shrink-0">
                {/* Completion Status Badge overlay (bottom-left of thumbnail cell) */}
                {(() => {
                  const missingFields = getMissingPianoFields(piano);
                  const isComplete = missingFields.length === 0;
                  return (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!isComplete) {
                          setActiveBubblePiano(piano);
                        }
                      }}
                      className={`absolute bottom-0.5 left-0.5 z-10 flex items-center justify-center w-5 h-5 rounded-full shadow-sm backdrop-blur-md transition-all border ${
                        isComplete
                          ? "bg-emerald-500/95 border-emerald-400 text-white cursor-default"
                          : "bg-rose-600 border-rose-400 text-white cursor-pointer hover:scale-110 hover:bg-rose-500 active:scale-95"
                      }`}
                      title={isComplete ? "Specimen fully documented" : "Specimen incomplete (Click to see what's missing)"}
                    >
                      {isComplete ? (
                        <Check className="w-2.5 h-2.5 text-white stroke-[3.5px]" />
                      ) : (
                        <X className="w-2.5 h-2.5 text-white stroke-[3.5px]" />
                      )}
                    </button>
                  );
                })()}

                {piano.photos && piano.photos.length > 0 ? (
                  <img
                    src={piano.photos[0]}
                    alt={`${piano.brand} ${piano.model}`}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-amber-500">keys</span>
                )}
                {piano.favorite && (
                  <div className="absolute top-1 right-1 bg-amber-500 rounded-full p-0.5 text-neutral-950 shadow">
                    <Star className="w-2.5 h-2.5 fill-neutral-950 text-neutral-950" />
                  </div>
                )}
              </div>

              {/* Grid Column Layout for List items */}
              <div className="flex-1 min-w-0 grid grid-cols-1 md:grid-cols-4 gap-3 md:gap-4 items-center text-left">
                
                {/* Brand & Model metadata */}
                <div className="md:col-span-1 min-w-0">
                  <h4 className="font-serif text-base font-bold text-neutral-100 group-hover:text-amber-500 transition-colors truncate">
                    {highlightText(piano.brand, searchQuery)}
                  </h4>
                  <p className="text-xs text-neutral-400 truncate font-semibold">Model {highlightText(piano.model, searchQuery)}</p>
                </div>

                {/* Specifics & Type Tag */}
                <div className="md:col-span-1 text-xs text-neutral-400">
                  <span className="bg-amber-500/10 border border-amber-500/20 text-amber-500 px-2.5 py-0.5 rounded font-mono text-[9px] uppercase tracking-widest font-bold">
                    {piano.type}
                  </span>
                  {piano.year && (
                    <span className="ml-2 text-neutral-500 font-mono">({piano.year})</span>
                  )}
                </div>

                {/* Location Log */}
                <div className="md:col-span-1 text-xs text-neutral-400 flex items-center gap-1.5 truncate">
                  {piano.location ? (
                    <>
                      <MapPin className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
                      <span className="truncate font-medium">{highlightText(piano.location, searchQuery)}</span>
                    </>
                  ) : (
                    <span className="text-neutral-600 font-sans italic">Showroom unlogged</span>
                  )}
                </div>

                {/* Rating & Actions Indicators */}
                <div className="md:col-span-1 flex items-center justify-between sm:justify-start gap-3 sm:ml-auto">
                  <div className="flex items-center gap-1.5">
                    {piano.seen && <Eye className="w-4 h-4 text-amber-500" title="Seen" />}
                    {piano.played && <CheckCircle className="w-4 h-4 text-emerald-500" title="Played" />}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onOpenTuningLog) {
                          onOpenTuningLog(piano);
                        } else {
                          onSelectPiano(piano);
                        }
                      }}
                      className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold transition-all cursor-pointer active:scale-95 ${
                        (piano.tuned || (piano.tuningLogs && piano.tuningLogs.length > 0))
                          ? "bg-sky-500/15 border border-sky-500/35 text-sky-400 hover:bg-sky-500/25"
                          : "bg-neutral-900 border border-neutral-800 text-neutral-500 hover:text-neutral-300"
                      }`}
                      title="Click to view and edit tuning logs"
                    >
                      <Wrench className="w-3 h-3" />
                      <span>{(piano.tuned || (piano.tuningLogs && piano.tuningLogs.length > 0)) ? "Tuned" : "Tuning"}</span>
                    </button>
                  </div>
                  <div className="text-xs font-mono font-bold text-amber-500 bg-neutral-950 px-2.5 py-1 rounded-lg border border-neutral-800">
                    ★ {piano.rating}/10
                  </div>
                </div>

              </div>
            </div>
          ))}
        </div>
      )}

      {/* Information Bubble / Modal for Missing Catalog Fields */}
      {activeBubblePiano && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
          onClick={() => setActiveBubblePiano(null)}
        >
          <div 
            className="bg-neutral-900 border border-neutral-800 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl animate-scale-up"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-5 border-b border-neutral-800 bg-neutral-950/40 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-rose-500/10 border border-rose-500/25 flex items-center justify-center text-rose-500">
                  <X className="w-4 h-4 text-rose-500 stroke-[3px]" />
                </div>
                <div className="text-left">
                  <h3 className="font-serif text-sm font-bold text-neutral-100">
                    {activeBubblePiano.brand} {activeBubblePiano.model}
                  </h3>
                  <p className="text-[11px] text-neutral-400">Specimen Completeness Checklist</p>
                </div>
              </div>
              <button
                onClick={() => setActiveBubblePiano(null)}
                className="p-1.5 hover:bg-neutral-850 rounded-lg text-neutral-400 hover:text-neutral-200 transition-colors focus:outline-none"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 space-y-4 text-left">
              <p className="text-xs text-neutral-400 leading-relaxed">
                To complete this exhibition entry and unlock all catalog capabilities, please fill in the following remaining spaces in the registry:
              </p>

              <div className="bg-neutral-950/50 border border-neutral-850 rounded-xl p-4 divide-y divide-neutral-900/60 max-h-56 overflow-y-auto custom-scrollbar">
                {getMissingPianoFields(activeBubblePiano).map((field) => (
                  <div key={field.key} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0 text-xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 flex-shrink-0 animate-pulse" />
                    <span className="text-neutral-300 font-medium">{field.label}</span>
                    <span className="ml-auto text-[10px] font-mono text-neutral-500 font-bold bg-neutral-900/80 border border-neutral-850 px-2 py-0.5 rounded">empty space</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-neutral-800 bg-neutral-950/40 flex justify-end gap-2.5">
              <button
                onClick={() => setActiveBubblePiano(null)}
                className="px-4 py-2 bg-neutral-800 hover:bg-neutral-750 text-neutral-300 text-xs font-bold rounded-xl transition-colors focus:outline-none cursor-pointer"
              >
                Dismiss
              </button>
              <button
                onClick={() => {
                  const piano = activeBubblePiano;
                  setActiveBubblePiano(null);
                  onSelectPiano(piano); // This opens the detail, from which they can click "Edit Specs"
                }}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-neutral-950 text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 focus:outline-none cursor-pointer active:scale-95"
              >
                <span>Edit Specimen</span>
                <ArrowRight className="w-3.5 h-3.5 text-neutral-950" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
