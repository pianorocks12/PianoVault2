/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo } from "react";
import { Achievement } from "../types";
import * as Icons from "lucide-react";
import WoodAccent from "./WoodAccent";

interface AchievementsGridProps {
  achievements: Achievement[];
  activeThemeId: string;
}

const CATEGORIES = [
  "All",
  "Collection",
  "Brands",
  "Playing",
  "Exploration",
  "Piano Types",
  "Milestones",
  "Completion",
  "Hidden Achievements"
];

// Map string icon names to Lucide icons safely
function renderIcon(iconName: string, className: string) {
  const IconComponent = (Icons as any)[iconName];
  if (IconComponent) {
    return <IconComponent className={className} />;
  }
  return <Icons.Award className={className} />; // Default fallback
}

// Reusable Circular Progress Ring Component
interface ProgressRingProps {
  percentage: number;
  size?: number;
  strokeWidth?: number;
  accentColor?: string;
  glow?: boolean;
}

function ProgressRing({ 
  percentage, 
  size = 48, 
  strokeWidth = 4, 
  accentColor = "stroke-amber-500", 
  glow = true 
}: ProgressRingProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clampedPercentage = Math.min(100, Math.max(0, percentage));
  const strokeDashoffset = circumference - (clampedPercentage / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg className="transform -rotate-90" width={size} height={size}>
        {/* Track circle */}
        <circle
          className="stroke-neutral-800"
          fill="transparent"
          strokeWidth={strokeWidth}
          r={radius}
          cx={size / 2}
          cy={size / 2}
        />
        {/* Progress circle */}
        <circle
          className={`${accentColor} transition-all duration-700 ease-out`}
          fill="transparent"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          r={radius}
          cx={size / 2}
          cy={size / 2}
          style={{
            filter: glow ? "drop-shadow(0 0 3px rgba(245, 158, 11, 0.4))" : "none"
          }}
        />
      </svg>
      {/* Percentage Center Text */}
      <span className="absolute text-[10px] font-mono font-bold text-neutral-200">
        {Math.round(clampedPercentage)}%
      </span>
    </div>
  );
}

export default function AchievementsGrid({ achievements, activeThemeId }: AchievementsGridProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});

  // 1. Calculate General Metrics
  const totalTiersCount = useMemo(() => achievements.reduce((sum, a) => sum + a.totalTiers, 0), [achievements]);
  const unlockedTiersCount = useMemo(() => achievements.reduce((sum, a) => {
    return sum + (a.tiers?.filter(t => t.unlocked).length || 0);
  }, 0), [achievements]);
  
  const overallPercentage = useMemo(() => totalTiersCount > 0 
    ? Math.round((unlockedTiersCount / totalTiersCount) * 100) 
    : 0, [unlockedTiersCount, totalTiersCount]);

  const fullyCompletedCount = useMemo(() => achievements.filter(a => a.isFullyCompleted).length, [achievements]);

  // 2. Filter Achievements
  const filteredAchievements = useMemo(() => {
    return achievements.filter((ach) => {
      const matchesCategory = selectedCategory === "All" || ach.category === selectedCategory;
      const matchesQuery = !searchQuery.trim() || 
        ach.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ach.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ach.category.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesQuery;
    });
  }, [achievements, selectedCategory, searchQuery]);

  // 3. Sort Achievements: locked hidden achievements stay at the bottom of the list
  const sortedAchievements = useMemo(() => {
    return [...filteredAchievements].sort((a, b) => {
      const aLockedHidden = a.isHidden && !a.unlocked;
      const bLockedHidden = b.isHidden && !b.unlocked;
      if (aLockedHidden && !bLockedHidden) return 1;
      if (!aLockedHidden && bLockedHidden) return -1;
      return 0; // maintain original layout order otherwise
    });
  }, [filteredAchievements]);

  const toggleExpandCard = (id: string, isLockedHidden: boolean) => {
    if (isLockedHidden) return; // Prevent expanding locked hidden secrets
    setExpandedCards(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  return (
    <div className="space-y-8 animate-page-enter" id="achievements-page">
      
      {/* Title Header */}
      <div className="border-b border-neutral-900 pb-6 space-y-2">
        <span className="text-[10px] font-mono text-amber-500 uppercase tracking-widest bg-amber-500/10 border border-amber-500/25 px-3 py-1 rounded-full font-bold inline-block">
          Museum Milestones
        </span>
        <h2 className="text-3xl font-serif font-semibold text-neutral-100 tracking-wide">Curator Medals & Achievements</h2>
        <p className="text-sm text-neutral-400 max-w-xl leading-relaxed">
          Unlock gold medals and track your milestone progressions as you discover grand acoustic masterpieces, explore global locations, and play rare instruments.
        </p>

        {/* Global Progress Dashboard Card with Gold Highlights & Progress Ring */}
        <div className="mt-8 bg-neutral-900/60 border border-neutral-800/80 rounded-2xl p-6 flex flex-col md:flex-row items-center justify-between gap-8 shadow-xl relative overflow-hidden">
          {/* Subtle wood grain background */}
          <WoodAccent themeId={activeThemeId} opacity={0.07} className="absolute inset-0 z-0" />
          
          {/* Subtle gold background glow */}
          <div className="absolute right-0 top-0 w-64 h-64 bg-amber-500/5 rounded-full filter blur-3xl -z-10 pointer-events-none" />
          
          <div className="relative z-10 flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left">
            {/* LARGE PROGRESS RING */}
            <div className="relative inline-flex items-center justify-center p-2 bg-neutral-950 border border-neutral-800 rounded-full shadow-inner flex-shrink-0">
              <svg className="transform -rotate-90" width="104" height="104">
                <circle
                  className="stroke-neutral-850"
                  fill="transparent"
                  strokeWidth="8"
                  r="44"
                  cx="52"
                  cy="52"
                />
                <circle
                  className="stroke-amber-500 transition-all duration-1000 ease-out"
                  fill="transparent"
                  strokeWidth="8"
                  strokeDasharray={2 * Math.PI * 44}
                  strokeDashoffset={(2 * Math.PI * 44) - (overallPercentage / 100) * (2 * Math.PI * 44)}
                  strokeLinecap="round"
                  r="44"
                  cx="52"
                  cy="52"
                  style={{
                    filter: "drop-shadow(0 0 4px rgba(245, 158, 11, 0.45))"
                  }}
                />
              </svg>
              <div className="absolute flex flex-col items-center justify-center">
                <span className="text-2xl font-serif font-black text-neutral-50">{overallPercentage}%</span>
                <span className="text-[8px] font-mono text-amber-500 font-extrabold uppercase tracking-widest">Complete</span>
              </div>
            </div>

            {/* General Metrics Text */}
            <div className="space-y-1">
              <div className="text-[10px] font-mono text-amber-500 uppercase tracking-widest font-extrabold flex items-center justify-center sm:justify-start gap-1">
                <Icons.Sparkles className="w-3 h-3 animate-pulse" />
                <span>Exhibition Archive Index</span>
              </div>
              <div className="text-2xl font-serif text-neutral-100 font-bold">
                {unlockedTiersCount} <span className="text-sm font-sans text-neutral-500 font-normal">of {totalTiersCount} Milestone Tiers Unlocked</span>
              </div>
              <p className="text-xs text-neutral-400">
                You have completely cataloged <span className="text-amber-500 font-bold font-mono">{fullyCompletedCount}</span> complete achievement paths.
              </p>
            </div>
          </div>

          {/* Quick Informative Plaque */}
          <div className="relative z-10 bg-neutral-950/80 border border-neutral-850 p-4.5 rounded-xl max-w-xs w-full space-y-1 text-center md:text-left">
            <div className="text-[9px] font-mono text-neutral-500 uppercase tracking-widest font-bold">Current Standing</div>
            <div className="font-serif text-base font-bold text-neutral-200 flex items-center justify-center md:justify-start gap-1.5">
              <Icons.Award className="w-4 h-4 text-amber-500 fill-amber-500/10" />
              <span>
                {overallPercentage >= 100 ? "Grand Curator Supreme" : overallPercentage >= 70 ? "Master Archivist" : overallPercentage >= 40 ? "Senior Conservator" : overallPercentage >= 15 ? "Associate Curator" : "Apprentice Curator"}
              </span>
            </div>
            <p className="text-[10px] text-neutral-400 leading-tight">
              Keep discovering acoustic specifications and playing specimens to upgrade your standing.
            </p>
          </div>
        </div>
      </div>

      {/* Filter and Query controls */}
      <div className="space-y-4">
        {/* Category List Tabs */}
        <div className="flex flex-wrap gap-2 pb-1 overflow-x-auto scrollbar-none">
          {CATEGORIES.map((category) => (
            <button
              key={category}
              onClick={() => setSelectedCategory(category)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold tracking-wide transition-all cursor-pointer whitespace-nowrap border ${
                selectedCategory === category
                  ? "bg-amber-600 border-amber-500 text-neutral-950 font-extrabold shadow-md shadow-amber-600/10"
                  : "bg-neutral-900 text-neutral-400 border-neutral-850 hover:text-neutral-200"
              }`}
            >
              {category}
            </button>
          ))}
        </div>

        {/* Local Search Input */}
        <div className="relative">
          <Icons.Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-neutral-500" />
          <input
            type="text"
            placeholder="Search medals, descriptions, or specific milestone goals..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-11 pr-4 py-3 bg-neutral-900 border border-neutral-850 focus:border-amber-500 rounded-xl text-xs text-neutral-100 focus:outline-none focus:ring-1 focus:ring-amber-500/10 transition-all font-sans"
          />
        </div>
      </div>

      {/* Badges Grid */}
      {sortedAchievements.length === 0 ? (
        <div className="bg-neutral-900/40 border border-neutral-800 rounded-2xl p-12 text-center space-y-2">
          <Icons.XCircle className="w-8 h-8 text-neutral-600 mx-auto" />
          <h4 className="text-sm font-serif text-neutral-300">No Medals Match Filter</h4>
          <p className="text-xs text-neutral-500 max-w-sm mx-auto">
            Try adjusting your search query or switching back to the "All" category.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {sortedAchievements.map((ach) => {
            const isLockedHidden = !!(ach.isHidden && !ach.unlocked);
            const isRevealedHidden = !!(ach.isHidden && ach.unlocked);
            const isExpanded = !isLockedHidden && !!expandedCards[ach.id];
            const unlockedTiers = ach.tiers?.filter(t => t.unlocked).length || 0;
            
            // Highlight styles for fully completed items
            const isFullyCompleted = ach.isFullyCompleted;
            
            return (
              <div
                key={ach.id}
                className={`group relative rounded-xl border overflow-hidden transition-all duration-300 flex flex-col justify-between ${
                  isLockedHidden
                    ? "bg-neutral-950/40 border-dashed border-neutral-850 opacity-50"
                    : isRevealedHidden
                    ? "bg-gradient-to-br from-neutral-900 via-amber-950/20 to-neutral-900 border-amber-500/60 shadow-lg shadow-amber-500/5 hover:border-amber-400 relative before:absolute before:inset-0 before:bg-amber-500/5 before:opacity-0 hover:before:opacity-100 before:transition-opacity"
                    : isFullyCompleted
                    ? "bg-gradient-to-b from-neutral-900 to-neutral-900/90 border-2 border-amber-500/50 shadow-lg shadow-amber-500/10 hover:border-amber-500"
                    : ach.unlocked
                    ? "bg-neutral-900/60 border-neutral-850 hover:border-neutral-800"
                    : "bg-neutral-950/30 border-neutral-900 opacity-80 hover:opacity-100"
                }`}
              >
                {/* Decorative Top Border using the dynamic wood finish */}
                {!isLockedHidden && (
                  <div className="absolute top-0 left-0 right-0 h-[4px] overflow-hidden z-10">
                    <div className="w-full h-full relative" style={{ backgroundColor: ach.unlocked || isFullyCompleted || isRevealedHidden ? "var(--color-accent)" : "transparent" }}>
                      {(ach.unlocked || isFullyCompleted || isRevealedHidden) && (
                        <WoodAccent themeId={activeThemeId} opacity={0.35} className="absolute inset-0" />
                      )}
                    </div>
                  </div>
                )}

                {/* CARD BODY */}
                <div className="p-5 pt-6 space-y-4 flex-1">
                  
                  {/* Top Header Line */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      
                      {/* Badge Icon Slot */}
                      <div
                        className={`p-2.5 rounded-xl border flex-shrink-0 relative ${
                          isLockedHidden
                            ? "bg-neutral-950 border-neutral-850 text-neutral-700"
                            : isRevealedHidden
                            ? "bg-amber-500/20 border-amber-500/40 text-amber-400 animate-bounce-subtle"
                            : isFullyCompleted
                            ? "bg-amber-500/10 border-amber-500/40 text-amber-400 shadow-md shadow-amber-500/10"
                            : ach.unlocked
                            ? "bg-neutral-950 border-neutral-800 text-amber-500/80"
                            : "bg-neutral-950 border-neutral-900 text-neutral-700"
                        }`}
                      >
                        {isLockedHidden ? (
                          <Icons.HelpCircle className="w-5.5 h-5.5 text-neutral-600" />
                        ) : (
                          renderIcon(ach.icon, "w-5.5 h-5.5")
                        )}
                        
                        {/* Lock Overlay if fully locked and NOT secret hidden */}
                        {!ach.unlocked && !ach.isHidden && (
                          <div className="absolute -bottom-1 -right-1 bg-neutral-950 p-0.5 rounded-full border border-neutral-900">
                            <Icons.Lock className="w-2.5 h-2.5 text-neutral-600" />
                          </div>
                        )}
                      </div>
                      
                      {/* Title & Category */}
                      <div className="min-w-0">
                        <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-wider block">
                          {ach.category}
                        </span>
                        <h4 className={`font-serif text-sm font-semibold truncate tracking-wide ${
                          ach.unlocked || isRevealedHidden ? "text-neutral-100 group-hover:text-amber-400 transition-colors" : "text-neutral-500"
                        }`}>
                          {ach.title}
                        </h4>
                      </div>
                    </div>

                    {/* Compact SVG Progress Ring right on the card header */}
                    <div className="flex-shrink-0">
                      {isLockedHidden ? (
                        <span className="text-[9px] font-mono bg-neutral-900 text-neutral-500 border border-neutral-800 px-2 py-0.5 rounded uppercase tracking-wider flex items-center gap-1">
                          <Icons.Lock className="w-2.5 h-2.5" />
                          Secret
                        </span>
                      ) : isRevealedHidden ? (
                        <span className="text-[9px] font-mono font-bold bg-amber-500/20 text-amber-400 border border-amber-500/40 px-2 py-0.5 rounded uppercase tracking-wider flex items-center gap-1 shadow-md shadow-amber-500/10 animate-pulse">
                          Secret
                        </span>
                      ) : (
                        <ProgressRing 
                          percentage={ach.completionPercentage} 
                          size={36} 
                          strokeWidth={3} 
                          accentColor={isFullyCompleted ? "stroke-amber-500" : "stroke-amber-500/70"}
                          glow={isFullyCompleted}
                        />
                      )}
                    </div>
                  </div>

                  {/* Summary Description */}
                  <p className="text-xs text-neutral-400 leading-relaxed min-h-[36px]">
                    {ach.description}
                  </p>

                  {/* Tiers Progress plaque with gold milestones highlights */}
                  <div className="p-3 bg-neutral-950/40 rounded-lg border border-neutral-900/60 space-y-2">
                    <div className="flex justify-between items-center text-[10px] text-neutral-400 font-mono">
                      <span className="flex items-center gap-1">
                        {isFullyCompleted ? (
                          <span className="text-amber-500 font-bold flex items-center gap-1">
                            <Icons.Star className="w-3 h-3 fill-amber-500" />
                            Completed All Tiers
                          </span>
                        ) : (
                          <span>Next: {ach.nextTierName}</span>
                        )}
                      </span>
                      <span className="font-bold">
                        {isLockedHidden ? "???" : `${ach.currentProgress} / ${ach.nextTierGoal}`}
                      </span>
                    </div>

                    {/* Progress Track bar background */}
                    <div className="w-full bg-neutral-900 h-1.5 rounded-full overflow-hidden p-0.5 border border-neutral-900/40">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          isLockedHidden
                            ? "bg-neutral-800 w-0"
                            : isRevealedHidden
                            ? "bg-gradient-to-r from-amber-600 to-amber-400"
                            : isFullyCompleted 
                            ? "bg-amber-500" 
                            : "bg-amber-600/85"
                        }`}
                        style={{ width: isLockedHidden ? "0%" : `${ach.completionPercentage}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* BOTTOM ACCORDION CONTROLS */}
                <div className="border-t border-neutral-900 bg-neutral-950/15">
                  <button
                    disabled={isLockedHidden}
                    onClick={() => toggleExpandCard(ach.id, isLockedHidden)}
                    className={`w-full px-4 py-2.5 text-[10px] font-mono flex items-center justify-between transition-colors select-none ${
                      isLockedHidden 
                        ? "text-neutral-600 cursor-not-allowed" 
                        : "text-neutral-400 hover:text-neutral-200 cursor-pointer"
                    }`}
                  >
                    <span className="font-semibold flex items-center gap-1">
                      {isLockedHidden ? "Secret Locked" : isExpanded ? "Collapse Milestone Details" : `View Tiers Status (${unlockedTiers}/${ach.totalTiers})`}
                    </span>
                    {!isLockedHidden && (
                      isExpanded ? (
                        <Icons.ChevronUp className="w-3.5 h-3.5 text-amber-500" />
                      ) : (
                        <Icons.ChevronDown className="w-3.5 h-3.5" />
                      )
                    )}
                  </button>

                  {/* Expanded list of tiers timeline */}
                  {isExpanded && !isLockedHidden && (
                    <div className="px-4 pb-4 pt-1 border-t border-neutral-900 bg-neutral-950/40 space-y-2.5 animate-slide-down">
                      <div className="text-[9px] font-mono uppercase tracking-widest text-neutral-600 font-semibold border-b border-neutral-900 pb-1 flex items-center justify-between">
                        <span>Milestone Road</span>
                        <span>Goal</span>
                      </div>
                      <div className="space-y-2 relative before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-neutral-900 pl-0.5">
                        {ach.tiers?.map((tier, idx) => (
                          <div key={idx} className="flex items-center justify-between text-xs gap-3">
                            <div className="flex items-center gap-2">
                              {/* Dot status icon with Gold checkmarks */}
                              {tier.unlocked ? (
                                <div className="w-4 h-4 rounded-full bg-amber-500 border border-amber-400 flex items-center justify-center text-neutral-950 z-10 font-black text-[9px] shadow-sm shadow-amber-500/20 flex-shrink-0 animate-pulse-subtle">
                                  ✓
                                </div>
                              ) : (
                                <div className="w-4 h-4 rounded-full bg-neutral-900 border border-neutral-800 flex items-center justify-center text-neutral-600 z-10 flex-shrink-0">
                                  <Icons.Lock className="w-2.5 h-2.5" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <span className={`font-serif font-semibold block truncate ${
                                  tier.unlocked ? "text-neutral-100 font-bold" : "text-neutral-500"
                                }`}>
                                  {tier.name}
                                </span>
                                {tier.unlocked && tier.unlockedAt && (
                                  <span className="text-[8px] font-mono text-neutral-600 block leading-none">
                                    Unlocked {new Date(tier.unlockedAt).toLocaleDateString()}
                                  </span>
                                )}
                              </div>
                            </div>
                            <span className={`font-mono text-[10px] ${
                              tier.unlocked ? "text-amber-500 font-bold" : "text-neutral-600"
                            }`}>
                              {tier.goal}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
