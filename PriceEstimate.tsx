/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from "react";
import { 
  Calculator, 
  TrendingUp, 
  HelpCircle, 
  Star, 
  Calendar, 
  Award, 
  Info, 
  RefreshCw, 
  BookOpen, 
  ShieldAlert, 
  DollarSign, 
  ChevronRight,
  Sparkles,
  ArrowRight,
  Eye,
  Check,
  Percent
} from "lucide-react";
import { Piano } from "../types";
import { getManufacturers, getModels, lookupSerialNumber } from "../dbRef";
import { RefManufacturer, RefModel, PianoType } from "../dbRefTypes";
import { SEED_PRICES } from "../refPrices";
import { 
  calculateValuation, 
  ValuationCondition, 
  ValuationRestoration, 
  MarketCondition, 
  ProvenanceLevel, 
  ValuationInput,
  ValuationResult,
  CONDITION_MULTIPLIERS,
  MARKET_MULTIPLIERS,
  PROVENANCE_MULTIPLIERS,
  getBrandFactor,
  getAgeFactor,
  getRestorationFactor,
  getHistoricalFactor
} from "../valuationConfig";

interface PriceEstimateProps {
  pianos: Piano[];
  activeThemeId?: string;
}

export default function PriceEstimate({ pianos = [], activeThemeId }: PriceEstimateProps) {
  // Main estimator states
  const [selectedBrand, setSelectedBrand] = useState<string>("");
  const [selectedModel, setSelectedModel] = useState<string>("");
  const [manufacturingYear, setManufacturingYear] = useState<number | "">("");
  const [serialNumber, setSerialNumber] = useState<string>("");
  const [manualMsrp, setManualMsrp] = useState<number | "">("");
  const [isMsrpOverridden, setIsMsrpOverridden] = useState<boolean>(false);
  
  const [condition, setCondition] = useState<ValuationCondition>("Good");
  const [restoration, setRestoration] = useState<ValuationRestoration>("Original");
  const [marketCondition, setMarketCondition] = useState<MarketCondition>("Balanced Market");
  const [provenance, setProvenance] = useState<ProvenanceLevel>("None / Standard");
  
  const [uncertaintyMargin, setUncertaintyMargin] = useState<number>(10); // 10% default
  
  // Auxiliary loading & database states
  const [refManufacturers, setRefManufacturers] = useState<RefManufacturer[]>([]);
  const [refModels, setRefModels] = useState<RefModel[]>([]);
  const [isLoadingRef, setIsLoadingRef] = useState<boolean>(false);
  const [serialLookupYear, setSerialLookupYear] = useState<number | null>(null);
  const [isLookingUpSerial, setIsLookingUpSerial] = useState<boolean>(false);
  const [selectedLoggedPianoId, setSelectedLoggedPianoId] = useState<string>("");

  // Load Manufacturers and Models on mount
  useEffect(() => {
    const fetchRef = async () => {
      setIsLoadingRef(true);
      try {
        const mans = await getManufacturers();
        const mods = await getModels();
        setRefManufacturers(mans);
        setRefModels(mods);
      } catch (err) {
        console.error("Failed to load reference metadata for valuation:", err);
      } finally {
        setIsLoadingRef(false);
      }
    };
    fetchRef();
  }, []);

  // Merge manufacturers from reference and user catalog for brand dropdown
  const brandList = useMemo(() => {
    const refBrands = refManufacturers.map(m => m.brand);
    const userBrands = pianos.map(p => p.brand).filter(Boolean);
    const combined = Array.from(new Set([...refBrands, ...userBrands])).sort();
    return combined;
  }, [refManufacturers, pianos]);

  // Merge models from reference and user catalog for selected brand
  const modelList = useMemo(() => {
    if (!selectedBrand) return [];
    const normBrand = selectedBrand.toLowerCase().trim();
    
    const refModsForBrand = refModels
      .filter(m => m.brand.toLowerCase().trim() === normBrand)
      .map(m => m.modelName);
      
    const userModsForBrand = pianos
      .filter(p => p.brand && p.brand.toLowerCase().trim() === normBrand)
      .map(p => p.model)
      .filter(Boolean);
      
    return Array.from(new Set([...refModsForBrand, ...userModsForBrand])).sort();
  }, [selectedBrand, refModels, pianos]);

  // Lookup Serial Number in background
  useEffect(() => {
    if (!selectedBrand || !serialNumber.trim()) {
      setSerialLookupYear(null);
      return;
    }
    
    const delayDebounceFn = setTimeout(async () => {
      setIsLookingUpSerial(true);
      try {
        const res = await lookupSerialNumber(selectedBrand, serialNumber.trim());
        if (res && res.exactMatch) {
          setSerialLookupYear(res.exactMatch.year);
          // Set manufacturing year to this looked up year
          setManufacturingYear(res.exactMatch.year);
        } else {
          setSerialLookupYear(null);
        }
      } catch (err) {
        console.error("Serial number lookup failed:", err);
        setSerialLookupYear(null);
      } finally {
        setIsLookingUpSerial(false);
      }
    }, 450); // Debounce lookup

    return () => clearTimeout(delayDebounceFn);
  }, [selectedBrand, serialNumber]);

  // Handle Load/Select of User's Logged Piano
  const handleLoadLoggedPiano = (pianoId: string) => {
    setSelectedLoggedPianoId(pianoId);
    if (!pianoId) return;
    
    const target = pianos.find(p => p.id === pianoId);
    if (!target) return;
    
    setSelectedBrand(target.brand || "");
    setSelectedModel(target.model || "");
    
    if (target.year) {
      const parsedYear = parseInt(target.year, 10);
      if (!isNaN(parsedYear)) {
        setManufacturingYear(parsedYear);
      } else {
        setManufacturingYear("");
      }
    } else {
      setManufacturingYear("");
    }
    
    setSerialNumber(target.serialNumber || "");
    setIsMsrpOverridden(false);
    setManualMsrp("");
    
    // Map condition
    const condText = target.condition;
    if (condText === "Mint" || condText === "New") {
      setCondition("Mint");
    } else if (condText === "Excellent") {
      setCondition("Excellent");
    } else if (condText === "Good") {
      setCondition("Good");
    } else if (condText === "Fair") {
      setCondition("Fair");
    } else if (condText === "Poor") {
      setCondition("Poor");
    } else {
      setCondition("Good");
    }
    
    setRestoration("Original"); // Default to Original unless otherwise set
    setMarketCondition("Balanced Market");
    setProvenance("None / Standard");
  };

  // Determine MSRP based on Brand, Model and Manufacturing Year
  const matchedMSRPResult = useMemo(() => {
    if (!selectedBrand || !selectedModel) return null;
    const normBrand = selectedBrand.toLowerCase().trim();
    const normModel = selectedModel.toLowerCase().trim();
    
    // 1. Search in SEED_PRICES which has potentially multiple records
    const matches = SEED_PRICES.filter(
      p => p.brand.toLowerCase().trim() === normBrand &&
           p.modelName.toLowerCase().trim() === normModel
    );
    
    if (matches.length > 0) {
      // If multiple records, find the one closest to manufacturingYear
      const targetYear = manufacturingYear !== "" ? manufacturingYear : new Date().getFullYear();
      let bestMatch = matches[0];
      let minDiff = Math.abs(bestMatch.priceYear - targetYear);
      
      for (const item of matches) {
        const diff = Math.abs(item.priceYear - targetYear);
        if (diff < minDiff) {
          minDiff = diff;
          bestMatch = item;
        }
      }
      
      const avgMSRP = Math.round((bestMatch.estimatedPriceMin + bestMatch.estimatedPriceMax) / 2);
      return {
        msrp: avgMSRP,
        priceYear: bestMatch.priceYear,
        source: "Reference Database Retail Price Index",
        isEstimated: false
      };
    }
    
    // 2. Search in RefModel
    const modelMatch = refModels.find(
      m => m.brand.toLowerCase().trim() === normBrand &&
           m.modelName.toLowerCase().trim() === normModel
    );
    
    if (modelMatch && modelMatch.estimatedPriceMin !== undefined && modelMatch.estimatedPriceMax !== undefined) {
      const avgMSRP = Math.round((modelMatch.estimatedPriceMin + modelMatch.estimatedPriceMax) / 2);
      return {
        msrp: avgMSRP,
        priceYear: modelMatch.priceYear || 2026,
        source: "Reference Database Model Specifications",
        isEstimated: false
      };
    }
    
    // 3. Fallback check for similar model names or estimates
    return null;
  }, [selectedBrand, selectedModel, manufacturingYear, refModels]);

  // Determine final MSRP to use
  const finalMSRP = isMsrpOverridden && manualMsrp !== "" ? Number(manualMsrp) : (matchedMSRPResult?.msrp || 0);

  // Automatic Type & Category determination
  const pianoType = useMemo(() => {
    if (!selectedBrand || !selectedModel) return "Other";
    const match = refModels.find(
      m => m.brand.toLowerCase().trim() === selectedBrand.toLowerCase().trim() &&
           m.modelName.toLowerCase().trim() === selectedModel.toLowerCase().trim()
    );
    if (match) return match.pianoType;
    
    // Fallback from catalog
    const catMatch = pianos.find(
      p => p.brand.toLowerCase().trim() === selectedBrand.toLowerCase().trim() &&
           p.model.toLowerCase().trim() === selectedModel.toLowerCase().trim()
    );
    if (catMatch && catMatch.type) {
      return catMatch.type as PianoType;
    }
    return "Other";
  }, [selectedBrand, selectedModel, refModels, pianos]);

  // Year mapping
  const finalYear = useMemo(() => {
    if (serialLookupYear) return serialLookupYear;
    if (manufacturingYear !== "") return manufacturingYear;
    return new Date().getFullYear(); // default to current year if unspecified
  }, [serialLookupYear, manufacturingYear]);

  // Compile input and run Valuation Engine
  const valuationResult = useMemo<ValuationResult | null>(() => {
    if (!selectedBrand || !selectedModel || finalMSRP <= 0) return null;
    
    const valInput: ValuationInput = {
      brand: selectedBrand,
      model: selectedModel,
      pianoType: pianoType as any,
      msrp: finalMSRP,
      manufacturingYear: finalYear,
      condition,
      restoration,
      marketCondition,
      provenance,
      hasSerialNumber: !!serialNumber.trim(),
      isModelAmbiguous: selectedModel.toLowerCase().includes("model") && selectedModel.length < 8,
      isMSRPEstimated: !matchedMSRPResult || isMsrpOverridden,
      isYearEstimated: manufacturingYear === "" && !serialLookupYear
    };
    
    return calculateValuation(valInput, uncertaintyMargin / 100);
  }, [
    selectedBrand, 
    selectedModel, 
    finalMSRP, 
    pianoType, 
    finalYear, 
    condition, 
    restoration, 
    marketCondition, 
    provenance, 
    serialNumber, 
    matchedMSRPResult, 
    isMsrpOverridden, 
    manufacturingYear, 
    serialLookupYear, 
    uncertaintyMargin
  ]);

  // Simple currency helper
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0
    }).format(val);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 py-6 pb-24 space-y-8 animate-fade-in" id="price-estimate-tab">
      
      {/* Title & Description banner */}
      <div className="premium-card p-6 md:p-8 rounded-3xl bg-neutral-900 border border-neutral-800/80 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-amber-600/5 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none" />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 bg-amber-500/10 border border-amber-500/25 rounded-md text-[10px] font-mono text-amber-500 font-extrabold uppercase tracking-widest">
                Valuation Engine
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-serif font-bold text-neutral-100 tracking-wide">
              Integrated Price Estimate System
            </h1>
            <p className="text-xs md:text-sm text-neutral-400 max-w-2xl leading-relaxed">
              Calculate realistic current market valuations for historic, vintage, or contemporary pianos. Our standalone multi-factor algorithm integrates original retail indices, serial registries, degradation nodes, and restoration compounding curves.
            </p>
          </div>
          <div className="p-4 bg-neutral-950 border border-neutral-850 rounded-2xl shrink-0 flex items-center gap-3">
            <Calculator className="w-8 h-8 text-amber-500" />
            <div>
              <div className="text-[10px] font-mono text-neutral-500 uppercase tracking-widest">Active Core</div>
              <div className="text-xs font-bold text-neutral-200">Independent Valuation V2.1</div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Hand: Fields & Input panels */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Quick Pre-fill panel */}
          {pianos.length > 0 && (
            <div className="p-4 bg-neutral-900 border border-neutral-800/60 rounded-2xl space-y-3 shadow-md">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-mono font-bold uppercase tracking-wider text-neutral-400 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-amber-500" />
                  <span>Pre-fill from Logged Specimen</span>
                </label>
                {selectedLoggedPianoId && (
                  <button 
                    onClick={() => {
                      setSelectedLoggedPianoId("");
                      setSelectedBrand("");
                      setSelectedModel("");
                      setManufacturingYear("");
                      setSerialNumber("");
                      setIsMsrpOverridden(false);
                      setManualMsrp("");
                    }}
                    className="text-[10px] font-mono text-amber-500 hover:underline"
                  >
                    Clear Auto-fill
                  </button>
                )}
              </div>
              <select
                value={selectedLoggedPianoId}
                onChange={(e) => handleLoadLoggedPiano(e.target.value)}
                className="w-full px-4 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-neutral-300 focus:outline-none focus:border-amber-500/50 transition-all font-mono"
              >
                <option value="">-- Choose a piano from your Catalog --</option>
                {pianos.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.brand} {p.model} ({p.serialNumber || "No Serial"} - {p.condition})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Core Fields Form */}
          <div className="premium-card p-5 md:p-6 rounded-2xl bg-neutral-900 border border-neutral-800/80 space-y-6">
            <h3 className="text-sm font-serif font-bold text-neutral-200 tracking-wider border-b border-neutral-800/60 pb-3 flex items-center gap-2">
              <Info className="w-4 h-4 text-amber-500" />
              <span>Specimen Specifications</span>
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              
              {/* Brand Selector */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-mono text-neutral-400 uppercase tracking-wider">Brand / Builder</label>
                <select
                  value={selectedBrand}
                  onChange={(e) => {
                    setSelectedBrand(e.target.value);
                    setSelectedModel(""); // Reset model on brand change
                    setSerialNumber("");
                    setSerialLookupYear(null);
                  }}
                  className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-neutral-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500/40 transition-all"
                >
                  <option value="">-- Select Manufacturer --</option>
                  {brandList.map(brand => (
                    <option key={brand} value={brand}>{brand}</option>
                  ))}
                </select>
              </div>

              {/* Model Selector */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-mono text-neutral-400 uppercase tracking-wider">Model Designation</label>
                <select
                  value={selectedModel}
                  disabled={!selectedBrand}
                  onChange={(e) => {
                    setSelectedModel(e.target.value);
                    setIsMsrpOverridden(false);
                    setManualMsrp("");
                  }}
                  className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-neutral-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500/40 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <option value="">-- Select Model Series --</option>
                  {modelList.map(model => (
                    <option key={model} value={model}>{model}</option>
                  ))}
                </select>
                {!selectedBrand && (
                  <p className="text-[10px] text-neutral-500 font-mono">Select a brand first</p>
                )}
              </div>

              {/* Serial Number */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-mono text-neutral-400 uppercase tracking-wider">Serial Number</label>
                  {isLookingUpSerial && (
                    <span className="text-[9px] font-mono text-amber-500 animate-pulse">Scanning registry...</span>
                  )}
                </div>
                <input
                  type="text"
                  placeholder="e.g. 345120"
                  value={serialNumber}
                  onChange={(e) => setSerialNumber(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-neutral-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500/40 transition-all placeholder:text-neutral-750 font-mono"
                />
              </div>

              {/* Year of Manufacture */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-mono text-neutral-400 uppercase tracking-wider">Manufacturing Year</label>
                <div className="relative">
                  <input
                    type="number"
                    placeholder="e.g. 1978"
                    value={manufacturingYear}
                    onChange={(e) => {
                      setManufacturingYear(e.target.value === "" ? "" : Number(e.target.value));
                      setSerialLookupYear(null); // Clear lookup priority if user edits manually
                    }}
                    className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-neutral-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500/40 transition-all font-mono"
                  />
                  {serialLookupYear && (
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 flex items-center gap-1 px-1.5 py-0.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[9px] font-mono rounded">
                      <Calendar className="w-2.5 h-2.5" />
                      <span>Registry Match</span>
                    </span>
                  )}
                </div>
              </div>

              {/* MSRP Area */}
              <div className="md:col-span-2 p-3 bg-neutral-950 border border-neutral-850/60 rounded-xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-neutral-400">
                    <DollarSign className="w-3.5 h-3.5 text-amber-500" />
                    <span className="text-[11px] font-mono uppercase tracking-wider">Original MSRP / Reference Valuation</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMsrpOverridden(!isMsrpOverridden);
                      if (!isMsrpOverridden) {
                        setManualMsrp(matchedMSRPResult?.msrp || "");
                      }
                    }}
                    className="text-[10px] font-mono text-amber-500 hover:underline"
                  >
                    {isMsrpOverridden ? "Use Reference MSRP" : "Override Manually"}
                  </button>
                </div>

                {!isMsrpOverridden ? (
                  <div className="flex items-center justify-between">
                    <div>
                      {matchedMSRPResult ? (
                        <div className="space-y-0.5">
                          <span className="text-sm font-serif font-bold text-neutral-100">{formatCurrency(matchedMSRPResult.msrp)}</span>
                          <span className="text-[9px] font-mono text-neutral-500 block leading-none">Price Index Year: {matchedMSRPResult.priceYear} • {matchedMSRPResult.source}</span>
                        </div>
                      ) : (
                        <span className="text-xs text-neutral-500 italic block">No price record found for selected brand and model.</span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-500 text-xs">$</span>
                      <input
                        type="number"
                        placeholder="Enter base MSRP"
                        value={manualMsrp}
                        onChange={(e) => setManualMsrp(e.target.value === "" ? "" : Number(e.target.value))}
                        className="w-full pl-7 pr-3.5 py-1.5 bg-neutral-900 border border-neutral-850 rounded-lg text-xs text-neutral-200 focus:outline-none focus:border-amber-500/40 font-mono"
                      />
                    </div>
                    <span className="text-[10px] font-mono text-neutral-500">Override Mode</span>
                  </div>
                )}
              </div>

            </div>
          </div>

          {/* Degradation Nodes (Condition, Restoration, Market, Provenance) */}
          <div className="premium-card p-5 md:p-6 rounded-2xl bg-neutral-900 border border-neutral-800/80 space-y-6">
            <h3 className="text-sm font-serif font-bold text-neutral-200 tracking-wider border-b border-neutral-800/60 pb-3 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-amber-500" />
              <span>Valuation Multipliers & Degradation Nodes</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              
              {/* Condition Multiplier */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="text-[11px] font-mono text-neutral-400 uppercase tracking-wider">Condition Grade</label>
                  <span className="text-[10px] font-mono text-amber-500">×{CONDITION_MULTIPLIERS[condition].toFixed(2)}</span>
                </div>
                <select
                  value={condition}
                  onChange={(e) => setCondition(e.target.value as ValuationCondition)}
                  className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-neutral-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500/40 transition-all"
                >
                  <option value="Mint">Mint (Flawless showroom state) [1.20]</option>
                  <option value="Excellent">Excellent (Minor cosmetic wear) [1.00]</option>
                  <option value="Very Good">Very Good (Fully playable, standard wear) [0.85]</option>
                  <option value="Good">Good (Acoustically sound, noticeable wear) [0.70]</option>
                  <option value="Fair">Fair (Needs action/tuning, heavily worn) [0.50]</option>
                  <option value="Poor">Poor (Major structural/aesthetic wear) [0.25]</option>
                  <option value="Non-Functional">Non-Functional (Worn action, cracked board) [0.05]</option>
                </select>
              </div>

              {/* Restoration Multiplier */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="text-[11px] font-mono text-neutral-400 uppercase tracking-wider">Restoration State</label>
                  {valuationResult && (
                    <span className="text-[10px] font-mono text-amber-500">×{valuationResult.restorationFactor.toFixed(2)}</span>
                  )}
                </div>
                <select
                  value={restoration}
                  onChange={(e) => setRestoration(e.target.value as ValuationRestoration)}
                  className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-neutral-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500/40 transition-all"
                >
                  <option value="Original">Original (100% factory components) [1.00]</option>
                  <option value="Cosmetic Restoration">Cosmetic Restoration (Refinished exterior cabinet) [1.15*]</option>
                  <option value="Refurbished">Refurbished (Acoustics regulated, standard parts replaced) [1.25*]</option>
                  <option value="Partial Rebuild">Partial Rebuild (Soundboard or pinblock restored) [1.45*]</option>
                  <option value="Full Rebuild">Full Rebuild (Soundboard, pins, action fully replaced) [1.75*]</option>
                  <option value="Factory Restoration">Factory Restoration (Certified rebuild by factory) [2.00*]</option>
                </select>
                <p className="text-[10px] text-neutral-500 font-mono">*Multiplier is age-weighted (fully unlocked on older specimen).</p>
              </div>

              {/* Market Condition */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="text-[11px] font-mono text-neutral-400 uppercase tracking-wider">Market Demand</label>
                  <span className="text-[10px] font-mono text-amber-500">×{MARKET_MULTIPLIERS[marketCondition].toFixed(2)}</span>
                </div>
                <select
                  value={marketCondition}
                  onChange={(e) => setMarketCondition(e.target.value as MarketCondition)}
                  className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-neutral-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500/40 transition-all"
                >
                  <option value="Seller's Market">Seller's Market (High demand, scarce inventory) [1.10]</option>
                  <option value="Balanced Market">Balanced Market (Equal supply & demand) [1.00]</option>
                  <option value="Buyer's Market">Buyer's Market (Excess inventory, slow demand) [0.90]</option>
                </select>
              </div>

              {/* Provenance Multiplier */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="text-[11px] font-mono text-neutral-400 uppercase tracking-wider">Provenance / History</label>
                  <span className="text-[10px] font-mono text-amber-500">×{PROVENANCE_MULTIPLIERS[provenance].toFixed(2)}</span>
                </div>
                <select
                  value={provenance}
                  onChange={(e) => setProvenance(e.target.value as ProvenanceLevel)}
                  className="w-full px-3.5 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-neutral-200 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500/40 transition-all"
                >
                  <option value="None / Standard">None / Standard (No recorded history) [1.00]</option>
                  <option value="Local History (Church/School)">Local History (Community church, university hall) [1.05]</option>
                  <option value="Professional Institution (Concert Hall)">Professional Institution (Concert stage piano) [1.15]</option>
                  <option value="Artist Ownership (Certified)">Artist Ownership (Certified historical artist) [1.40]</option>
                  <option value="Historic Museum Collection">Historic Museum Collection (National registry collection) [1.75]</option>
                </select>
              </div>

            </div>

            {/* Configurable Uncertainty Margin Slider */}
            <div className="p-4 bg-neutral-950 border border-neutral-850 rounded-xl space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-neutral-400 uppercase tracking-wider flex items-center gap-1">
                  <Percent className="w-3.5 h-3.5 text-amber-500" />
                  <span>Uncertainty Margin Range</span>
                </span>
                <span className="font-mono text-neutral-200 font-bold">±{uncertaintyMargin}%</span>
              </div>
              <input
                type="range"
                min="2"
                max="25"
                step="1"
                value={uncertaintyMargin}
                onChange={(e) => setUncertaintyMargin(Number(e.target.value))}
                className="w-full accent-amber-500 bg-neutral-900 rounded-lg appearance-none h-1.5 cursor-pointer"
              />
              <div className="flex justify-between text-[9px] text-neutral-500 font-mono">
                <span>Narrow (±2%)</span>
                <span>Industry Default (±10%)</span>
                <span>Broad (±25%)</span>
              </div>
            </div>

          </div>

        </div>

        {/* Right Hand: Output Panel & Mathematical Breakdown */}
        <div className="lg:col-span-5 space-y-6">
          
          {valuationResult ? (
            <div className="space-y-6">
              
              {/* Main Estimation Price Card */}
              <div className="premium-card p-6 md:p-8 rounded-3xl bg-neutral-950 border border-amber-500/20 shadow-2xl relative overflow-hidden flex flex-col justify-between text-center space-y-6">
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-1 bg-gradient-to-r from-transparent via-amber-500 to-transparent" />
                <div className="absolute inset-0 bg-radial-gradient-amber pointer-events-none opacity-[0.03]" />
                
                <div className="space-y-1">
                  <span className="text-[10px] font-mono text-amber-500 uppercase tracking-widest font-extrabold">Estimated Value Range</span>
                  <div className="text-3xl md:text-4xl font-serif font-black text-neutral-100 tracking-tight select-none">
                    {formatCurrency(valuationResult.lowEstimate)} – {formatCurrency(valuationResult.highEstimate)}
                  </div>
                  <div className="text-xs text-neutral-400 font-mono">
                    Midpoint Target: <span className="text-neutral-200 font-bold">{formatCurrency(valuationResult.calculatedValue)}</span>
                  </div>
                </div>

                {/* Star Confidence Indicator */}
                <div className="p-4 bg-neutral-900/60 border border-neutral-850 rounded-2xl space-y-2 text-left">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono text-neutral-400 uppercase tracking-wider">Confidence Rating</span>
                    <div className="flex gap-0.5 text-amber-500">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star 
                          key={i} 
                          className={`w-4.5 h-4.5 ${
                            i < valuationResult.confidenceStars ? "fill-amber-500 stroke-amber-500" : "text-neutral-800"
                          }`} 
                        />
                      ))}
                    </div>
                  </div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-xs font-serif font-bold text-neutral-200">{valuationResult.confidenceLabel}</span>
                    <span className="text-[9px] font-mono text-neutral-500">Score Rating</span>
                  </div>
                  <ul className="text-[10px] font-mono text-neutral-400 list-disc pl-4 space-y-1 mt-2 leading-relaxed border-t border-neutral-850/50 pt-2">
                    {valuationResult.confidenceExplanation.map((exp, index) => (
                      <li key={index}>{exp}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Mathematical Equation Panel */}
              <div className="premium-card p-5 md:p-6 rounded-2xl bg-neutral-900 border border-neutral-800/80 space-y-4">
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-neutral-400 border-b border-neutral-800/60 pb-2.5 flex items-center gap-1.5">
                  <Calculator className="w-3.5 h-3.5 text-amber-500" />
                  <span>Calculation Equation</span>
                </h3>

                <div className="bg-neutral-950 p-4 rounded-xl space-y-3 font-mono text-[10px] text-neutral-400 leading-relaxed border border-neutral-850 overflow-x-auto">
                  <div className="text-neutral-300 font-semibold text-[11px] leading-tight select-all">
                    Value = MSRP × AgeFactor × Condition × Restoration × Brand × Market × Historical × Provenance
                  </div>
                  <div className="text-neutral-500 font-semibold select-all text-[11px] pt-1 leading-tight">
                    Value = {formatCurrency(finalMSRP)} × {valuationResult.ageFactor.toFixed(3)} × {valuationResult.conditionFactor.toFixed(2)} × {valuationResult.restorationFactor.toFixed(2)} × {valuationResult.brandFactor.toFixed(2)} × {valuationResult.marketFactor.toFixed(2)} × {valuationResult.historicalFactor.toFixed(2)} × {valuationResult.provenanceFactor.toFixed(2)}
                  </div>
                  <div className="text-amber-500 font-bold select-all text-xs pt-1">
                    Value = {formatCurrency(valuationResult.calculatedValue)}
                  </div>
                </div>
              </div>

              {/* Factors Grid Breakdown */}
              <div className="premium-card p-5 md:p-6 rounded-2xl bg-neutral-900 border border-neutral-800/80 space-y-4">
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-neutral-400 border-b border-neutral-800/60 pb-2.5 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-amber-500" />
                  <span>Factor Coefficients Breakdown</span>
                </h3>

                <div className="space-y-2 text-xs">
                  
                  {/* Original MSRP */}
                  <div className="flex justify-between items-center py-1.5 border-b border-neutral-850/45">
                    <span className="text-neutral-400">Original MSRP Index</span>
                    <span className="font-mono text-neutral-200 font-bold">{formatCurrency(finalMSRP)}</span>
                  </div>

                  {/* Year & Age */}
                  <div className="flex justify-between items-center py-1.5 border-b border-neutral-850/45">
                    <span className="text-neutral-400">Manufacture Year / Age</span>
                    <span className="font-mono text-neutral-200 font-bold">{finalYear} ({valuationResult.age} yrs)</span>
                  </div>

                  {/* Age Factor */}
                  <div className="flex justify-between items-center py-1.5 border-b border-neutral-850/45">
                    <span className="text-neutral-400">Age Depreciation factor</span>
                    <span className="font-mono text-amber-500 font-bold">×{valuationResult.ageFactor.toFixed(4)}</span>
                  </div>

                  {/* Condition */}
                  <div className="flex justify-between items-center py-1.5 border-b border-neutral-850/45">
                    <span className="text-neutral-400">Condition Coefficient</span>
                    <span className="font-mono text-amber-500 font-bold">×{valuationResult.conditionFactor.toFixed(2)}</span>
                  </div>

                  {/* Restoration */}
                  <div className="flex justify-between items-center py-1.5 border-b border-neutral-850/45">
                    <span className="text-neutral-400">Restoration Compounder</span>
                    <span className="font-mono text-amber-500 font-bold">×{valuationResult.restorationFactor.toFixed(2)}</span>
                  </div>

                  {/* Brand */}
                  <div className="flex justify-between items-center py-1.5 border-b border-neutral-850/45">
                    <span className="text-neutral-400">Brand Retentiveness</span>
                    <span className="font-mono text-amber-500 font-bold">×{valuationResult.brandFactor.toFixed(2)}</span>
                  </div>

                  {/* Market */}
                  <div className="flex justify-between items-center py-1.5 border-b border-neutral-850/45">
                    <span className="text-neutral-400">Market Demand Adjustment</span>
                    <span className="font-mono text-amber-500 font-bold">×{valuationResult.marketFactor.toFixed(2)}</span>
                  </div>

                  {/* Historical */}
                  <div className="flex justify-between items-center py-1.5 border-b border-neutral-850/45">
                    <span className="text-neutral-400">Historical Golden Era Boost</span>
                    <span className="font-mono text-amber-500 font-bold">×{valuationResult.historicalFactor.toFixed(2)}</span>
                  </div>

                  {/* Provenance */}
                  <div className="flex justify-between items-center py-1.5">
                    <span className="text-neutral-400">Provenance / History Boost</span>
                    <span className="font-mono text-amber-500 font-bold">×{valuationResult.provenanceFactor.toFixed(2)}</span>
                  </div>

                </div>
              </div>

              {/* Future Expansion Disclaimer */}
              <div className="p-4 bg-amber-600/5 border border-amber-500/10 rounded-2xl flex gap-3">
                <Sparkles className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <p className="text-[10px] text-neutral-400 leading-relaxed">
                  <strong>Future Compatibility Ready</strong>: The valuation system is structured to seamlessly support brand-specific depreciation curves, live auction indexes, dealer sales telemetry, regional inflation adjusters, and AI market sweeps in future updates without requiring structural changes.
                </p>
              </div>

            </div>
          ) : (
            <div className="premium-card p-8 rounded-3xl bg-neutral-900/40 border border-neutral-800/60 shadow-md text-center flex flex-col items-center justify-center space-y-4 h-full min-h-[300px]">
              <div className="p-3.5 bg-neutral-900 border border-neutral-800/80 rounded-full text-neutral-500 shadow">
                <DollarSign className="w-8 h-8" />
              </div>
              <div className="space-y-1.5 max-w-xs">
                <h4 className="text-sm font-serif font-bold text-neutral-300">Awaiting Valuation Parameters</h4>
                <p className="text-xs text-neutral-500 leading-relaxed">
                  Please specify a Brand and Model to retrieve MSRP benchmarks and activate the valuation multiplier breakdown.
                </p>
              </div>
            </div>
          )}

        </div>

      </div>

    </div>
  );
}
