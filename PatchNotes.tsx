/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from "react";
import { 
  getOrganizedPatchNotes, 
  RAW_PATCH_NOTES,
  MajorSection, 
  MinorSection 
} from "../patchNotesData";
import { 
  ArrowLeft, 
  Search, 
  Sparkles, 
  ChevronDown, 
  ChevronUp, 
  Calendar, 
  Info, 
  History,
  CheckCircle2,
  GitBranch,
  XCircle,
  Clock
} from "lucide-react";

interface PatchNotesProps {
  onBack: () => void;
}

export default function PatchNotes({ onBack }: PatchNotesProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({
    "1.13": true, // Expand latest minor release by default for premium feel
  });

  const organizedNotes = getOrganizedPatchNotes(searchQuery);

  const toggleCard = (minorVersion: string) => {
    setExpandedCards(prev => ({
      ...prev,
      [minorVersion]: !prev[minorVersion]
    }));
  };

  const expandAll = () => {
    const all: Record<string, boolean> = {};
    organizedNotes.forEach(major => {
      major.minorSections.forEach(minor => {
        all[minor.minorVersion] = true;
      });
    });
    setExpandedCards(all);
  };

  const collapseAll = () => {
    setExpandedCards({});
  };

  return (
    <div className="space-y-8 animate-fade-in" id="patch-notes-screen">
      
      {/* Header and Back navigation bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-800 pb-4">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-2.5 bg-neutral-900 border border-neutral-800 hover:border-neutral-700 hover:bg-neutral-800/80 text-neutral-300 rounded-xl transition-all cursor-pointer flex items-center justify-center shadow-sm"
            title="Back to Settings"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono text-amber-500 uppercase tracking-widest bg-amber-500/10 border border-amber-500/20 px-2.5 py-0.5 rounded-full font-bold">
                Archive Logs
              </span>
              <Clock className="w-3.5 h-3.5 text-neutral-500" />
            </div>
            <h2 className="text-2xl font-serif text-neutral-100 mt-1">Curator's Ledger & Patch Notes</h2>
            <p className="text-sm text-neutral-400">Chronological registry of developments, backup tools, and synchronizations.</p>
          </div>
        </div>

        {/* Global Expand / Collapse triggers */}
        <div className="flex gap-2 self-start sm:self-center text-xs font-semibold">
          <button
            onClick={expandAll}
            className="px-3 py-1.5 bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 rounded-lg text-neutral-400 hover:text-neutral-200 transition-colors cursor-pointer"
          >
            Expand All
          </button>
          <button
            onClick={collapseAll}
            className="px-3 py-1.5 bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 rounded-lg text-neutral-400 hover:text-neutral-200 transition-colors cursor-pointer"
          >
            Collapse All
          </button>
        </div>
      </div>

      {/* Search Filter Bar */}
      <div className="bg-neutral-900 border border-neutral-800 p-4 rounded-2xl flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
          <input
            type="text"
            placeholder="Search notes by version, keyword, title, or change description..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-10 py-2.5 bg-neutral-950 border border-neutral-800 focus:border-amber-500 rounded-xl text-sm text-neutral-100 placeholder-neutral-500 focus:outline-none transition-colors"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-300 text-xs font-bold"
            >
              Clear
            </button>
          )}
        </div>
        <div className="text-[10px] text-neutral-500 font-mono self-stretch sm:self-center flex items-center justify-center px-2 border border-neutral-800 rounded-xl bg-neutral-950/40">
          Showing {organizedNotes.reduce((sum, m) => sum + m.minorSections.length, 0)} subsections
        </div>
      </div>

      {/* Main ledger timeline */}
      {organizedNotes.length === 0 ? (
        <div className="bg-neutral-900/30 border border-neutral-800 rounded-2xl p-12 text-center space-y-3 animate-fade-in">
          <XCircle className="w-10 h-10 text-neutral-600 mx-auto" />
          <h4 className="text-base font-serif text-neutral-300">No Register Matches</h4>
          <p className="text-xs text-neutral-500 max-w-md mx-auto leading-relaxed">
            We couldn't find any patch notes matching <span className="text-amber-500 font-semibold font-mono">"{searchQuery}"</span>. Try searching for broader terms like "sync", "CSV", or specific versions like "1.1".
          </p>
          <button
            onClick={() => setSearchQuery("")}
            className="px-4 py-2 bg-neutral-900 border border-neutral-800 hover:border-neutral-700 text-neutral-300 rounded-xl text-xs font-semibold transition-all cursor-pointer"
          >
            Reset Catalog Search
          </button>
        </div>
      ) : (
        <div className="space-y-10 relative before:absolute before:left-4 before:top-4 before:bottom-4 before:w-0.5 before:bg-neutral-900/60 pl-2">
          {organizedNotes.map((major) => (
            <div key={major.majorVersion} className="space-y-6 relative group animate-fade-in">
              
              {/* Timeline major marker dot */}
              <div className="absolute left-[-23px] top-6 w-4 h-4 bg-amber-600 rounded-full border-4 border-neutral-950 shadow shadow-amber-600/30 z-10" />

              {/* Major Release Header Section */}
              <div className="bg-gradient-to-br from-neutral-900/90 to-neutral-950/95 border border-neutral-800/80 p-6 rounded-2xl shadow-lg hover:border-neutral-700 transition-all duration-300">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-800/60 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono font-extrabold uppercase bg-amber-500/10 text-amber-500 border border-amber-500/30 px-3 py-1 rounded-full">
                      Major Release v{major.majorVersion}.0.0
                    </span>
                    <span className="text-[10px] font-mono text-neutral-500 uppercase tracking-wider">
                      Archival Bracket
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-neutral-500 text-xs font-mono">
                    <History className="w-3.5 h-3.5" />
                    <span>{major.minorSections.length} Minor Branches</span>
                  </div>
                </div>
                
                <div className="mt-4 space-y-2">
                  <h3 className="text-xl font-serif font-bold text-neutral-100 tracking-wide">
                    {major.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed max-w-3xl">
                    {major.summary}
                  </p>
                </div>
              </div>

              {/* Expandable Cards for Minor updates in this Major release */}
              <div className="space-y-4 pl-4 sm:pl-8 border-l border-neutral-900/80">
                {major.minorSections.map((minor) => {
                  const isExpanded = !!expandedCards[minor.minorVersion];
                  return (
                    <div 
                      key={minor.minorVersion}
                      className="bg-neutral-900/40 border border-neutral-800/60 hover:border-neutral-700/80 rounded-xl overflow-hidden transition-all duration-300 shadow-sm"
                    >
                      {/* COLLAPSED HEADER */}
                      <div 
                        onClick={() => toggleCard(minor.minorVersion)}
                        className="p-4 sm:p-5 flex items-center justify-between gap-4 cursor-pointer select-none transition-colors hover:bg-neutral-900/60"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {/* Version Badge */}
                          <div className="p-2 bg-neutral-950 border border-neutral-800 rounded-lg text-amber-500 text-xs font-bold font-mono tracking-wider shadow-inner flex-shrink-0">
                            v{minor.minorVersion}.x
                          </div>
                          
                          {/* Meta details */}
                          <div className="min-w-0">
                            <h4 className="text-sm font-bold text-neutral-200 truncate font-serif">
                              {minor.title}
                            </h4>
                            <div className="flex items-center gap-1.5 text-neutral-500 text-[10px] mt-0.5">
                              <Calendar className="w-3 h-3" />
                              <span>{minor.date}</span>
                              {minor.patches.length > 0 && (
                                <>
                                  <span className="text-neutral-700">•</span>
                                  <span className="text-amber-500/80 font-mono font-semibold">
                                    +{minor.patches.length} maintenance patch{minor.patches.length > 1 ? "es" : ""}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Chevron Trigger */}
                        <div className="text-neutral-500 hover:text-neutral-300 p-1">
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4 text-amber-500" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </div>
                      </div>

                      {/* EXPANDED CONTENT DRAWER */}
                      {isExpanded && (
                        <div className="px-4 sm:px-5 pb-5 pt-1 border-t border-neutral-900/60 space-y-4 bg-neutral-950/25 animate-slide-down">
                          {/* Summary quote */}
                          <div className="p-3 bg-neutral-950/40 border-l-2 border-amber-500/60 rounded-r-lg">
                            <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed italic">
                              {minor.summary}
                            </p>
                          </div>

                          {/* Changes List */}
                          <div className="space-y-2">
                            <h5 className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-neutral-500 flex items-center gap-1.5">
                              <GitBranch className="w-3 h-3 text-amber-500" />
                              <span>Revisions & Changes Registry</span>
                            </h5>
                            
                            <ul className="space-y-2">
                              {minor.changes.map((change, idx) => {
                                // Extract and highlight the patch version if present in the string
                                const patchMatch = change.match(/^\[v(\d+\.\d+\.\d+)\]\s(.*)/);
                                if (patchMatch) {
                                  const patchVer = patchMatch[1];
                                  const patchMsg = patchMatch[2];
                                  return (
                                    <li key={idx} className="flex items-start gap-2 text-xs text-neutral-400 leading-relaxed">
                                      <span className="mt-1 w-1.5 h-1.5 bg-amber-500/60 rounded-full flex-shrink-0" />
                                      <div className="flex-1">
                                        <span className="font-mono font-bold text-amber-500/90 text-[10px] bg-amber-500/5 px-1 py-0.25 rounded border border-amber-500/10 mr-1.5">
                                          v{patchVer}
                                        </span>
                                        <span>{patchMsg}</span>
                                      </div>
                                    </li>
                                  );
                                }
                                return (
                                  <li key={idx} className="flex items-start gap-2 text-xs text-neutral-400 leading-relaxed">
                                    <span className="mt-1.5 w-1.5 h-1.5 bg-neutral-600 rounded-full flex-shrink-0" />
                                    <span className="flex-1">{change}</span>
                                  </li>
                                );
                              })}
                            </ul>
                          </div>

                          {/* Patch History Details (Sub-cards for transparent curation history) */}
                          {minor.patches.length > 0 && (
                            <div className="pt-2 border-t border-neutral-900/60 space-y-2">
                              <h5 className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-neutral-500">
                                Detailed Patch Log
                              </h5>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                {minor.patches.map((patch, pIdx) => (
                                  <div 
                                    key={pIdx} 
                                    className="p-3 bg-neutral-950/60 border border-neutral-900 rounded-lg space-y-1.5"
                                  >
                                    <div className="flex items-center justify-between">
                                      <span className="text-[10px] font-mono font-bold text-amber-500/90">
                                        v{patch.version}
                                      </span>
                                      <span className="text-[9px] font-mono text-neutral-500">
                                        {patch.date}
                                      </span>
                                    </div>
                                    <div className="text-xs font-serif font-semibold text-neutral-300">
                                      {patch.title}
                                    </div>
                                    <p className="text-[10px] text-neutral-400 leading-normal">
                                      {patch.summary}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Offline Guarantee Footer */}
      <div className="bg-neutral-900 border border-neutral-800 p-4 rounded-xl flex items-center gap-3">
        <Info className="w-5 h-5 text-amber-500 flex-shrink-0" />
        <div className="text-xs text-neutral-400 leading-relaxed">
          <strong>Offline Guarantee:</strong> All version records, change registries, and semantic organizations are compiled locally. You can access the full history, search logs, and manage collections even when completely disconnected from the gallery servers.
        </div>
      </div>
    </div>
  );
}
