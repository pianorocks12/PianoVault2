/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useMemo } from "react";
import { Piano, formatDateMonthDayYear } from "../types";
import * as Icons from "lucide-react";
import { checkAchievements } from "../achievements";
import { calculateAdvancedStats, AdvancedStats, parseYear } from "../analyticsEngine";

// Dynamically render any Lucide icon by string name
function AchievementIcon({ name, className = "w-5 h-5" }: { name: string; className?: string }) {
  const IconComponent = (Icons as any)[name] || Icons.Award;
  return <IconComponent className={className} />;
}

interface StatisticsProps {
  pianos: Piano[];
  onEditPiano?: (piano: Piano) => void;
  onSelectPiano?: (piano: Piano) => void;
}

// Custom hook to observe container size and return dimensions
function useContainerDimensions(containerRef: React.RefObject<HTMLDivElement | null>) {
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (!containerRef.current) return;

    const resizeObserver = new ResizeObserver((entries) => {
      if (!entries || entries.length === 0) return;
      const { width, height } = entries[0].contentRect;
      
      setDimensions((prev) => {
        if (Math.abs(prev.width - width) < 1 && Math.abs(prev.height - height) < 1) {
          return prev;
        }
        return { width, height: height || 250 };
      });
    });

    resizeObserver.observe(containerRef.current);
    return () => resizeObserver.disconnect();
  }, [containerRef]);

  return dimensions;
}

export default function Statistics({ pianos, onEditPiano, onSelectPiano }: StatisticsProps) {
  const [activeTab, setActiveTab] = useState<"overview" | "brands" | "types" | "history" | "growth" | "playing" | "achievements">("overview");
  const [showIncompleteModal, setShowIncompleteModal] = useState(false);
  const [expandedChart, setExpandedChart] = useState<{
    type: "brands-share" | "types-share" | "brands-top10" | "decades-histogram" | "collection-growth" | "additions-month" | "additions-year" | "encounter-gauge" | "interaction-gauge" | "play-rate-brand" | "category-achievements";
    title: string;
    description?: string;
  } | null>(null);

  // Helper to compute brand distribution with custom limit
  const getBrandDistribution = (limit: number) => {
    if (pianos.length === 0) return [];
    const brandCounts: Record<string, number> = {};
    pianos.forEach((p) => {
      const brand = p.brand.trim() || "Unknown";
      const standardized = brand
        .split(/\s+/)
        .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(" ");
      brandCounts[standardized] = (brandCounts[standardized] || 0) + 1;
    });
    
    const sorted = Object.entries(brandCounts)
      .map(([name, count]) => ({
        name,
        count,
        percentage: Math.round((count / pianos.length) * 100),
      }))
      .sort((a, b) => b.count - a.count);
      
    if (sorted.length <= limit) {
      return sorted;
    }
    
    const top = sorted.slice(0, limit);
    const remainingCount = sorted.slice(limit).reduce((sum, item) => sum + item.count, 0);
    top.push({
      name: "Other Brands",
      count: remainingCount,
      percentage: Math.round((remainingCount / pianos.length) * 100),
    });
    return top;
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setExpandedChart(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Single-pass memoized advanced statistics
  const stats = useMemo(() => calculateAdvancedStats(pianos), [pianos]);

  // Instrument Type calculations
  const typeStats = useMemo(() => {
    let grand = 0;
    let upright = 0;
    let digital = 0;
    let consoleP = 0;
    let spinet = 0;
    let player = 0;
    let other = 0;

    pianos.forEach((p) => {
      const typeLower = p.type.toLowerCase();
      if (typeLower.includes("digital")) {
        digital++;
      } else if (typeLower === "grand") {
        grand++;
      } else if (typeLower === "upright") {
        upright++;
      } else if (typeLower === "console") {
        consoleP++;
      } else if (typeLower === "spinet") {
        spinet++;
      } else if (typeLower === "player") {
        player++;
      } else {
        other++;
      }
    });

    const total = pianos.length;
    return [
      { name: "Grand Piano", count: grand, percentage: total ? Math.round((grand / total) * 100) : 0, color: "#d97706", icon: "Music", desc: "Horizontal acoustic mechanism with large soundboard and wingspan." },
      { name: "Upright Piano", count: upright, percentage: total ? Math.round((upright / total) * 100) : 0, color: "#f59e0b", icon: "Piano", desc: "Space-saving vertical acoustic action, popular for homes and schools." },
      { name: "Digital Piano", count: digital, percentage: total ? Math.round((digital / total) * 100) : 0, color: "#10b981", icon: "Cpu", desc: "Electronic sensors, weighted hammer actions, samples, and connectivity." },
      { name: "Console Piano", count: consoleP, percentage: total ? Math.round((consoleP / total) * 100) : 0, color: "#06b6d4", icon: "Sliders", desc: "A slightly shorter upright piano with a direct-blow action." },
      { name: "Spinet Piano", count: spinet, percentage: total ? Math.round((spinet / total) * 100) : 0, color: "#8b5cf6", icon: "Database", desc: "The smallest upright design with indirect drop-action mechanism." },
      { name: "Player Piano", count: player, percentage: total ? Math.round((player / total) * 100) : 0, color: "#ec4899", icon: "Disc", desc: "Self-playing pneumatic or solenoid keys using rolls or MIDI files." },
      { name: "Other Type", count: other, percentage: total ? Math.round((other / total) * 100) : 0, color: "#6b7280", icon: "Activity", desc: "Clavichords, harpsichords, hybrids, or specialized configurations." }
    ].filter(t => t.count > 0 || ["Grand Piano", "Upright Piano", "Digital Piano"].includes(t.name));
  }, [pianos]);

  // List of incomplete pianos with their missing fields
  const incompletePianosList = useMemo(() => {
    return pianos.map((p) => {
      const missing: string[] = [];
      const isSerialMissing = !p.serialNumber || !p.serialNumber.trim() || ["unknown", "none"].includes(p.serialNumber.trim().toLowerCase());
      
      const isDigitalOrHybrid = p.type.toLowerCase().includes("digital") || 
                                p.type.toLowerCase().includes("hybrid") || 
                                (p.tags || []).some(t => {
                                  const tl = t.toLowerCase();
                                  return tl.includes("digital") || tl.includes("hybrid");
                                });

      if (isSerialMissing) missing.push("Serial Number");
      if (!p.model || !p.model.trim()) missing.push("Model");
      if (!p.year || !p.year.trim()) missing.push("Manufacturing Year");
      if (!isDigitalOrHybrid && (!p.size || !p.size.trim())) missing.push("Dimensions/Size");
      if (!p.finishColor || !p.finishColor.trim()) missing.push("Cabinet Finish");
      if (!p.location || !p.location.trim() || ["unknown", "none"].includes(p.location.trim().toLowerCase())) {
        missing.push("Location Mapping");
      }
      if (!p.notes || !p.notes.trim()) missing.push("Curatorial Notes");

      return { piano: p, missing };
    }).filter(item => item.missing.length > 0);
  }, [pianos]);

  // Achievements calculations
  const { unlockedList: allAchievements } = checkAchievements(pianos);
  const totalTiers = allAchievements.reduce((sum, a) => sum + a.totalTiers, 0);
  const unlockedTiers = allAchievements.reduce((sum, a) => sum + (a.tiers?.filter(t => t.unlocked).length || 0), 0);
  const achievementCompletionPercentage = totalTiers > 0 ? Math.round((unlockedTiers / totalTiers) * 100) : 0;

  // Hidden Achievements Metrics
  const hiddenAchievementsList = allAchievements.filter((a) => a.isHidden);
  const hiddenUnlockedCount = hiddenAchievementsList.filter((a) => a.unlocked).length;
  const hiddenRemainingCount = hiddenAchievementsList.length - hiddenUnlockedCount;

  // Next easiest achievements
  const nextEasiest = useMemo(() => {
    return allAchievements
      .filter((ach) => !ach.isFullyCompleted && ach.totalTiers > 0)
      .map((ach) => {
        const currentProgress = ach.currentProgress;
        const nextGoal = ach.nextTierGoal || (ach.tiers?.[ach.currentTierIndex + 1]?.goal) || 1;
        const progressPercentage = Math.min(Math.round((currentProgress / nextGoal) * 100), 100);
        return { ...ach, nextGoal, progressPercentage };
      })
      .sort((a, b) => b.progressPercentage - a.progressPercentage)
      .slice(0, 3);
  }, [allAchievements]);

  // Achievement categories summary
  const categoryStats = useMemo(() => {
    const categoriesMap: Record<string, { unlocked: number; total: number }> = {};
    allAchievements.forEach(ach => {
      if (!categoriesMap[ach.category]) {
        categoriesMap[ach.category] = { unlocked: 0, total: 0 };
      }
      categoriesMap[ach.category].total += ach.totalTiers;
      categoriesMap[ach.category].unlocked += ach.tiers?.filter(t => t.unlocked).length || 0;
    });

    return Object.entries(categoriesMap).map(([category, stats]) => {
      const pct = stats.total > 0 ? Math.round((stats.unlocked / stats.total) * 100) : 0;
      return { category, ...stats, percentage: pct };
    }).sort((a, b) => b.percentage - a.percentage);
  }, [allAchievements]);

  return (
    <div className="space-y-6 animate-fade-in" id="stats-page">
      {/* Header with scrollable sub-navigation bar */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 border-b border-neutral-800 pb-5">
        <div>
          <h2 className="text-2xl font-serif text-neutral-100 flex items-center gap-2">
            <Icons.LineChart className="w-6 h-6 text-amber-500" />
            Collection Intelligence Dashboard
          </h2>
          <p className="text-sm text-neutral-400">Offline-first diagnostic insights and historical metrics.</p>
        </div>

        <div className="flex bg-neutral-900/60 border border-neutral-800 p-1 rounded-xl self-start overflow-x-auto max-w-full scrollbar-none whitespace-nowrap">
          {(["overview", "geography", "brands", "types", "history", "growth", "playing", "achievements"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-all capitalize cursor-pointer ${
                activeTab === tab
                  ? "bg-amber-600 text-neutral-950 shadow-md font-semibold"
                  : "text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800/40"
              }`}
            >
              {tab === "overview" ? "Intelligence Hub" : tab === "geography" ? "Spatial Mapping" : tab === "brands" ? "Brand Analysis" : tab === "types" ? "Instrument Types" : tab === "history" ? "Eras & Decades" : tab === "growth" ? "Collection Growth" : tab === "playing" ? "Playing Stats" : "Medal Milestones"}
            </button>
          ))}
        </div>
      </div>

      {pianos.length === 0 ? (
        <div className="bg-neutral-900/40 border border-neutral-800/60 rounded-2xl p-12 text-center flex flex-col items-center justify-center space-y-4 max-w-2xl mx-auto">
          <div className="p-4 bg-amber-500/10 border border-amber-500/20 text-amber-500 rounded-full">
            <Icons.Library className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-serif text-neutral-200 font-bold">Museum Vault is Empty</h3>
          <p className="text-sm text-neutral-400 leading-relaxed">
            Record encounters, log models, and save local pianos to activate real-time analytics calculations, historical decades, and complete collection charts.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* 1. INTELLIGENCE HUB TAB */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              {/* Core metrics row */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-4 space-y-1 relative overflow-hidden group hover:border-neutral-700/60 transition-all">
                  <div className="absolute right-3 top-3 text-neutral-800 group-hover:text-amber-500/10 transition-colors">
                    <Icons.Music className="w-12 h-12 stroke-[1]" />
                  </div>
                  <span className="text-[10px] font-mono text-neutral-500 uppercase tracking-widest block font-medium">Total Pianos</span>
                  <div className="text-2xl font-serif font-bold text-neutral-100">{stats.totalPianos}</div>
                  <span className="text-[10px] text-neutral-400 block truncate">Active inventory entries</span>
                </div>

                <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-4 space-y-1 relative overflow-hidden group hover:border-neutral-700/60 transition-all">
                  <div className="absolute right-3 top-3 text-neutral-800 group-hover:text-amber-500/10 transition-colors">
                    <Icons.Grid className="w-12 h-12 stroke-[1]" />
                  </div>
                  <span className="text-[10px] font-mono text-neutral-500 uppercase tracking-widest block font-medium">Total Brands</span>
                  <div className="text-2xl font-serif font-bold text-neutral-100">{stats.totalBrands}</div>
                  <span className="text-[10px] text-neutral-400 block truncate">Distinct manufactures</span>
                </div>

                <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-4 space-y-1 relative overflow-hidden group hover:border-neutral-700/60 transition-all">
                  <div className="absolute right-3 top-3 text-neutral-800 group-hover:text-amber-500/10 transition-colors">
                    <Icons.Cpu className="w-12 h-12 stroke-[1]" />
                  </div>
                  <span className="text-[10px] font-mono text-neutral-500 uppercase tracking-widest block font-medium">Acoustic / Digital</span>
                  <div className="text-2xl font-serif font-bold text-neutral-100">
                    {stats.acousticCount} <span className="text-xs text-neutral-500">vs</span> {stats.digitalCount}
                  </div>
                  <span className="text-[10px] text-neutral-400 block truncate">Acoustic hammer vs electric</span>
                </div>

                <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-4 space-y-1 relative overflow-hidden group hover:border-neutral-700/60 transition-all">
                  <div className="absolute right-3 top-3 text-neutral-800 group-hover:text-amber-500/10 transition-colors">
                    <Icons.Calendar className="w-12 h-12 stroke-[1]" />
                  </div>
                  <span className="text-[10px] font-mono text-neutral-500 uppercase tracking-widest block font-medium">Average Year</span>
                  <div className="text-2xl font-serif font-bold text-neutral-100">
                    {stats.averageYear || "(No Year Data)"}
                  </div>
                  <span className="text-[10px] text-neutral-400 block truncate">Mean build timestamp</span>
                </div>
              </div>

              {/* Bento Grid: Health Completeness & Interesting Facts */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Health Score Completeness */}
                <div 
                  onClick={() => setShowIncompleteModal(true)}
                  className="bg-neutral-900/40 border border-neutral-800/80 hover:border-emerald-500/40 hover:bg-neutral-900/60 rounded-2xl p-5 flex flex-col justify-between cursor-pointer transition-all hover:shadow-lg hover:shadow-emerald-950/5 group"
                  title="Click to view and audit incomplete records"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2 text-neutral-300 font-medium group-hover:text-emerald-400 transition-colors">
                        <Icons.Activity className="w-4 h-4 text-emerald-500 animate-pulse" />
                        <span className="font-serif">Catalog Documentation Health</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-mono bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-2.5 py-0.5 rounded-full font-bold">
                          {stats.collectionHealthScore}% Accurate
                        </span>
                        <Icons.ArrowUpRight className="w-3.5 h-3.5 text-neutral-500 group-hover:text-emerald-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                      </div>
                    </div>

                    <p className="text-xs text-neutral-400 leading-relaxed mb-5">
                      Tracks metadata density. Click here to audit and review <span className="text-emerald-400 font-semibold">{incompletePianosList.length} records</span> missing detailed descriptors.
                    </p>

                    <div className="space-y-3.5">
                      <HealthBar label="Model Description" missing={stats.missingModelCount} total={stats.totalPianos} percent={stats.missingModelsPercent} />
                      <HealthBar label="Serial Number" missing={stats.missingSerialCount} total={stats.totalPianos} percent={stats.missingSerialsPercent} />
                      <HealthBar label="Manufacturing Year" missing={stats.missingYearCount} total={stats.totalPianos} percent={stats.missingYearsPercent} />
                      <HealthBar label="Instrument Dimensions/Size" missing={stats.missingSizeCount} total={stats.totalPianos} percent={stats.missingSizesPercent} />
                      <HealthBar label="Cabinet Finish & Color" missing={stats.missingFinishCount} total={stats.totalPianos} percent={stats.missingFinishesPercent} />
                      <HealthBar label="Location Mapping" missing={stats.missingLocationCount} total={stats.totalPianos} percent={stats.missingLocationsPercent} />
                      <HealthBar label="Exhibitor Curatorial Notes" missing={stats.missingNotesCount} total={stats.totalPianos} percent={stats.missingNotesPercent} />
                    </div>
                  </div>
                </div>

                {/* Curator Insights Bento Area */}
                <div className="lg:col-span-2 bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-4 text-neutral-300 font-medium">
                      <Icons.Sparkles className="w-4 h-4 text-amber-500" />
                      <span className="font-serif">Curatorial Observations & Insights</span>
                    </div>
                    <p className="text-xs text-neutral-400 leading-relaxed mb-4">
                      Automated system analysis evaluated your piano encounters and identified the following patterns:
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[360px] overflow-y-auto custom-scrollbar pr-1">
                      {stats.facts.map((fact, i) => (
                        <div key={i} className="p-4 bg-neutral-950/60 border border-neutral-850 rounded-xl space-y-1 relative hover:border-neutral-700/50 transition-colors">
                          <p className="text-xs text-neutral-300 leading-relaxed">{fact}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-5 pt-4 border-t border-neutral-850 flex items-center justify-between text-[11px] text-neutral-500 font-mono">
                    <span>Generated: Local Sandboxed Engine</span>
                    <span>100% Client-Side Encryption</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. BRAND ANALYSIS TAB */}
          {activeTab === "brands" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Top 10 Brands horizontal bar chart */}
              <div className="lg:col-span-2 bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-5 flex flex-col">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2 text-neutral-300 font-medium">
                    <Icons.BarChart3 className="w-4 h-4 text-amber-500" />
                    <span className="font-serif">Top 10 Manufacturers in Collection</span>
                  </div>
                  <span className="text-[10px] font-mono text-neutral-500 hidden sm:inline">Click graph to expand</span>
                </div>
                <div 
                  onClick={() => setExpandedChart({
                    type: "brands-top10",
                    title: "Top 10 Manufacturers in Collection",
                    description: "Comparative visualizer of the manufacturers you log most frequently."
                  })}
                  className="relative w-full h-[320px] flex-1 cursor-pointer group hover:bg-neutral-900/10 rounded-xl transition-all"
                >
                  <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-neutral-950/80 border border-neutral-800 p-1.5 rounded-lg text-neutral-400 hover:text-neutral-100 flex items-center gap-1.5 text-[10px] font-mono z-10">
                    <Icons.Maximize2 className="w-3 h-3" />
                    <span>Expand</span>
                  </div>
                  <BrandsBarChart data={stats.top10Brands} />
                </div>
              </div>

              {/* Brand Distribution & Special lists */}
              <div className="space-y-6">
                <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-5 flex flex-col">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2 text-neutral-300 font-medium">
                      <Icons.PieChart className="w-4 h-4 text-amber-500" />
                      <span className="font-serif">Share Distribution</span>
                    </div>
                    <span className="text-[10px] font-mono text-neutral-500 hidden sm:inline">Expand</span>
                  </div>
                  <div 
                    onClick={() => setExpandedChart({
                      type: "brands-share",
                      title: "Manufacturer Share Distribution",
                      description: "Deep visualizer showing proportional share of manufacturers in your database (displays up to 15 brands when expanded)."
                    })}
                    className="relative w-full h-[220px] cursor-pointer group hover:bg-neutral-900/10 rounded-xl transition-all"
                  >
                    <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-neutral-950/80 border border-neutral-800 p-1.5 rounded-lg text-neutral-400 hover:text-neutral-100 flex items-center gap-1.5 text-[10px] font-mono z-10">
                      <Icons.Maximize2 className="w-3 h-3" />
                      <span>Expand</span>
                    </div>
                    <TypesDonutChart data={stats.brandDistribution} />
                  </div>
                </div>

                {/* Additional Brand Metrics */}
                <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-5 space-y-4">
                  <h4 className="text-xs font-serif font-bold uppercase tracking-wider text-amber-500">Interactive Brand Log</h4>
                  
                  <div className="space-y-3.5">
                    <div>
                      <span className="text-[10px] font-mono text-neutral-500 uppercase tracking-widest block">Most Collected Manufacturer</span>
                      <span className="text-sm font-medium text-neutral-200">{stats.mostCollectedManufacturer}</span>
                    </div>

                    <div>
                      <span className="text-[10px] font-mono text-neutral-500 uppercase tracking-widest block mb-1">Brands Seen But Never Played ({stats.brandsOnlySeen.length})</span>
                      {stats.brandsOnlySeen.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {stats.brandsOnlySeen.slice(0, 5).map(b => (
                            <span key={b} className="text-[9px] font-mono bg-amber-500/10 border border-amber-500/20 text-amber-400 px-2 py-0.5 rounded">
                              {b}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-neutral-500">All registered brands played!</span>
                      )}
                    </div>

                    <div>
                      <span className="text-[10px] font-mono text-neutral-500 uppercase tracking-widest block mb-1">Fastest Growing Brand</span>
                      <span className="text-sm font-medium text-neutral-200">{stats.fastestGrowingBrand}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 3. INSTRUMENT TYPES TAB */}
          {activeTab === "types" && (
            <div className="space-y-6">
              {/* Type summary metrics cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-2 text-neutral-300 font-medium">
                      <Icons.Music className="w-4 h-4 text-amber-500 animate-pulse" />
                      <span className="font-serif text-sm">Acoustic vs. Digital Split</span>
                    </div>
                    <p className="text-xs text-neutral-400 leading-relaxed mb-4">
                      Proportional division of physical hammer and wire systems versus synthesized high-fidelity keyboard actions.
                    </p>
                    <div className="space-y-3.5">
                      <div>
                        <div className="flex justify-between text-xs font-mono mb-1">
                          <span className="text-neutral-400">Acoustic Pianos</span>
                          <span className="text-amber-500 font-bold">{stats.acousticCount} ({pianos.length ? Math.round((stats.acousticCount / pianos.length) * 100) : 0}%)</span>
                        </div>
                        <div className="w-full bg-neutral-950 h-2 rounded-full overflow-hidden p-px">
                          <div className="bg-amber-600 h-full rounded-full" style={{ width: `${pianos.length ? (stats.acousticCount / pianos.length) * 100 : 0}%` }} />
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-xs font-mono mb-1">
                          <span className="text-neutral-400">Digital Pianos</span>
                          <span className="text-emerald-400 font-bold">{stats.digitalCount} ({pianos.length ? Math.round((stats.digitalCount / pianos.length) * 100) : 0}%)</span>
                        </div>
                        <div className="w-full bg-neutral-950 h-2 rounded-full overflow-hidden p-px">
                          <div className="bg-emerald-500 h-full rounded-full" style={{ width: `${pianos.length ? (stats.digitalCount / pianos.length) * 100 : 0}%` }} />
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="text-[10px] text-neutral-500 font-mono mt-4 pt-3 border-t border-neutral-850">
                    Acoustic = Grand, Upright, Spinet, Console, Player (non-digital).
                  </div>
                </div>

                {/* Donut Distribution Card */}
                <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-5 flex flex-col">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2 text-neutral-300 font-medium">
                      <Icons.PieChart className="w-4 h-4 text-amber-500" />
                      <span className="font-serif text-sm">Instrument Type Share</span>
                    </div>
                    <span className="text-[10px] font-mono text-neutral-500">Expand</span>
                  </div>
                  <div 
                    onClick={() => setExpandedChart({
                      type: "types-share",
                      title: "Instrument Type Share Distribution",
                      description: "Proportional classification of the acoustic and digital architectures logged."
                    })}
                    className="relative w-full h-[200px] flex-1 cursor-pointer group hover:bg-neutral-900/10 rounded-xl transition-all"
                  >
                    <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-neutral-950/80 border border-neutral-800 p-1.5 rounded-lg text-neutral-400 hover:text-neutral-100 flex items-center gap-1.5 text-[10px] font-mono z-10">
                      <Icons.Maximize2 className="w-3 h-3" />
                      <span>Expand</span>
                    </div>
                    <TypesDonutChart data={typeStats} />
                  </div>
                </div>

                {/* Manufacturing Year / Size Averages card */}
                <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-5 flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-neutral-300 font-medium">
                      <Icons.Sliders className="w-4 h-4 text-amber-500" />
                      <span className="font-serif text-sm">Sub-type Breakdown</span>
                    </div>
                    
                    <div className="space-y-3.5">
                      <div className="flex justify-between items-center bg-neutral-950/30 border border-neutral-850 p-2.5 rounded-xl">
                        <div className="flex items-center gap-2">
                          <Icons.Music className="w-4 h-4 text-amber-600" />
                          <span className="text-xs text-neutral-300 font-serif">Grands</span>
                        </div>
                        <span className="text-xs font-mono font-bold text-neutral-100">{stats.grandCount} Specimen</span>
                      </div>

                      <div className="flex justify-between items-center bg-neutral-950/30 border border-neutral-850 p-2.5 rounded-xl">
                        <div className="flex items-center gap-2">
                          <Icons.Sliders className="w-4 h-4 text-amber-500" />
                          <span className="text-xs text-neutral-300 font-serif">Uprights & Verticals</span>
                        </div>
                        <span className="text-xs font-mono font-bold text-neutral-100">{stats.uprightCount + (typeStats.find(t=>t.name === "Console Piano")?.count || 0) + (typeStats.find(t=>t.name === "Spinet Piano")?.count || 0)} Specimen</span>
                      </div>

                      <div className="flex justify-between items-center bg-neutral-950/30 border border-neutral-850 p-2.5 rounded-xl">
                        <div className="flex items-center gap-2">
                          <Icons.Cpu className="w-4 h-4 text-emerald-500" />
                          <span className="text-xs text-neutral-300 font-serif">Digitals & Hybrids</span>
                        </div>
                        <span className="text-xs font-mono font-bold text-neutral-100">{stats.digitalCount} Specimen</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="text-[10px] text-neutral-500 font-mono mt-4 pt-3 border-t border-neutral-850">
                    Calculated in real-time from active index list.
                  </div>
                </div>
              </div>

              {/* Detailed specs cards for types */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {typeStats.map((item) => {
                  // Find specimen of this specific type
                  const matches = pianos.filter(p => {
                    const typeLower = p.type.toLowerCase();
                    if (item.name === "Digital Piano") return typeLower.includes("digital");
                    if (item.name === "Grand Piano") return typeLower === "grand";
                    if (item.name === "Upright Piano") return typeLower === "upright";
                    if (item.name === "Console Piano") return typeLower === "console";
                    if (item.name === "Spinet Piano") return typeLower === "spinet";
                    if (item.name === "Player Piano") return typeLower === "player";
                    return !typeLower.includes("digital") && !["grand", "upright", "console", "spinet", "player"].includes(typeLower);
                  });

                  const IconComponent = item.icon === "Music" ? Icons.Music : item.icon === "Piano" ? Icons.Piano : item.icon === "Cpu" ? Icons.Cpu : item.icon === "Sliders" ? Icons.Sliders : item.icon === "Database" ? Icons.Database : item.icon === "Disc" ? Icons.Disc : Icons.Activity;

                  return (
                    <div key={item.name} className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-5 flex flex-col justify-between">
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className="p-2 rounded-xl text-neutral-950" style={{ backgroundColor: item.color }}>
                              <IconComponent className="w-4 h-4 stroke-[2.5]" />
                            </div>
                            <div>
                              <h4 className="font-serif text-sm font-bold text-neutral-100">{item.name}</h4>
                              <span className="text-[10px] font-mono text-neutral-500 uppercase tracking-wider">{item.percentage}% of inventory</span>
                            </div>
                          </div>
                          <span className="text-xs font-mono font-bold bg-neutral-950 px-2.5 py-1 border border-neutral-850 rounded-lg text-neutral-300">
                            {item.count} specimen
                          </span>
                        </div>

                        <p className="text-xs text-neutral-400 leading-relaxed">
                          {item.desc}
                        </p>

                        {/* Specimen items list */}
                        {matches.length > 0 ? (
                          <div className="space-y-2 pt-2">
                            <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest block font-bold">Registered Specimen</span>
                            <div className="space-y-1.5 max-h-[160px] overflow-y-auto custom-scrollbar pr-1">
                              {matches.map(p => (
                                <div 
                                  key={p.id} 
                                  onClick={() => onSelectPiano?.(p)}
                                  className="group flex justify-between items-center bg-neutral-950/50 hover:bg-neutral-950/80 border border-neutral-850/60 hover:border-neutral-700/60 p-2 rounded-xl transition-all cursor-pointer"
                                >
                                  <div className="min-w-0 pr-2">
                                    <span className="text-xs font-serif text-neutral-200 block font-medium truncate group-hover:text-amber-500 transition-colors">{p.brand} {p.model}</span>
                                    <span className="text-[10px] font-mono text-neutral-500 block truncate">Serial: {p.serialNumber || "N/A"}</span>
                                  </div>
                                  <Icons.ChevronRight className="w-3.5 h-3.5 text-neutral-600 group-hover:text-amber-500 transition-colors shrink-0" />
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div className="text-xs text-neutral-500 italic py-4">
                            No specimen logged for this category.
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. GEOGRAPHY TAB */}
          {activeTab === "geography" && (
            <div className="space-y-6">
              {stats.geotaggedCount === 0 ? (
                <div className="bg-neutral-900/40 border border-neutral-800/60 rounded-2xl p-12 text-center flex flex-col items-center justify-center space-y-4 max-w-2xl mx-auto">
                  <div className="p-4 bg-amber-500/10 border border-amber-500/20 text-amber-500 rounded-full animate-pulse">
                    <Icons.MapPin className="w-8 h-8" />
                  </div>
                  <h3 className="text-lg font-serif text-neutral-200 font-bold">No Geotagged Pianos Plotted Yet</h3>
                  <p className="text-sm text-neutral-400 leading-relaxed">
                    Assign geographic coordinates (Latitude & Longitude) to your instruments inside the Piano Form, or drop custom pins onto the Discovery Map to unlock real-time spatial analytics.
                  </p>
                </div>
              ) : (
                <>
                  {/* Core spatial statistics row */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-4 space-y-1 relative overflow-hidden group hover:border-neutral-700/60 transition-all">
                      <div className="absolute right-3 top-3 text-neutral-800 group-hover:text-amber-500/10 transition-colors">
                        <Icons.MapPin className="w-12 h-12 stroke-[1]" />
                      </div>
                      <span className="text-[10px] font-mono text-neutral-500 uppercase tracking-widest block font-medium">Distinct Locations</span>
                      <div className="text-2xl font-serif font-bold text-neutral-100">{stats.totalLocationsCount}</div>
                      <span className="text-[10px] text-neutral-400 block truncate">Registered coordinate clusters</span>
                    </div>

                    <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-4 space-y-1 relative overflow-hidden group hover:border-neutral-700/60 transition-all">
                      <div className="absolute right-3 top-3 text-neutral-800 group-hover:text-amber-500/10 transition-colors">
                        <Icons.Sliders className="w-12 h-12 stroke-[1]" />
                      </div>
                      <span className="text-[10px] font-mono text-neutral-500 uppercase tracking-widest block font-medium">States / Provinces</span>
                      <div className="text-2xl font-serif font-bold text-neutral-100">{stats.statesVisited.length}</div>
                      <span className="text-[10px] text-neutral-400 block truncate">e.g. California, Florida, Ontario</span>
                    </div>

                    <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-4 space-y-1 relative overflow-hidden group hover:border-neutral-700/60 transition-all">
                      <div className="absolute right-3 top-3 text-neutral-800 group-hover:text-amber-500/10 transition-colors">
                        <Icons.Globe className="w-12 h-12 stroke-[1]" />
                      </div>
                      <span className="text-[10px] font-mono text-neutral-500 uppercase tracking-widest block font-medium">Countries Reached</span>
                      <div className="text-2xl font-serif font-bold text-neutral-100">{stats.countriesVisited.length}</div>
                      <span className="text-[10px] text-neutral-400 block truncate">e.g. America, Canada</span>
                    </div>

                    <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-4 space-y-1 relative overflow-hidden group hover:border-neutral-700/60 transition-all">
                      <div className="absolute right-3 top-3 text-neutral-800 group-hover:text-amber-500/10 transition-colors">
                        <Icons.Compass className="w-12 h-12 stroke-[1]" />
                      </div>
                      <span className="text-[10px] font-mono text-neutral-500 uppercase tracking-widest block font-medium">Continents Explored</span>
                      <div className="text-2xl font-serif font-bold text-neutral-100">{stats.continentsVisited.length}</div>
                      <span className="text-[10px] text-neutral-400 block truncate">e.g. Europe, Asia, North America</span>
                    </div>
                  </div>

                  {/* Geographic Extremes (Compass Points) */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-neutral-300 font-medium">
                      <Icons.Compass className="w-4 h-4 text-amber-500" />
                      <span className="font-serif text-sm">Compass Extremes (Geographic Extrema)</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {/* Northernmost */}
                      <div className="bg-neutral-900/30 border border-neutral-850 p-4 rounded-xl flex flex-col justify-between relative overflow-hidden">
                        <div className="absolute right-2 top-2 text-neutral-800">
                          <Icons.Compass className="w-8 h-8 opacity-20" />
                        </div>
                        <div>
                          <span className="text-[9px] font-mono uppercase bg-amber-500/10 text-amber-500 px-2 py-0.5 rounded font-bold">North Extrema</span>
                          <h4 className="font-serif font-bold text-neutral-200 mt-2 truncate">
                            {stats.northernmostPiano ? `${stats.northernmostPiano.brand} ${stats.northernmostPiano.model}` : "N/A"}
                          </h4>
                          <p className="text-[10px] text-neutral-400 mt-1 truncate">
                            📍 {stats.northernmostPiano ? (stats.northernmostPiano.locationName || stats.northernmostPiano.location) : "None"}
                          </p>
                        </div>
                        <div className="mt-4 pt-3 border-t border-neutral-850 flex items-center justify-between">
                          <span className="font-mono text-[9px] text-neutral-500">
                            {stats.northernmostPiano ? `${stats.northernmostPiano.latitude?.toFixed(4)}° N` : ""}
                          </span>
                          {stats.northernmostPiano && (
                            <button onClick={() => onSelectPiano?.(stats.northernmostPiano!)} className="text-[9px] font-bold text-amber-500 hover:underline cursor-pointer">
                              Specs →
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Southernmost */}
                      <div className="bg-neutral-900/30 border border-neutral-850 p-4 rounded-xl flex flex-col justify-between relative overflow-hidden">
                        <div className="absolute right-2 top-2 text-neutral-800">
                          <Icons.Compass className="w-8 h-8 opacity-20" />
                        </div>
                        <div>
                          <span className="text-[9px] font-mono uppercase bg-emerald-500/10 text-emerald-500 px-2 py-0.5 rounded font-bold">South Extrema</span>
                          <h4 className="font-serif font-bold text-neutral-200 mt-2 truncate">
                            {stats.southernmostPiano ? `${stats.southernmostPiano.brand} ${stats.southernmostPiano.model}` : "N/A"}
                          </h4>
                          <p className="text-[10px] text-neutral-400 mt-1 truncate">
                            📍 {stats.southernmostPiano ? (stats.southernmostPiano.locationName || stats.southernmostPiano.location) : "None"}
                          </p>
                        </div>
                        <div className="mt-4 pt-3 border-t border-neutral-850 flex items-center justify-between">
                          <span className="font-mono text-[9px] text-neutral-500">
                            {stats.southernmostPiano ? `${Math.abs(stats.southernmostPiano.latitude!)?.toFixed(4)}° S` : ""}
                          </span>
                          {stats.southernmostPiano && (
                            <button onClick={() => onSelectPiano?.(stats.southernmostPiano!)} className="text-[9px] font-bold text-amber-500 hover:underline cursor-pointer">
                              Specs →
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Easternmost */}
                      <div className="bg-neutral-900/30 border border-neutral-850 p-4 rounded-xl flex flex-col justify-between relative overflow-hidden">
                        <div className="absolute right-2 top-2 text-neutral-800">
                          <Icons.Compass className="w-8 h-8 opacity-20" />
                        </div>
                        <div>
                          <span className="text-[9px] font-mono uppercase bg-blue-500/10 text-blue-500 px-2 py-0.5 rounded font-bold">East Extrema</span>
                          <h4 className="font-serif font-bold text-neutral-200 mt-2 truncate">
                            {stats.easternmostPiano ? `${stats.easternmostPiano.brand} ${stats.easternmostPiano.model}` : "N/A"}
                          </h4>
                          <p className="text-[10px] text-neutral-400 mt-1 truncate">
                            📍 {stats.easternmostPiano ? (stats.easternmostPiano.locationName || stats.easternmostPiano.location) : "None"}
                          </p>
                        </div>
                        <div className="mt-4 pt-3 border-t border-neutral-850 flex items-center justify-between">
                          <span className="font-mono text-[9px] text-neutral-500">
                            {stats.easternmostPiano ? `${stats.easternmostPiano.longitude?.toFixed(4)}° E` : ""}
                          </span>
                          {stats.easternmostPiano && (
                            <button onClick={() => onSelectPiano?.(stats.easternmostPiano!)} className="text-[9px] font-bold text-amber-500 hover:underline cursor-pointer">
                              Specs →
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Westernmost */}
                      <div className="bg-neutral-900/30 border border-neutral-850 p-4 rounded-xl flex flex-col justify-between relative overflow-hidden">
                        <div className="absolute right-2 top-2 text-neutral-800">
                          <Icons.Compass className="w-8 h-8 opacity-20" />
                        </div>
                        <div>
                          <span className="text-[9px] font-mono uppercase bg-purple-500/10 text-purple-500 px-2 py-0.5 rounded font-bold">West Extrema</span>
                          <h4 className="font-serif font-bold text-neutral-200 mt-2 truncate">
                            {stats.westernmostPiano ? `${stats.westernmostPiano.brand} ${stats.westernmostPiano.model}` : "N/A"}
                          </h4>
                          <p className="text-[10px] text-neutral-400 mt-1 truncate">
                            📍 {stats.westernmostPiano ? (stats.westernmostPiano.locationName || stats.westernmostPiano.location) : "None"}
                          </p>
                        </div>
                        <div className="mt-4 pt-3 border-t border-neutral-850 flex items-center justify-between">
                          <span className="font-mono text-[9px] text-neutral-500">
                            {stats.westernmostPiano ? `${Math.abs(stats.westernmostPiano.longitude!)?.toFixed(4)}° W` : ""}
                          </span>
                          {stats.westernmostPiano && (
                            <button onClick={() => onSelectPiano?.(stats.westernmostPiano!)} className="text-[9px] font-bold text-amber-500 hover:underline cursor-pointer">
                              Specs →
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Regional & Continental Distributions Section */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Played vs Seen by Continent */}
                    <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-5">
                      <div className="flex items-center gap-2 mb-4">
                        <Icons.Globe className="w-4 h-4 text-amber-500" />
                        <span className="font-serif text-sm text-neutral-200">Continent Encounter Distribution (Played vs Seen)</span>
                      </div>
                      <div className="space-y-4 max-h-[320px] overflow-y-auto custom-scrollbar pr-1">
                        {stats.playedVsSeenByContinent.length === 0 ? (
                          <p className="text-xs text-neutral-500 italic">No continental encounter stats available.</p>
                        ) : (
                          stats.playedVsSeenByContinent.map((item) => {
                            const playedPct = Math.round((item.played / item.total) * 100);
                            const seenPct = Math.round((item.seen / item.total) * 100);
                            return (
                              <div key={item.continent} className="space-y-1.5 p-3 bg-neutral-950/40 rounded-xl border border-neutral-850">
                                <div className="flex justify-between items-center text-xs">
                                  <span className="font-medium text-neutral-200">{item.continent}</span>
                                  <span className="text-[10px] text-neutral-400 font-mono">
                                    {item.total} {item.total === 1 ? "piano" : "pianos"} • <span className="text-emerald-400 font-bold">✔ {item.played}</span> <span className="text-amber-500 font-bold">👁 {item.seen}</span>
                                  </span>
                                </div>
                                <div className="w-full bg-neutral-900 h-2.5 rounded-full overflow-hidden flex border border-neutral-850">
                                  <div className="bg-emerald-500 h-full" style={{ width: `${playedPct}%` }} title={`Played: ${item.played} (${playedPct}%)`} />
                                  <div className="bg-amber-500 h-full" style={{ width: `${seenPct}%` }} title={`Seen: ${item.seen} (${seenPct}%)`} />
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>

                    {/* Played vs Seen by State */}
                    <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-5">
                      <div className="flex items-center gap-2 mb-4">
                        <Icons.BarChart3 className="w-4 h-4 text-amber-500" />
                        <span className="font-serif text-sm text-neutral-200">State & Region Encounter Distribution (Played vs Seen)</span>
                      </div>
                      <div className="space-y-4 max-h-[320px] overflow-y-auto custom-scrollbar pr-1">
                        {stats.playedVsSeenByState.length === 0 ? (
                          <p className="text-xs text-neutral-500 italic">No state encounter stats available.</p>
                        ) : (
                          stats.playedVsSeenByState.map((item) => {
                            const playedPct = Math.round((item.played / item.total) * 100);
                            const seenPct = Math.round((item.seen / item.total) * 100);
                            return (
                              <div key={item.state} className="space-y-1.5 p-3 bg-neutral-950/40 rounded-xl border border-neutral-850">
                                <div className="flex justify-between items-center text-xs">
                                  <span className="font-medium text-neutral-200">{item.state}</span>
                                  <span className="text-[10px] text-neutral-400 font-mono">
                                    {item.total} {item.total === 1 ? "piano" : "pianos"} • <span className="text-emerald-400 font-bold">✔ {item.played}</span> <span className="text-amber-500 font-bold">👁 {item.seen}</span>
                                  </span>
                                </div>
                                <div className="w-full bg-neutral-900 h-2.5 rounded-full overflow-hidden flex border border-neutral-850">
                                  <div className="bg-emerald-500 h-full" style={{ width: `${playedPct}%` }} title={`Played: ${item.played} (${playedPct}%)`} />
                                  <div className="bg-amber-500 h-full" style={{ width: `${seenPct}%` }} title={`Seen: ${item.seen} (${seenPct}%)`} />
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Brand Distribution by State */}
                  <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-5">
                    <div className="flex items-center gap-2 mb-4">
                      <Icons.Layers className="w-4 h-4 text-amber-500" />
                      <span className="font-serif text-sm text-neutral-200">Local Brand Ratios by State & Region</span>
                    </div>
                    <div className="space-y-3.5 max-h-[320px] overflow-y-auto custom-scrollbar pr-1">
                      {stats.brandDistributionByState.length === 0 ? (
                        <p className="text-xs text-neutral-500 italic">No local brand ratios available.</p>
                      ) : (
                        stats.brandDistributionByState.map((item) => (
                          <div key={item.state} className="p-3 bg-neutral-950/40 rounded-xl border border-neutral-850 space-y-2">
                            <span className="text-xs font-semibold text-neutral-200 block">{item.state}</span>
                            <div className="flex flex-wrap gap-1.5">
                              {item.brands.map((b) => (
                                <span key={b.brand} className="text-[9.5px] font-mono bg-neutral-950 border border-neutral-800 text-neutral-400 px-2 py-0.5 rounded flex items-center gap-1">
                                  <span className="font-sans font-bold text-amber-500">{b.count}</span>
                                  <span>{b.brand}</span>
                                </span>
                              ))}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Plotted Pianos list */}
                  <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-5">
                    <div className="flex items-center gap-2 mb-4">
                      <Icons.Map className="w-5 h-5 text-amber-500" />
                      <h3 className="font-serif text-base text-neutral-200">Catalog of Plotted Geotags</h3>
                    </div>
                    
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-neutral-800 text-neutral-500 uppercase tracking-wider font-mono text-[10px] pb-2">
                            <th className="py-3 font-medium">Instrument</th>
                            <th className="py-3 font-medium">Location Name</th>
                            <th className="py-3 font-medium">Coordinates</th>
                            <th className="py-3 font-medium">Encounter</th>
                            <th className="py-3 font-medium text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-850">
                          {stats.pianosWithCoordinates.map((piano) => (
                            <tr key={piano.id} className="hover:bg-neutral-950/40 transition-colors group">
                              <td className="py-3.5 pr-2">
                                <span className="font-serif font-medium text-neutral-200 block group-hover:text-amber-500 transition-colors">
                                  {piano.brand} {piano.model}
                                </span>
                                <span className="text-[10px] text-neutral-500 font-mono block mt-0.5">
                                  {piano.type} • {piano.year || "Unknown Era"}
                                </span>
                              </td>
                              <td className="py-3.5 pr-2 text-neutral-300">
                                <div className="flex items-center gap-1.5">
                                  <Icons.MapPin className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                                  <span className="truncate max-w-[180px] block" title={piano.locationName || piano.location}>
                                    {piano.locationName || piano.location || "Unnamed Coordinate"}
                                  </span>
                                </div>
                              </td>
                              <td className="py-3.5 pr-2 font-mono text-[10px] text-neutral-400">
                                Lat: {piano.latitude?.toFixed(4)}, Lng: {piano.longitude?.toFixed(4)}
                              </td>
                              <td className="py-3.5 pr-2">
                                {piano.played ? (
                                  <span className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full font-bold text-[9px] font-mono uppercase tracking-wider inline-block">
                                    Played
                                  </span>
                                ) : (
                                  <span className="bg-amber-500/10 border border-amber-500/20 text-amber-500 px-2 py-0.5 rounded-full font-bold text-[9px] font-mono uppercase tracking-wider inline-block">
                                    Seen
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 text-right">
                                <button
                                  onClick={() => onSelectPiano?.(piano)}
                                  className="bg-neutral-800 hover:bg-amber-600 hover:text-neutral-950 border border-neutral-700 hover:border-amber-600 px-3 py-1 rounded-lg text-[10px] font-medium transition-all cursor-pointer inline-flex items-center gap-1"
                                >
                                  <span>View Specs</span>
                                  <Icons.ArrowUpRight className="w-3 h-3" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* 3. ERAS & DECADES TAB */}
          {activeTab === "history" && (
            <div className="space-y-6">
              {/* Oldest and Newest Registry Row */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {stats.oldestSurvivingPiano ? (
                  <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-5 flex gap-4 items-start relative overflow-hidden">
                    <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-500">
                      <Icons.History className="w-6 h-6" />
                    </div>
                    <div className="space-y-1 z-10">
                      <span className="text-[9px] font-mono text-amber-500 uppercase tracking-widest block font-bold">Oldest Surviving Catalog Entry</span>
                      <h4 className="text-base font-serif font-bold text-neutral-100">{stats.oldestSurvivingPiano.brand} — {stats.oldestSurvivingPiano.model}</h4>
                      <div className="text-xs text-neutral-400">
                        Manufactured in <span className="font-mono text-neutral-200 font-bold">{stats.oldestSurvivingPiano.year}</span>
                      </div>
                      <p className="text-[11px] text-neutral-400 italic max-w-md pt-1">
                        {stats.oldestSurvivingPiano.notes ? `"${stats.oldestSurvivingPiano.notes.slice(0, 80)}..."` : "No curatorial notes logged."}
                      </p>
                    </div>
                    <div className="absolute right-[-10px] bottom-[-20px] text-neutral-850 stroke-[0.5] font-serif font-black text-8xl pointer-events-none select-none">
                      {parseYear(stats.oldestSurvivingPiano.year)}
                    </div>
                  </div>
                ) : (
                  <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-5 text-center text-neutral-500">
                    Oldest registry entry requires year mapping.
                  </div>
                )}

                {stats.newestPiano ? (
                  <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-5 flex gap-4 items-start relative overflow-hidden">
                    <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-500">
                      <Icons.Activity className="w-6 h-6" />
                    </div>
                    <div className="space-y-1 z-10">
                      <span className="text-[9px] font-mono text-emerald-500 uppercase tracking-widest block font-bold">Newest Surviving Catalog Entry</span>
                      <h4 className="text-base font-serif font-bold text-neutral-100">{stats.newestPiano.brand} — {stats.newestPiano.model}</h4>
                      <div className="text-xs text-neutral-400">
                        Manufactured in <span className="font-mono text-neutral-200 font-bold">{stats.newestPiano.year}</span>
                      </div>
                      <p className="text-[11px] text-neutral-400 italic max-w-md pt-1">
                        {stats.newestPiano.notes ? `"${stats.newestPiano.notes.slice(0, 80)}..."` : "No curatorial notes logged."}
                      </p>
                    </div>
                    <div className="absolute right-[-10px] bottom-[-20px] text-neutral-850 stroke-[0.5] font-serif font-black text-8xl pointer-events-none select-none">
                      {parseYear(stats.newestPiano.year)}
                    </div>
                  </div>
                ) : (
                  <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-5 text-center text-neutral-500">
                    Newest registry entry requires year mapping.
                  </div>
                )}
              </div>

              {/* Eras and Decades breakdown */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Historical eras */}
                <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-4 text-neutral-300 font-medium">
                      <Icons.Globe className="w-4 h-4 text-amber-500" />
                      <span className="font-serif">Production Eras Distribution</span>
                    </div>
                    <p className="text-xs text-neutral-400 leading-relaxed mb-5">
                      Categorization of instruments relative to global piano innovation and manufacturing history.
                    </p>

                    <div className="space-y-4">
                      {stats.productionEras.map((era) => (
                        <div key={era.name} className="space-y-1">
                          <div className="flex justify-between items-center text-xs">
                            <span className="text-neutral-200 font-medium">{era.name}</span>
                            <span className="font-mono text-neutral-400">{era.count} pianos ({era.percentage}%)</span>
                          </div>
                          <div className="w-full bg-neutral-950 h-2 rounded-full overflow-hidden p-0.5 border border-neutral-800/50">
                            <div 
                              className="bg-gradient-to-r from-amber-700 to-amber-500 h-full rounded-full"
                              style={{ width: `${era.percentage}%` }}
                            />
                          </div>
                          <span className="text-[10px] text-neutral-500 leading-normal block">{era.description}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Decades histogram chart */}
                <div className="lg:col-span-2 bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-5 flex flex-col">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2 text-neutral-300 font-medium">
                      <Icons.BarChart3 className="w-4 h-4 text-amber-500" />
                      <span className="font-serif">Histogram of Manufacturing Decades</span>
                    </div>
                    {stats.pianosByDecade.length > 0 && (
                      <span className="text-[10px] font-mono text-neutral-500">Click graph to expand</span>
                    )}
                  </div>
                  {stats.pianosByDecade.length > 0 ? (
                    <div 
                      onClick={() => setExpandedChart({
                        type: "decades-histogram",
                        title: "Histogram of Manufacturing Decades",
                        description: "Timeline distribution tracking the eras of registered instruments."
                      })}
                      className="relative w-full h-[320px] flex-1 cursor-pointer group hover:bg-neutral-900/10 rounded-xl transition-all"
                    >
                      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-neutral-950/80 border border-neutral-800 p-1.5 rounded-lg text-neutral-400 hover:text-neutral-100 flex items-center gap-1.5 text-[10px] font-mono z-10">
                        <Icons.Maximize2 className="w-3 h-3" />
                        <span>Expand</span>
                      </div>
                      <VerticalBarChart data={stats.pianosByDecade.map(d => ({ label: d.decade, count: d.count }))} />
                    </div>
                  ) : (
                    <div className="flex-1 flex justify-center items-center text-neutral-500 text-xs">
                      Log manufacturing years inside form inputs to plot historical timelines.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 4. COLLECTION GROWTH TAB */}
          {activeTab === "growth" && (
            <div className="space-y-6">
              {/* Additions stats row */}
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-4 space-y-1">
                  <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest block font-medium">Added This Week</span>
                  <div className="text-2xl font-serif font-bold text-neutral-100">{stats.addedThisWeek}</div>
                  <span className="text-[10px] text-neutral-400 block">7-day rolling additions</span>
                </div>

                <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-4 space-y-1">
                  <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest block font-medium">Added This Month</span>
                  <div className="text-2xl font-serif font-bold text-neutral-100">{stats.addedThisMonth}</div>
                  <span className="text-[10px] text-neutral-400 block">30-day rolling additions</span>
                </div>

                <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-4 space-y-1">
                  <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest block font-medium">Added This Year</span>
                  <div className="text-2xl font-serif font-bold text-neutral-100">{stats.addedThisYear}</div>
                  <span className="text-[10px] text-neutral-400 block">365-day rolling additions</span>
                </div>
              </div>

              {/* Cumulative growth chart */}
              <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-5 flex flex-col">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2 text-neutral-300 font-medium">
                    <Icons.TrendingUp className="w-4 h-4 text-amber-500" />
                    <span className="font-serif">Cumulative Library Scale Over Time</span>
                  </div>
                  <span className="text-[10px] font-mono text-neutral-500">Click graph to expand</span>
                </div>
                <div 
                  onClick={() => setExpandedChart({
                    type: "collection-growth",
                    title: "Cumulative Library Scale Over Time",
                    description: "Chronological progression of total logged instruments added to your local archive."
                  })}
                  className="relative w-full h-[280px] cursor-pointer group hover:bg-neutral-900/10 rounded-xl transition-all"
                >
                  <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-neutral-950/80 border border-neutral-800 p-1.5 rounded-lg text-neutral-400 hover:text-neutral-100 flex items-center gap-1.5 text-[10px] font-mono z-10">
                    <Icons.Maximize2 className="w-3 h-3" />
                    <span>Expand</span>
                  </div>
                  <CollectionGrowthLineChart pianos={pianos} />
                </div>
              </div>

              {/* Additions bar charts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-5 flex flex-col">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-serif text-neutral-300 font-semibold">Additions per Month</span>
                    <span className="text-[10px] font-mono text-neutral-500">Expand</span>
                  </div>
                  <div 
                    onClick={() => setExpandedChart({
                      type: "additions-month",
                      title: "Additions per Month",
                      description: "Rolling tracking of new exhibition entries logged each calendar month."
                    })}
                    className="relative w-full h-[220px] cursor-pointer group hover:bg-neutral-900/10 rounded-xl transition-all"
                  >
                    <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-neutral-950/80 border border-neutral-800 p-1.5 rounded-lg text-neutral-400 hover:text-neutral-100 flex items-center gap-1.5 text-[10px] font-mono z-10">
                      <Icons.Maximize2 className="w-3 h-3" />
                      <span>Expand</span>
                    </div>
                    <VerticalBarChart data={stats.monthlyAdditions} colorStart="#8b5cf6" colorEnd="#c084fc" />
                  </div>
                </div>

                <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-5 flex flex-col">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-serif text-neutral-300 font-semibold">Additions per Year</span>
                    <span className="text-[10px] font-mono text-neutral-500">Expand</span>
                  </div>
                  <div 
                    onClick={() => setExpandedChart({
                      type: "additions-year",
                      title: "Additions per Year",
                      description: "Annual tracking of newly acquired or logged collection specimens."
                    })}
                    className="relative w-full h-[220px] cursor-pointer group hover:bg-neutral-900/10 rounded-xl transition-all"
                  >
                    <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-neutral-950/80 border border-neutral-800 p-1.5 rounded-lg text-neutral-400 hover:text-neutral-100 flex items-center gap-1.5 text-[10px] font-mono z-10">
                      <Icons.Maximize2 className="w-3 h-3" />
                      <span>Expand</span>
                    </div>
                    <VerticalBarChart data={stats.yearlyAdditions} colorStart="#10b981" colorEnd="#34d399" />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 5. PLAYING STATS TAB */}
          {activeTab === "playing" && (
            <div className="space-y-6">
              {/* Interaction rates */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-5 flex flex-col items-center justify-center min-h-[250px]">
                  <div className="flex items-center justify-between mb-4 w-full">
                    <div className="flex items-center gap-2 text-neutral-300 font-medium">
                      <Icons.Eye className="w-4 h-4 text-amber-500" />
                      <span className="font-serif">Encounter Rate (Seen)</span>
                    </div>
                    <span className="text-[10px] font-mono text-neutral-500">Expand</span>
                  </div>
                  <div 
                    onClick={() => setExpandedChart({
                      type: "encounter-gauge",
                      title: "Encounter Rate (Seen)",
                      description: "Proportion of active catalog items actively sighted during curatorial tours."
                    })}
                    className="relative w-full flex-1 flex justify-center items-center cursor-pointer group hover:bg-neutral-900/10 rounded-xl transition-all"
                  >
                    <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-neutral-950/80 border border-neutral-800 p-1.5 rounded-lg text-neutral-400 hover:text-neutral-100 flex items-center gap-1.5 text-[10px] font-mono z-10">
                      <Icons.Maximize2 className="w-3 h-3" />
                      <span>Expand</span>
                    </div>
                    <CircularProgressGauge percentage={stats.seenPercentage} color="#d97706" title="Seen" subtitle={`${pianos.filter(p=>p.seen).length} of ${pianos.length}`} />
                  </div>
                </div>

                <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-5 flex flex-col items-center justify-center min-h-[250px]">
                  <div className="flex items-center justify-between mb-4 w-full">
                    <div className="flex items-center gap-2 text-neutral-300 font-medium">
                      <Icons.CheckCircle className="w-4 h-4 text-emerald-500" />
                      <span className="font-serif">Interaction Rate (Played)</span>
                    </div>
                    <span className="text-[10px] font-mono text-neutral-500">Expand</span>
                  </div>
                  <div 
                    onClick={() => setExpandedChart({
                      type: "interaction-gauge",
                      title: "Interaction Rate (Played)",
                      description: "Acoustic play rates tracking physical interaction with keyboard soundboards."
                    })}
                    className="relative w-full flex-1 flex justify-center items-center cursor-pointer group hover:bg-neutral-900/10 rounded-xl transition-all"
                  >
                    <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-neutral-950/80 border border-neutral-800 p-1.5 rounded-lg text-neutral-400 hover:text-neutral-100 flex items-center gap-1.5 text-[10px] font-mono z-10">
                      <Icons.Maximize2 className="w-3 h-3" />
                      <span>Expand</span>
                    </div>
                    <CircularProgressGauge percentage={stats.playedPercentage} color="#10b981" title="Played" subtitle={`${pianos.filter(p=>p.played).length} of ${pianos.length}`} />
                  </div>
                </div>
              </div>

              {/* Detailed timelines and play charts */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Play Rates by Brand */}
                <div className="lg:col-span-2 bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-5 flex flex-col">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2 text-neutral-300 font-medium">
                      <Icons.Award className="w-4 h-4 text-emerald-500" />
                      <span className="font-serif">Interaction Rate Percentage by Manufacturer</span>
                    </div>
                    <span className="text-[10px] font-mono text-neutral-500">Click graph to expand</span>
                  </div>
                  <div 
                    onClick={() => setExpandedChart({
                      type: "play-rate-brand",
                      title: "Interaction Rate Percentage by Manufacturer",
                      description: "Active acoustic logs matching brand counts against overall played items (showing all registered brands when expanded)."
                    })}
                    className="relative w-full h-[280px] flex-1 cursor-pointer group hover:bg-neutral-900/10 rounded-xl transition-all"
                  >
                    <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-neutral-950/80 border border-neutral-800 p-1.5 rounded-lg text-neutral-400 hover:text-neutral-100 flex items-center gap-1.5 text-[10px] font-mono z-10">
                      <Icons.Maximize2 className="w-3 h-3" />
                      <span>Expand</span>
                    </div>
                    <PlayRateBrandChart data={stats.playPercentageByBrand.slice(0, 8)} />
                  </div>
                </div>

                {/* Dormant / Recent lists */}
                <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-5 space-y-4">
                  <h4 className="text-xs font-serif font-bold uppercase tracking-wider text-amber-500">Interaction Timelines</h4>
                  
                  <div className="space-y-3.5 max-h-[300px] overflow-y-auto custom-scrollbar">
                    {/* Recently Played */}
                    <div className="space-y-1.5">
                      <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest block font-bold">Recently Tested / Played</span>
                      {stats.recentlyPlayed.length > 0 ? (
                        <div className="space-y-1">
                          {stats.recentlyPlayed.slice(0, 3).map(p => (
                            <div key={p.id} className="text-xs flex justify-between bg-neutral-950/45 p-2 rounded border border-neutral-850">
                              <span className="text-neutral-200 truncate pr-2">{p.brand} {p.model}</span>
                              <span className="font-mono text-emerald-400 shrink-0">{formatDateMonthDayYear(p.datePlayed)}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-neutral-500 block">No played playdates recorded.</span>
                      )}
                    </div>

                    {/* Longest Dormant */}
                    <div className="space-y-1.5 pt-2">
                      <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest block font-bold">Longest Dormant (Played Longest Ago)</span>
                      {stats.longestTimeSincePlayed.length > 0 ? (
                        <div className="space-y-1">
                          {stats.longestTimeSincePlayed.slice(0, 3).map(p => (
                            <div key={p.id} className="text-xs flex justify-between bg-neutral-950/45 p-2 rounded border border-neutral-850">
                              <span className="text-neutral-300 truncate pr-2">{p.brand} {p.model}</span>
                              <span className="font-mono text-neutral-500 shrink-0">{formatDateMonthDayYear(p.datePlayed)}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-neutral-500 block">No dormant histories.</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 6. MEDAL MILESTONES TAB */}
          {activeTab === "achievements" && (
            <div className="space-y-6">
              {/* Achievements stats cards row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-4.5 space-y-1">
                  <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest block">Total Tiers Unlocked</span>
                  <div className="text-xl font-serif font-bold text-neutral-100">{unlockedTiers} / {totalTiers}</div>
                  <span className="text-[10px] text-neutral-400 block">Across {allAchievements.length} paths</span>
                </div>
                
                <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-4.5 space-y-1">
                  <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest block">Milestone Completion</span>
                  <div className="text-xl font-serif font-bold text-amber-500">{achievementCompletionPercentage}%</div>
                  <span className="text-[10px] text-neutral-400 block">Overall completion rate</span>
                </div>

                <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-4.5 space-y-1">
                  <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest block">Hidden Achievements Remaining</span>
                  <div className="text-xl font-serif font-bold text-neutral-400">{hiddenRemainingCount}</div>
                  <span className="text-[10px] text-neutral-400 block">{hiddenUnlockedCount} secret goals solved</span>
                </div>

                <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-4.5 space-y-1">
                  <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest block">Curatorial Class</span>
                  <div className="text-xl font-serif font-bold text-amber-500">
                    {unlockedTiers >= 100 ? "Grandmaster" : unlockedTiers >= 50 ? "Master" : unlockedTiers >= 25 ? "Expert" : unlockedTiers >= 10 ? "Apprentice" : "Novice"}
                  </div>
                  <span className="text-[10px] text-neutral-400 block">Exhibition rank rating</span>
                </div>
              </div>

              {/* Guides / Close Milestones bento */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Next Easiest Guide */}
                <div 
                  onClick={() => setActiveTab("achievements")}
                  className="bg-neutral-900/40 border border-neutral-800/80 hover:border-amber-500/40 hover:bg-neutral-900/60 rounded-2xl p-5 space-y-4 cursor-pointer transition-all hover:shadow-lg group"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-serif font-bold text-neutral-200 group-hover:text-amber-400 transition-colors">Next Easiest Medal Milestones</h3>
                      <p className="text-[11px] text-neutral-400 leading-relaxed mt-1">
                        Achievement paths where you are closest to unlocking your next tier medal. Click here to view all milestones.
                      </p>
                    </div>
                    <Icons.ArrowUpRight className="w-4 h-4 text-neutral-500 group-hover:text-amber-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0 mt-0.5" />
                  </div>

                  <div className="space-y-4 pt-1">
                    {nextEasiest.map((ach) => (
                      <div key={ach.id} className="bg-neutral-950/60 border border-neutral-850 rounded-xl p-3 space-y-2.5 relative hover:border-neutral-700/50 transition-colors">
                        <div className="flex items-center gap-2.5">
                          <div className="p-1.5 bg-amber-500/10 border border-amber-500/20 rounded-lg text-amber-500 shrink-0">
                            <AchievementIcon name={ach.icon} className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <h4 className="text-xs font-semibold text-neutral-200 truncate">{ach.title}</h4>
                            <span className="text-[10px] text-neutral-400 block truncate">Goal: {ach.nextTierName}</span>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between items-center text-[10px] font-mono">
                            <span className="text-neutral-500">Progress</span>
                            <span className="text-amber-500 font-bold">{ach.currentProgress} / {ach.nextGoal} ({ach.progressPercentage}%)</span>
                          </div>
                          <div className="w-full bg-neutral-900 h-1.5 rounded-full overflow-hidden p-px">
                            <div 
                              className="bg-amber-500 h-full rounded-full transition-all duration-300"
                              style={{ width: `${ach.progressPercentage}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Achievements category progress list and bar chart */}
                <div className="lg:col-span-2 bg-neutral-900/40 border border-neutral-800/80 rounded-2xl p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2 text-neutral-300 font-medium">
                        <Icons.Trophy className="w-4 h-4 text-amber-500" />
                        <span className="font-serif">Completed Milestones by Curatorial Category</span>
                      </div>
                      <span className="text-[10px] font-mono text-neutral-500">Expand</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div 
                        onClick={() => setExpandedChart({
                          type: "category-achievements",
                          title: "Completed Milestones by Curatorial Category",
                          description: "Unlocked achievement tiers categorized by curatorial activities."
                        })}
                        className="relative w-full h-[250px] cursor-pointer group hover:bg-neutral-900/10 rounded-xl transition-all"
                      >
                        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-neutral-950/80 border border-neutral-800 p-1.5 rounded-lg text-neutral-400 hover:text-neutral-100 flex items-center gap-1.5 text-[10px] font-mono z-10">
                          <Icons.Maximize2 className="w-3 h-3" />
                          <span>Expand</span>
                        </div>
                        <CategoryAchievementsBarChart data={categoryStats} />
                      </div>

                      <div className="space-y-3 justify-center flex flex-col">
                        {categoryStats.map((stat) => (
                          <div key={stat.category} className="space-y-1">
                            <div className="flex justify-between items-center text-xs">
                              <span className="text-neutral-300 font-medium">{stat.category}</span>
                              <span className="font-mono text-neutral-400 text-[10px]">{stat.unlocked} / {stat.total} tiers ({stat.percentage}%)</span>
                            </div>
                            <div className="w-full bg-neutral-950 h-1.5 rounded-full overflow-hidden p-px">
                              <div 
                                className="bg-amber-600 h-full rounded-full"
                                style={{ width: `${stat.percentage}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-4 border-t border-neutral-850 flex items-center justify-between text-[11px] text-neutral-500 font-mono">
                    <span>Database Engine Synchronized</span>
                    <span>Offline Archive Saved</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 7. INCOMPLETE METADATA AUDIT MODAL */}
      {showIncompleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl shadow-emerald-950/10">
            {/* Modal Header */}
            <div className="p-5 border-b border-neutral-800 flex items-center justify-between bg-neutral-950/40">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl">
                  <Icons.Activity className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h3 className="font-serif text-lg font-bold text-neutral-100">Metadata Completeness Audit</h3>
                  <p className="text-xs text-neutral-400">Reviewing {incompletePianosList.length} records missing catalog specifications</p>
                </div>
              </div>
              <button 
                onClick={() => setShowIncompleteModal(false)}
                className="p-1.5 hover:bg-neutral-800 rounded-lg text-neutral-400 hover:text-neutral-200 transition-colors cursor-pointer"
              >
                <Icons.X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto custom-scrollbar flex-1 space-y-4">
              <p className="text-xs text-neutral-400 leading-relaxed">
                The following registered instruments have incomplete parameters. Complete documentation unlocks precise index searches, historic curatorial matching, and realistic exhibition filters.
              </p>

              {incompletePianosList.length > 0 ? (
                <div className="space-y-3">
                  {incompletePianosList.map(({ piano, missing }) => (
                    <div 
                      key={piano.id} 
                      className="bg-neutral-950/40 border border-neutral-850 p-4 rounded-xl space-y-3 hover:border-neutral-700/60 transition-all group"
                    >
                      <div className="flex justify-between items-start gap-4">
                        <div>
                          <h4 className="font-serif text-sm font-bold text-neutral-200 group-hover:text-amber-500 transition-colors">
                            {piano.brand} {piano.model || "(Missing Model)"}
                          </h4>
                          <span className="text-[10px] font-mono text-neutral-500 block mt-0.5">
                            Type: {piano.type} • Serial: {piano.serialNumber || "N/A"}
                          </span>
                        </div>

                        {/* Action buttons */}
                        <div className="flex gap-2 shrink-0">
                          <button
                            onClick={() => {
                              setShowIncompleteModal(false);
                              onSelectPiano?.(piano);
                            }}
                            className="px-2.5 py-1.5 text-[11px] font-medium bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 rounded-lg text-neutral-300 hover:text-neutral-100 transition-colors cursor-pointer"
                          >
                            Inspect
                          </button>
                          <button
                            onClick={() => {
                              setShowIncompleteModal(false);
                              onEditPiano?.(piano);
                            }}
                            className="px-2.5 py-1.5 text-[11px] font-medium bg-amber-600 hover:bg-amber-500 text-neutral-950 font-semibold rounded-lg transition-colors cursor-pointer"
                          >
                            Edit Specs
                          </button>
                        </div>
                      </div>

                      {/* Missing tags */}
                      <div className="flex flex-wrap gap-1.5">
                        {missing.map((field) => (
                          <span 
                            key={field} 
                            className="text-[9px] font-mono bg-rose-500/10 border border-rose-500/20 text-rose-400 px-2 py-0.5 rounded"
                          >
                            Missing {field}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12 border border-dashed border-neutral-800 rounded-2xl bg-neutral-950/10 space-y-3">
                  <div className="w-12 h-12 mx-auto bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center">
                    <Icons.CheckCircle className="w-6 h-6" />
                  </div>
                  <h4 className="font-serif text-sm font-bold text-neutral-200">Catalog Fully Documented</h4>
                  <p className="text-xs text-neutral-500 max-w-sm mx-auto leading-relaxed">
                    Splendid! Every instrument in the active collection contains complete serial number, manufacture year, finish, dimensions, location, and curatorial files.
                  </p>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-neutral-800 bg-neutral-950/40 flex justify-end gap-2 text-xs text-neutral-500 font-mono">
              <span>Press ESC or click X to close</span>
            </div>
          </div>
        </div>
      )}

      {/* 8. EXPANDED FULL-SCREEN CHART OVERLAY */}
      {expandedChart && (
        <div className="fixed top-[73px] md:top-[81px] inset-x-0 bottom-0 z-20 bg-neutral-950 flex flex-col animate-fade-in">
          {/* Header - Sticky in Viewport */}
          <div className="sticky top-0 bg-neutral-950/90 backdrop-blur-md border-b border-neutral-800 px-6 md:px-10 py-5 flex justify-between items-center z-30 shadow-lg">
            <div>
              <h3 className="text-lg md:text-xl font-serif text-neutral-100 font-bold">{expandedChart.title}</h3>
              {expandedChart.description && (
                <p className="text-xs text-neutral-400 mt-0.5">{expandedChart.description}</p>
              )}
            </div>
            <button
              onClick={() => setExpandedChart(null)}
              className="p-2 md:p-2.5 bg-neutral-900 hover:bg-neutral-850 rounded-xl text-neutral-300 hover:text-white transition-all cursor-pointer border border-neutral-800 flex items-center justify-center gap-1.5 focus:outline-none active:scale-95 shadow-sm"
              title="Close chart overlay"
            >
              <Icons.X className="w-5 h-5 text-amber-500" />
              <span className="text-xs font-mono font-bold hidden sm:inline">Close (Esc)</span>
            </button>
          </div>
          
          {/* Chart Display Area - Independently Scrollable */}
          <div className="flex-1 w-full overflow-y-auto p-6 md:p-10 flex items-center justify-center min-h-[350px] md:min-h-[500px]">
            {(() => {
              switch (expandedChart.type) {
                case "brands-share": {
                  // Expanded brand distribution tries to get up to 15 items instead of 5
                  const data = getBrandDistribution(15);
                  return (
                    <div className="w-full max-w-4xl h-[450px] md:h-[600px]">
                      <TypesDonutChart data={data} />
                    </div>
                  );
                }
                case "types-share": {
                  return (
                    <div className="w-full max-w-4xl h-[450px] md:h-[600px]">
                      <TypesDonutChart data={typeStats} />
                    </div>
                  );
                }
                case "brands-top10": {
                  return (
                    <div className="w-full max-w-5xl h-[450px] md:h-[600px]">
                      <BrandsBarChart data={stats.top10Brands} />
                    </div>
                  );
                }
                case "decades-histogram": {
                  return (
                    <div className="w-full max-w-5xl h-[450px] md:h-[600px]">
                      <VerticalBarChart data={stats.pianosByDecade.map(d => ({ label: d.decade, count: d.count }))} />
                    </div>
                  );
                }
                case "collection-growth": {
                  return (
                    <div className="w-full max-w-5xl h-[450px] md:h-[600px]">
                      <CollectionGrowthLineChart pianos={pianos} />
                    </div>
                  );
                }
                case "additions-month": {
                  return (
                    <div className="w-full max-w-5xl h-[450px] md:h-[600px]">
                      <VerticalBarChart data={stats.monthlyAdditions} colorStart="#8b5cf6" colorEnd="#c084fc" />
                    </div>
                  );
                }
                case "additions-year": {
                  return (
                    <div className="w-full max-w-5xl h-[450px] md:h-[600px]">
                      <VerticalBarChart data={stats.yearlyAdditions} colorStart="#10b981" colorEnd="#34d399" />
                    </div>
                  );
                }
                case "encounter-gauge": {
                  return (
                    <div className="w-full max-w-xl h-[400px] flex items-center justify-center">
                      <CircularProgressGauge percentage={stats.seenPercentage} color="#d97706" title="Seen" subtitle={`${pianos.filter(p=>p.seen).length} of ${pianos.length}`} />
                    </div>
                  );
                }
                case "interaction-gauge": {
                  return (
                    <div className="w-full max-w-xl h-[400px] flex items-center justify-center">
                      <CircularProgressGauge percentage={stats.playedPercentage} color="#10b981" title="Played" subtitle={`${pianos.filter(p=>p.played).length} of ${pianos.length}`} />
                    </div>
                  );
                }
                case "play-rate-brand": {
                  return (
                    <div className="w-full max-w-5xl h-[450px] md:h-[600px]">
                      <PlayRateBrandChart data={stats.playPercentageByBrand} />
                    </div>
                  );
                }
                case "category-achievements": {
                  return (
                    <div className="w-full max-w-5xl h-[450px] md:h-[600px]">
                      <CategoryAchievementsBarChart data={categoryStats} />
                    </div>
                  );
                }
                default:
                  return null;
              }
            })()}
          </div>
        </div>
      )}
    </div>
  );
}

// Mini horizontal bar for documentation health fields
function HealthBar({ label, missing, total, percent }: { label: string; missing: number; total: number; percent: number }) {
  const completePercent = 100 - percent;
  const isHealthy = completePercent >= 80;
  return (
    <div className="space-y-1">
      <div className="flex justify-between items-center text-[11px]">
        <span className="text-neutral-300 font-medium">{label}</span>
        <span className="font-mono text-neutral-400">
          {total - missing} / {total} entries ({completePercent}%)
        </span>
      </div>
      <div className="w-full bg-neutral-950 h-1.5 rounded-full overflow-hidden p-px border border-neutral-850">
        <div 
          className={`h-full rounded-full ${isHealthy ? "bg-emerald-500" : completePercent >= 50 ? "bg-amber-500" : "bg-rose-500"}`}
          style={{ width: `${completePercent}%` }}
        />
      </div>
    </div>
  );
}

// --- CANVAS COMPONENT 1: Circular Progress Gauge ---
interface CircularProgressProps {
  percentage: number;
  color: string;
  title: string;
  subtitle: string;
}

function CircularProgressGauge({ percentage, color, title, subtitle }: CircularProgressProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { width, height } = useContainerDimensions(containerRef);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width === 0 || height === 0) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(width, height) / 2 - 20;

    ctx.clearRect(0, 0, width, height);

    const isLight = document.documentElement.classList.contains("light");
    const trackColor = isLight ? "#e5e5e0" : "#1c1c1c";
    const textPrimary = isLight ? "#1c1917" : "#ffffff";
    const textSecondary = isLight ? "#44403c" : "#a3a3a3";
    const textMuted = isLight ? "#78716c" : "#737373";

    // Track Background Circle
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
    ctx.strokeStyle = trackColor;
    ctx.lineWidth = 14;
    ctx.stroke();

    // Colored Progress Arc
    const startAngle = -0.5 * Math.PI; // Top position
    const endAngle = startAngle + (percentage / 100) * 2 * Math.PI;

    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, startAngle, endAngle);
    ctx.strokeStyle = color;
    ctx.lineWidth = 14;
    ctx.lineCap = "round";
    ctx.stroke();

    // Text in the center
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Percentage value
    ctx.font = "bold 26px system-ui, sans-serif";
    ctx.fillStyle = textPrimary;
    ctx.fillText(`${percentage}%`, centerX, centerY - 10);

    // Label
    ctx.font = "11px system-ui, sans-serif";
    ctx.fillStyle = textSecondary;
    ctx.fillText(title, centerX, centerY + 18);

    // Subtitle
    ctx.font = "10px system-ui, sans-serif";
    ctx.fillStyle = textMuted;
    ctx.fillText(subtitle, centerX, centerY + 32);
  }, [percentage, color, title, subtitle, width, height]);

  return (
    <div ref={containerRef} className="relative w-full h-full min-h-[180px] flex justify-center items-center">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}

// --- CANVAS COMPONENT 2: Brands Bar Chart ---
interface BrandsBarChartProps {
  data: { name: string; count: number }[];
}

function BrandsBarChart({ data }: BrandsBarChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { width, height } = useContainerDimensions(containerRef);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width === 0 || height === 0) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, width, height);

    if (data.length === 0) return;

    const isLight = document.documentElement.classList.contains("light");
    const labelColor = isLight ? "#1c1917" : "#e5e5e5";
    const trackColor = isLight ? "#e5e5e0" : "#1c1c1c";
    const valueColor = isLight ? "#1c1917" : "#ffffff";

    const maxCount = Math.max(...data.map((d) => d.count), 1);
    const paddingLeft = 110;
    const paddingRight = 40;
    const paddingTop = 10;
    const paddingBottom = 10;

    const chartWidth = width - paddingLeft - paddingRight;
    const chartHeight = height - paddingTop - paddingBottom;
    const barHeight = Math.min(chartHeight / data.length - 8, 24);
    const barSpacing = chartHeight / data.length;

    data.forEach((item, index) => {
      const y = paddingTop + index * barSpacing + (barSpacing - barHeight) / 2;
      const progressWidth = (item.count / maxCount) * chartWidth;

      // Draw brand label
      ctx.fillStyle = labelColor;
      ctx.font = "500 11px system-ui, sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(item.name, paddingLeft - 10, y + barHeight / 2);

      // Draw background bar track
      ctx.fillStyle = trackColor;
      ctx.beginPath();
      ctx.roundRect(paddingLeft, y, chartWidth, barHeight, 4);
      ctx.fill();

      // Draw actual filled progress bar
      const gradient = ctx.createLinearGradient(paddingLeft, 0, paddingLeft + progressWidth, 0);
      gradient.addColorStop(0, "#b45309"); // Darker amber
      gradient.addColorStop(1, "#f59e0b"); // Lighter amber

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.roundRect(paddingLeft, y, Math.max(progressWidth, 4), barHeight, 4);
      ctx.fill();

      // Draw value number
      ctx.fillStyle = valueColor;
      ctx.font = "bold 11px system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(`${item.count}`, paddingLeft + progressWidth + 10, y + barHeight / 2);
    });
  }, [data, width, height]);

  return (
    <div ref={containerRef} className="relative w-full h-full min-h-[250px]">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}

// --- CANVAS COMPONENT 3: Types Donut Chart ---
interface TypesDonutChartProps {
  data: { name: string; count: number }[];
}

function TypesDonutChart({ data }: TypesDonutChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { width, height } = useContainerDimensions(containerRef);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width === 0 || height === 0) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, width, height);

    if (data.length === 0) return;

    const totalCount = data.reduce((acc, d) => acc + d.count, 0);
    const radius = Math.min(width * 0.42, height * 0.72) / 2 - 15;
    const centerX = width * 0.32;
    const centerY = height / 2;

    const colors = [
      "#d97706", // Amber 600
      "#10b981", // Emerald 500
      "#3b82f6", // Blue 500
      "#8b5cf6", // Violet 500
      "#ec4899", // Pink 500
      "#f43f5e", // Rose 500
      "#a855f7"  // Purple 500
    ];

    let startAngle = -0.5 * Math.PI;

    // Draw the segments
    data.forEach((item, index) => {
      const sliceAngle = (item.count / totalCount) * 2 * Math.PI;
      const endAngle = startAngle + sliceAngle;
      const color = colors[index % colors.length];

      ctx.beginPath();
      ctx.arc(centerX, centerY, radius, startAngle, endAngle);
      ctx.strokeStyle = color;
      ctx.lineWidth = 18;
      ctx.stroke();

      startAngle = endAngle;
    });

    // Center total summary
    const isLight = document.documentElement.classList.contains("light");
    const centerValueColor = isLight ? "#1c1917" : "#ffffff";
    const centerLabelColor = isLight ? "#78716c" : "#a3a3a3";
    const legendTextColor = isLight ? "#1c1917" : "#e5e5e5";

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = centerValueColor;
    ctx.font = "bold 16px system-ui, sans-serif";
    ctx.fillText(`${totalCount}`, centerX, centerY - 6);
    ctx.font = "9px system-ui, sans-serif";
    ctx.fillStyle = centerLabelColor;
    ctx.fillText("Total", centerX, centerY + 10);

    // Draw Legend on the right
    const legendX = width * 0.60;
    const legendYStart = height / 2 - (data.length * 18) / 2;

    data.forEach((item, index) => {
      const y = legendYStart + index * 18;
      const color = colors[index % colors.length];

      // Draw color circle
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(legendX, y, 4, 0, 2 * Math.PI);
      ctx.fill();

      // Label text
      ctx.fillStyle = legendTextColor;
      ctx.font = "11px system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const percentage = Math.round((item.count / totalCount) * 100);
      ctx.fillText(`${item.name} (${item.count})`, legendX + 10, y);
    });
  }, [data, width, height]);

  return (
    <div ref={containerRef} className="relative w-full h-full min-h-[160px]">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}

// --- CANVAS COMPONENT 4: Collection Growth Line Chart ---
interface GrowthChartProps {
  pianos: Piano[];
}

function CollectionGrowthLineChart({ pianos }: GrowthChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { width, height } = useContainerDimensions(containerRef);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width === 0 || height === 0) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, width, height);

    // Group pianos by month of creation
    const dateCounts: Record<string, number> = {};
    pianos.forEach((p) => {
      const date = new Date(p.createdAt || p.dateSeen || Date.now());
      const label = date.toLocaleString("default", { month: "short", year: "2-digit" });
      dateCounts[label] = (dateCounts[label] || 0) + 1;
    });

    const sortedTimeline = Object.entries(dateCounts).sort((a, b) => {
      const partsA = a[0].split(" ");
      const partsB = b[0].split(" ");
      const dateA = new Date(partsA[0] + " 1, 20" + partsA[1]);
      const dateB = new Date(partsB[0] + " 1, 20" + partsB[1]);
      return dateA.getTime() - dateB.getTime();
    });

    // Compute cumulative counts
    let runningTotal = 0;
    const growthData = sortedTimeline.map(([label, count]) => {
      runningTotal += count;
      return { label, total: runningTotal };
    });

    if (growthData.length === 1) {
      growthData.unshift({ label: "Start", total: 0 });
    }

    const paddingLeft = 35;
    const paddingRight = 20;
    const paddingTop = 25;
    const paddingBottom = 30;

    const chartWidth = width - paddingLeft - paddingRight;
    const chartHeight = height - paddingTop - paddingBottom;

    const maxCount = Math.max(...growthData.map((d) => d.total), 1);

    const isLight = document.documentElement.classList.contains("light");
    const gridColor = isLight ? "#e5e5e0" : "#1a1a1a";
    const labelColor = isLight ? "#78716c" : "#737373";
    const ptStrokeColor = isLight ? "#faf8f5" : "#121212";
    const xAxisLabelColor = isLight ? "#44403c" : "#a3a3a3";

    // Draw grid lines and axes
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;

    // Y Axis Grid
    const yGridCount = 4;
    for (let i = 0; i <= yGridCount; i++) {
      const yVal = maxCount - (maxCount / yGridCount) * i;
      const yPos = paddingTop + (chartHeight / yGridCount) * i;

      ctx.beginPath();
      ctx.moveTo(paddingLeft, yPos);
      ctx.lineTo(width - paddingRight, yPos);
      ctx.stroke();

      // Draw grid labels
      ctx.fillStyle = labelColor;
      ctx.font = "10px system-ui, sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(`${Math.round(yVal)}`, paddingLeft - 8, yPos);
    }

    // Coordinates mapping
    const points = growthData.map((d, index) => {
      const x = paddingLeft + (index / (growthData.length - 1)) * chartWidth;
      const y = paddingTop + chartHeight - (d.total / maxCount) * chartHeight;
      return { x, y, ...d };
    });

    // Draw translucent background area gradient
    if (points.length > 0) {
      ctx.beginPath();
      ctx.moveTo(points[0].x, paddingTop + chartHeight);
      points.forEach((pt) => ctx.lineTo(pt.x, pt.y));
      ctx.lineTo(points[points.length - 1].x, paddingTop + chartHeight);
      ctx.closePath();

      const areaGradient = ctx.createLinearGradient(0, paddingTop, 0, paddingTop + chartHeight);
      areaGradient.addColorStop(0, "rgba(217, 119, 6, 0.15)");
      areaGradient.addColorStop(1, "rgba(217, 119, 6, 0.0)");
      ctx.fillStyle = areaGradient;
      ctx.fill();
    }

    // Draw Line
    if (points.length > 0) {
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      points.forEach((pt) => ctx.lineTo(pt.x, pt.y));
      ctx.strokeStyle = "#d97706"; // Amber 600
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Draw Points and labels
    points.forEach((pt) => {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4, 0, 2 * Math.PI);
      ctx.fillStyle = "#f59e0b";
      ctx.fill();
      ctx.strokeStyle = ptStrokeColor;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // X axis label
      ctx.fillStyle = xAxisLabelColor;
      ctx.font = "9px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(pt.label, pt.x, paddingTop + chartHeight + 8);
    });
  }, [pianos, width, height]);

  return (
    <div ref={containerRef} className="relative w-full h-full min-h-[220px]">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}

// --- CANVAS COMPONENT 5: Category Achievements Bar Chart ---
interface CategoryAchievementsBarChartProps {
  data: { category: string; unlocked: number; total: number; percentage: number }[];
}

function CategoryAchievementsBarChart({ data }: CategoryAchievementsBarChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { width, height } = useContainerDimensions(containerRef);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width === 0 || height === 0) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, width, height);

    if (data.length === 0) return;

    const paddingLeft = 100;
    const paddingRight = 40;
    const paddingTop = 10;
    const paddingBottom = 10;

    const chartWidth = width - paddingLeft - paddingRight;
    const chartHeight = height - paddingTop - paddingBottom;
    const barHeight = Math.min(chartHeight / data.length - 8, 20);
    const barSpacing = chartHeight / data.length;

    const isLight = document.documentElement.classList.contains("light");
    const labelColor = isLight ? "#1c1917" : "#e5e5e5";
    const trackColor = isLight ? "#e5e5e0" : "#1c1c1c";
    const valueColor = isLight ? "#1c1917" : "#ffffff";

    data.forEach((item, index) => {
      const y = paddingTop + index * barSpacing + (barSpacing - barHeight) / 2;
      const progressWidth = (item.percentage / 100) * chartWidth;

      // Label
      ctx.fillStyle = labelColor;
      ctx.font = "500 11px system-ui, sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(item.category, paddingLeft - 10, y + barHeight / 2);

      // Track
      ctx.fillStyle = trackColor;
      ctx.beginPath();
      ctx.roundRect(paddingLeft, y, chartWidth, barHeight, 4);
      ctx.fill();

      // Filled
      const gradient = ctx.createLinearGradient(paddingLeft, 0, paddingLeft + progressWidth, 0);
      gradient.addColorStop(0, "#b45309");
      gradient.addColorStop(1, "#f59e0b");

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.roundRect(paddingLeft, y, Math.max(progressWidth, 4), barHeight, 4);
      ctx.fill();

      // Value
      ctx.fillStyle = valueColor;
      ctx.font = "bold 10px system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(`${item.unlocked}/${item.total}`, paddingLeft + progressWidth + 8, y + barHeight / 2);
    });
  }, [data, width, height]);

  return (
    <div ref={containerRef} className="relative w-full h-full min-h-[200px]">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}

// --- CANVAS COMPONENT 6: Play Rate by Brand Chart ---
interface PlayRateChartProps {
  data: { brand: string; percentage: number; total: number; played: number }[];
}

function PlayRateBrandChart({ data }: PlayRateChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { width, height } = useContainerDimensions(containerRef);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width === 0 || height === 0) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, width, height);

    if (data.length === 0) return;

    const paddingLeft = 110;
    const paddingRight = 45;
    const paddingTop = 10;
    const paddingBottom = 10;

    const chartWidth = width - paddingLeft - paddingRight;
    const chartHeight = height - paddingTop - paddingBottom;
    const barHeight = Math.min(chartHeight / data.length - 8, 20);
    const barSpacing = chartHeight / data.length;

    const isLight = document.documentElement.classList.contains("light");
    const labelColor = isLight ? "#1c1917" : "#e5e5e5";
    const trackColor = isLight ? "#e5e5e0" : "#1c1c1c";
    const valueColor = isLight ? "#1c1917" : "#ffffff";

    data.forEach((item, index) => {
      const y = paddingTop + index * barSpacing + (barSpacing - barHeight) / 2;
      const progressWidth = (item.percentage / 100) * chartWidth;

      // Brand name label
      ctx.fillStyle = labelColor;
      ctx.font = "500 11px system-ui, sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(item.brand, paddingLeft - 10, y + barHeight / 2);

      // Background track
      ctx.fillStyle = trackColor;
      ctx.beginPath();
      ctx.roundRect(paddingLeft, y, chartWidth, barHeight, 4);
      ctx.fill();

      // Filled progress bar
      const gradient = ctx.createLinearGradient(paddingLeft, 0, paddingLeft + progressWidth, 0);
      gradient.addColorStop(0, "#047857"); // Emerald 700
      gradient.addColorStop(1, "#10b981"); // Emerald 500

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.roundRect(paddingLeft, y, Math.max(progressWidth, 4), barHeight, 4);
      ctx.fill();

      // Text percentage values
      ctx.fillStyle = valueColor;
      ctx.font = "bold 10px system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(`${item.percentage}% (${item.played}/${item.total})`, paddingLeft + progressWidth + 8, y + barHeight / 2);
    });
  }, [data, width, height]);

  return (
    <div ref={containerRef} className="relative w-full h-full min-h-[220px]">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}

// --- CANVAS COMPONENT 7: Generic Vertical Bar Chart (Decades, Additions) ---
interface VerticalBarChartProps {
  data: { label: string; count: number }[];
  colorStart?: string;
  colorEnd?: string;
}

function VerticalBarChart({ data, colorStart = "#b45309", colorEnd = "#f59e0b" }: VerticalBarChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { width, height } = useContainerDimensions(containerRef);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width === 0 || height === 0) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, width, height);

    if (data.length === 0) return;

    const maxVal = Math.max(...data.map(d => d.count), 1);
    const paddingLeft = 30;
    const paddingRight = 10;
    const paddingTop = 20;
    const paddingBottom = 30;

    const chartWidth = width - paddingLeft - paddingRight;
    const chartHeight = height - paddingTop - paddingBottom;
    const colWidth = chartWidth / data.length;
    const barWidth = Math.min(colWidth * 0.55, 28);

    const isLight = document.documentElement.classList.contains("light");
    const gridColor = isLight ? "#e5e5e0" : "#1a1a1a";
    const yLabelColor = isLight ? "#78716c" : "#737373";
    const xLabelColor = isLight ? "#44403c" : "#a3a3a3";
    const topValColor = isLight ? "#1c1917" : "#ffffff";

    // Grid lines
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    const gridCount = 4;
    for (let i = 0; i <= gridCount; i++) {
      const yVal = maxVal - (maxVal / gridCount) * i;
      const yPos = paddingTop + (chartHeight / gridCount) * i;

      ctx.beginPath();
      ctx.moveTo(paddingLeft, yPos);
      ctx.lineTo(width - paddingRight, yPos);
      ctx.stroke();

      ctx.fillStyle = yLabelColor;
      ctx.font = "9px system-ui, sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(`${Math.round(yVal)}`, paddingLeft - 8, yPos);
    }

    data.forEach((item, index) => {
      const x = paddingLeft + index * colWidth + (colWidth - barWidth) / 2;
      const barHeight = (item.count / maxVal) * chartHeight;
      const y = paddingTop + chartHeight - barHeight;

      // Gradient
      const gradient = ctx.createLinearGradient(0, y, 0, y + barHeight);
      gradient.addColorStop(0, colorEnd);
      gradient.addColorStop(1, colorStart);

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, Math.max(barHeight, 3), [4, 4, 0, 0]);
      ctx.fill();

      // Label
      ctx.fillStyle = xLabelColor;
      ctx.font = "9px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(item.label, x + barWidth / 2, paddingTop + chartHeight + 8);

      // Value label on top of bar
      if (item.count > 0) {
        ctx.fillStyle = topValColor;
        ctx.font = "bold 9px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText(`${item.count}`, x + barWidth / 2, y - 4);
      }
    });
  }, [data, width, height, colorStart, colorEnd]);

  return (
    <div ref={containerRef} className="relative w-full h-full min-h-[220px]">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}
