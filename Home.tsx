/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { Piano, Achievement } from "../types";
import { 
  Plus, 
  Search, 
  Dices, 
  Award, 
  MapPin, 
  Star, 
  Eye, 
  CheckCircle,
  Sparkles,
  Calendar,
  Layers,
  Compass,
  ArrowRight,
  BookOpen
} from "lucide-react";

import WoodAccent from "./WoodAccent";

interface HomeProps {
  pianos: Piano[];
  achievements: Achievement[];
  onSelectPiano: (piano: Piano) => void;
  onNavigateToTab: (tab: "list" | "stats" | "achievements" | "add" | "map") => void;
  onSearchQueryChange: (query: string) => void;
  onShowFavoritesOnly?: () => void;
  activeThemeId: string;
  onNavigateToReferenceDb?: () => void;
}

export default function Home({ pianos, achievements, onSelectPiano, onNavigateToTab, onSearchQueryChange, onShowFavoritesOnly, activeThemeId, onNavigateToReferenceDb }: HomeProps) {
  const [quickSearch, setQuickSearch] = useState("");

  // Statistics Computations
  const totalPianos = pianos.length;
  const uniqueBrands = new Set(pianos.map((p) => p.brand.trim().toLowerCase()).filter(Boolean)).size;
  const seenCount = pianos.filter((p) => p.seen).length;
  const playedCount = pianos.filter((p) => p.played).length;
  const favoriteCount = pianos.filter((p) => p.favorite).length;

  const unlockedAchievementsCount = achievements.filter((a) => a.unlocked).length;

  // Dynamic calculation of additions this month
  const now = new Date();
  const currentYearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const addedThisMonth = pianos.filter((p) => p.createdAt && p.createdAt.startsWith(currentYearMonth)).length;

  // Recent 3 additions
  const recentPianos = [...pianos]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 3);

  // Trigger Random Piano Select
  const handleRandomPiano = () => {
    if (pianos.length === 0) return;
    const randomIndex = Math.floor(Math.random() * pianos.length);
    onSelectPiano(pianos[randomIndex]);
  };

  // Trigger Search Navigation
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (quickSearch.trim()) {
      onSearchQueryChange(quickSearch.trim());
      onNavigateToTab("list");
    }
  };

  return (
    <div className="space-y-8 animate-page-enter" id="home-dashboard">
      
      {/* 1. Hero Welcome Header (Luxury Exhibition Hall Entrance) */}
      <div className="relative overflow-hidden premium-card p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 museum-glow bg-neutral-900 border border-neutral-800">
        <WoodAccent themeId={activeThemeId} opacity={0.07} className="absolute inset-0 z-0" />
        
        <div className="space-y-3 relative z-10">
          <span className="text-[10px] font-mono text-amber-500 uppercase tracking-widest bg-amber-500/10 border border-amber-500/20 px-3 py-1 rounded-full font-bold inline-block">
            Museum Curator Panel
          </span>
          <h1 className="text-3xl md:text-4xl font-serif font-bold text-neutral-100 tracking-wide leading-none">
            PianoVault
          </h1>
          <p className="text-sm text-neutral-400 max-w-xl leading-relaxed">
            Record, organize, and analyze the magnificent keyboard instruments you encounter. Catalog your personal ratings, acoustics, locations, and milestones in a curated archive.
          </p>
        </div>

        {/* Quick Action Luxury Buttons */}
        <div className="flex flex-col sm:flex-row gap-3 relative z-10 self-start md:self-center">
          <button
            onClick={() => onNavigateToTab("add")}
            className="px-5 py-3 bg-amber-500 hover:bg-amber-600 text-neutral-950 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-amber-500/15 active:scale-95 duration-150 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>Register Instrument</span>
          </button>
          
          <button
            onClick={handleRandomPiano}
            disabled={totalPianos === 0}
            className="px-5 py-3 bg-neutral-950 hover:bg-neutral-850 disabled:opacity-40 border border-neutral-800 hover:border-neutral-700 text-neutral-200 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 duration-150 focus:outline-none"
          >
            <Dices className="w-4 h-4 text-amber-500 stroke-[1.8]" />
            <span>Random Exhibit</span>
          </button>
        </div>
      </div>

      {/* Offline Reference Library Quick Link Panel */}
      {onNavigateToReferenceDb && (
        <div className="relative overflow-hidden premium-card p-4 rounded-2xl bg-gradient-to-r from-stone-900 via-neutral-950 to-stone-900 border border-neutral-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/10 rounded-xl border border-amber-500/20 text-amber-500">
              <BookOpen className="w-5 h-5 stroke-[1.8]" />
            </div>
            <div className="text-left">
              <h4 className="text-sm font-serif font-bold text-neutral-200 tracking-wide">Offline Piano Reference Library</h4>
              <p className="text-xs text-neutral-500">Fast indexed database of models, builders, and chronological production sheets.</p>
            </div>
          </div>
          <button
            onClick={onNavigateToReferenceDb}
            className="w-full sm:w-auto px-4 py-2 bg-amber-500 hover:bg-amber-600 text-neutral-950 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 duration-150 focus:outline-none shadow-md shadow-amber-500/10"
          >
            <span>Open Reference Database</span>
            <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
          </button>
        </div>
      )}

      {/* 2. Redesigned Bento Grid Stats (Polished Collectible Plaques) */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        
        {/* Stat 1: Total Cataloged */}
        <div 
          onClick={() => onNavigateToTab("list")}
          className="premium-card bg-neutral-900 border border-neutral-800/80 p-5 rounded-2xl hover:border-amber-500/40 cursor-pointer flex flex-col justify-between h-40 group text-left"
        >
          <div className="flex justify-between items-start">
            <span className="text-xs font-semibold text-neutral-400 tracking-wide">Total Pianos</span>
            <span className="p-1 bg-amber-500/10 rounded-md border border-amber-500/15 text-amber-500 group-hover:scale-105 transition-transform">
              <Layers className="w-3.5 h-3.5 stroke-[1.8]" />
            </span>
          </div>
          <div>
            <div className="text-4xl font-serif font-black text-neutral-100 group-hover:text-amber-500 transition-colors">{totalPianos}</div>
            <div className="flex items-center gap-1.5 mt-1">
              <span className="text-[10px] text-emerald-500 font-bold bg-emerald-500/10 px-1.5 py-0.5 rounded-md border border-emerald-500/15">
                +{addedThisMonth} new
              </span>
              <span className="text-[9px] text-neutral-500 font-mono">this month</span>
            </div>
          </div>
        </div>

        {/* Stat 2: Unique Brands */}
        <div 
          onClick={() => onNavigateToTab("stats")}
          className="premium-card bg-neutral-900 border border-neutral-800/80 p-5 rounded-2xl hover:border-amber-500/40 cursor-pointer flex flex-col justify-between h-40 group text-left"
        >
          <div className="flex justify-between items-start">
            <span className="text-xs font-semibold text-neutral-400 tracking-wide">Unique Brands</span>
            <span className="p-1 bg-amber-500/10 rounded-md border border-amber-500/15 text-amber-500 group-hover:scale-105 transition-transform">
              <Compass className="w-3.5 h-3.5 stroke-[1.8]" />
            </span>
          </div>
          <div>
            <div className="text-4xl font-serif font-black text-neutral-100 group-hover:text-amber-500 transition-colors">{uniqueBrands}</div>
            <span className="text-[9px] text-neutral-500 font-mono mt-1 block">craftsmen lines</span>
          </div>
        </div>

        {/* Stat 3: Seen */}
        <div 
          onClick={() => onNavigateToTab("list")}
          className="premium-card bg-neutral-900 border border-neutral-800/80 p-5 rounded-2xl hover:border-amber-500/40 cursor-pointer flex flex-col justify-between h-40 group text-left"
        >
          <div className="flex justify-between items-start">
            <span className="text-xs font-semibold text-neutral-400 tracking-wide">Sightings Log</span>
            <span className="p-1 bg-amber-500/10 rounded-md border border-amber-500/15 text-amber-500 group-hover:scale-105 transition-transform">
              <Eye className="w-3.5 h-3.5 stroke-[1.8]" />
            </span>
          </div>
          <div>
            <div className="text-4xl font-serif font-black text-neutral-100 group-hover:text-amber-500 transition-colors">{seenCount}</div>
            <span className="text-[9px] text-neutral-500 font-mono mt-1 block">physical sightings</span>
          </div>
        </div>

        {/* Stat 4: Played */}
        <div 
          onClick={() => onNavigateToTab("list")}
          className="premium-card bg-neutral-900 border border-neutral-800/80 p-5 rounded-2xl hover:border-amber-500/40 cursor-pointer flex flex-col justify-between h-40 group text-left"
        >
          <div className="flex justify-between items-start">
            <span className="text-xs font-semibold text-neutral-400 tracking-wide">Played Keys</span>
            <span className="p-1 bg-emerald-500/15 rounded-md border border-emerald-500/15 text-emerald-500 group-hover:scale-105 transition-transform">
              <CheckCircle className="w-3.5 h-3.5 stroke-[1.8]" />
            </span>
          </div>
          <div>
            <div className="text-4xl font-serif font-black text-neutral-100 group-hover:text-emerald-500 transition-colors">{playedCount}</div>
            <span className="text-[9px] text-neutral-500 font-mono mt-1 block">hands-on acoustics</span>
          </div>
        </div>

        {/* Stat 5: Starred Favorites */}
        <div 
          onClick={() => {
            if (onShowFavoritesOnly) {
              onShowFavoritesOnly();
            } else {
              onSearchQueryChange("");
              onNavigateToTab("list");
            }
          }}
          className="col-span-2 md:col-span-1 premium-card bg-neutral-900 border border-neutral-800/80 p-5 rounded-2xl hover:border-amber-500/40 cursor-pointer flex flex-col justify-between h-40 group text-left"
        >
          <div className="flex justify-between items-start">
            <span className="text-xs font-semibold text-neutral-400 tracking-wide">Museum Masterpieces</span>
            <span className="p-1 bg-amber-500/10 rounded-md border border-amber-500/15 text-amber-500 group-hover:scale-105 transition-transform">
              <Star className="w-3.5 h-3.5 stroke-[1.8] fill-amber-500/10" />
            </span>
          </div>
          <div>
            <div className="text-4xl font-serif font-black text-neutral-100 group-hover:text-amber-500 transition-colors">{favoriteCount}</div>
            <span className="text-[9px] text-neutral-500 font-mono mt-1 block">highly recommended</span>
          </div>
        </div>
      </div>

      {/* 3. Main Split Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left 2 columns: Search & Acquisitions */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Custom Search panel */}
          <div className="premium-card bg-neutral-900 border border-neutral-800 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Compass className="w-5 h-5 text-amber-500" />
              <h3 className="font-serif text-lg font-bold text-neutral-200">Showroom Smart Omnisearch</h3>
            </div>
            
            <form onSubmit={handleSearchSubmit} className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-neutral-500 pointer-events-none" />
              <input
                type="text"
                placeholder="Search by brand, full model, tags, size, serial number, origin..."
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                className="w-full pl-12 pr-24 py-3.5 bg-neutral-950 border border-neutral-800 focus:border-amber-500 focus:ring-1 focus:ring-amber-500/15 rounded-xl text-sm text-neutral-100 placeholder-neutral-500 focus:outline-none transition-all font-sans"
              />
              <button
                type="submit"
                className="absolute right-2 top-1/2 -translate-y-1/2 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-amber-500 px-4 py-1.5 text-xs font-semibold rounded-lg border border-neutral-800 cursor-pointer transition-all active:scale-95 focus:outline-none"
              >
                Search
              </button>
            </form>
          </div>

          {/* Recent Additions List */}
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
              <h3 className="font-serif text-lg font-bold text-neutral-200 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>Recent Museum Acquisitions</span>
              </h3>
              <button
                onClick={() => onNavigateToTab("list")}
                className="text-xs text-amber-500 hover:text-amber-400 font-bold hover:underline transition-all flex items-center gap-1"
              >
                <span>Full Showroom Directory</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            {recentPianos.length === 0 ? (
              <div className="premium-card relative overflow-hidden bg-neutral-900/40 border border-neutral-800/60 p-10 text-center">
                <WoodAccent themeId={activeThemeId} opacity={0.06} className="absolute inset-0 z-0" />
                <div className="relative z-10 space-y-3">
                  <div className="text-3xl text-neutral-600">🎹</div>
                  <h4 className="text-sm font-bold text-neutral-300">Your collection catalog is empty.</h4>
                  <p className="text-xs text-neutral-500">Begin cataloging masterpieces and starter collections.</p>
                  <button
                    onClick={() => onNavigateToTab("add")}
                    className="mt-2 text-xs font-bold px-4 py-2 bg-amber-500 hover:bg-amber-600 text-neutral-950 rounded-lg cursor-pointer transition-all inline-block"
                  >
                    Register first specimen
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {recentPianos.map((piano) => (
                  <div
                    key={piano.id}
                    onClick={() => onSelectPiano(piano)}
                    className="premium-card group flex items-center gap-4.5 p-4.5 bg-neutral-900/60 border border-neutral-800/80 hover:border-amber-500/40 rounded-xl transition-all cursor-pointer"
                  >
                    {/* Portrait Frame Image */}
                    <div className="relative w-14 h-14 bg-neutral-950 border border-neutral-800/80 rounded-xl overflow-hidden flex-shrink-0 flex items-center justify-center shadow-inner group-hover:border-amber-500/30 transition-colors">
                      {piano.photos && piano.photos.length > 0 ? (
                        <img
                          src={piano.photos[0]}
                          alt={piano.brand}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <span className="text-[10px] font-mono font-black text-amber-500 uppercase tracking-widest bg-neutral-900 w-full h-full flex items-center justify-center">KEYS</span>
                      )}
                    </div>

                    {/* Metadata summary */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-serif text-base font-bold text-neutral-200 group-hover:text-amber-500 transition-colors truncate">
                          {piano.brand}
                        </h4>
                        <span className="text-[10px] text-neutral-500 font-mono flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-neutral-500" />
                          <span>
                            {new Date(piano.createdAt).toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric"
                            })}
                          </span>
                        </span>
                      </div>
                      <p className="text-xs text-neutral-400 mt-0.5 truncate">Model {piano.model} &bull; <span className="font-mono">{piano.type}</span></p>
                    </div>

                    {/* Location Badge */}
                    <div className="hidden sm:flex items-center gap-1.5 text-xs text-neutral-400 font-sans border-l border-neutral-800 pl-4 py-1">
                      {piano.location ? (
                        <>
                          <MapPin className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
                          <span className="max-w-[120px] truncate font-medium">{piano.location}</span>
                        </>
                      ) : (
                        <span className="text-neutral-600 font-mono italic">No location</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right column: achievements widget */}
        <div className="space-y-6">
          {/* Map Exploration Widget */}
          <div 
            onClick={() => onNavigateToTab("map")}
            className="premium-card bg-neutral-900 border border-neutral-800 p-6 space-y-4 hover:border-amber-500/40 cursor-pointer group relative overflow-hidden text-left"
          >
            <WoodAccent themeId={activeThemeId} opacity={0.06} className="absolute inset-0 z-0 pointer-events-none" />
            <div className="relative z-10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-amber-500" />
                <h3 className="font-serif text-lg font-bold text-neutral-200 group-hover:text-amber-500 transition-colors">Map</h3>
              </div>
              <span className="text-[10px] font-mono text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-full font-bold">
                Live Atlas
              </span>
            </div>
            <div className="relative z-10">
              <p className="text-xs text-neutral-400 leading-relaxed">
                Explore your piano discoveries. Track specimen locations on your interactive offline visual atlas.
              </p>
              <div className="mt-4 flex items-center gap-1.5 text-xs text-amber-500 font-bold group-hover:translate-x-1 transition-transform duration-150">
                <span>Open Discovery Map</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </div>
          </div>

          <div className="premium-card bg-neutral-900 border border-neutral-800 p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-4">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-500" />
                <h3 className="font-serif text-lg font-bold text-neutral-200">Collector Medals</h3>
              </div>
              <button
                onClick={() => onNavigateToTab("achievements")}
                className="text-xs text-amber-500 hover:text-amber-400 font-bold hover:underline transition-all"
              >
                All Badges
              </button>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-neutral-400">Unlocked Milestones</span>
                <span className="font-mono text-neutral-200 bg-neutral-950 px-2 py-0.5 rounded-md border border-neutral-800">{unlockedAchievementsCount} / {achievements.length}</span>
              </div>
              
              <div className="bg-neutral-950 h-2.5 rounded-full overflow-hidden border border-neutral-800/40 p-0.5 shadow-inner">
                <div
                  className="bg-amber-500 h-full rounded-full transition-all duration-700 shadow-md shadow-amber-500/20"
                  style={{ width: `${(unlockedAchievementsCount / achievements.length) * 100}%` }}
                />
              </div>

              {/* Display unlocked badges */}
              <div className="space-y-3 pt-2">
                {achievements
                  .filter((a) => a.unlocked)
                  .slice(0, 3)
                  .map((ach) => (
                    <div key={ach.id} className="flex items-center gap-3 p-2 bg-neutral-950/20 border border-neutral-800/40 rounded-xl">
                      <div className="p-2 bg-amber-500/10 border border-amber-500/20 text-amber-500 rounded-lg">
                        <Star className="w-4 h-4 fill-amber-500" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-serif font-bold text-neutral-200 truncate">{ach.title}</div>
                        <div className="text-[10px] text-neutral-400 mt-0.5 truncate leading-relaxed">{ach.description}</div>
                      </div>
                    </div>
                  ))}

                {unlockedAchievementsCount === 0 && (
                  <p className="text-xs text-neutral-500 italic text-center py-6 leading-relaxed bg-neutral-950/20 rounded-xl border border-neutral-800/30 p-4">
                    No curator medals unlocked yet. Record high-quality acoustic grand pianos or catalog multiple visits to unlock achievements.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
