/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from "react";
import { AppSettings, Piano, getFormCustomization, FormCustomizationSettings } from "../types";
import { getPianos, savePiano, clearAllPianos, checkAndSeedDatabase } from "../db";
import { PREMIUM_THEMES, getThemeById } from "../themes";
import WoodAccent from "./WoodAccent";
import { 
  Download, 
  Upload, 
  Trash2, 
  Sparkles, 
  Check, 
  AlertTriangle,
  Info,
  Sliders,
  Palette,
  Database,
  History,
  Activity,
  Award,
  Wrench,
  ChevronDown
} from "lucide-react";

interface CollapsibleSectionProps {
  id?: string;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  badge?: React.ReactNode;
  headerAction?: React.ReactNode;
  variant?: "default" | "danger";
}

function CollapsibleSection({
  id,
  icon,
  title,
  subtitle,
  isOpen,
  onToggle,
  children,
  badge,
  headerAction,
  variant = "default"
}: CollapsibleSectionProps) {
  return (
    <div 
      id={id}
      className={`frosted-card transition-all duration-200 overflow-hidden ${
        variant === "danger" ? "border-red-950/40" : ""
      }`}
    >
      {/* Clickable Header Bar */}
      <div
        onClick={onToggle}
        className="p-5 md:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer select-none group hover:bg-neutral-900/40 transition-colors"
      >
        <div className="flex items-center gap-3.5 flex-1 min-w-0">
          <div className={`p-2.5 md:p-3 bg-neutral-950 border border-neutral-800 rounded-xl flex-shrink-0 ${
            variant === "danger" ? "text-red-500" : "text-amber-500"
          }`}>
            {icon}
          </div>
          <div className="min-w-0 flex-1 text-left">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className={`font-serif text-lg md:text-xl font-bold tracking-wide transition-colors ${
                variant === "danger" ? "text-red-400 group-hover:text-red-300" : "text-neutral-100 group-hover:text-amber-500"
              }`}>
                {title}
              </h3>
              {badge}
            </div>
            <p className="text-xs text-neutral-400 mt-0.5 line-clamp-1">{subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-3 self-end sm:self-auto" onClick={(e) => e.stopPropagation()}>
          {headerAction}
          <button
            type="button"
            onClick={onToggle}
            className={`p-2 rounded-xl bg-neutral-950 border border-neutral-800 text-neutral-400 group-hover:text-neutral-100 hover:border-neutral-700 transition-all cursor-pointer ${
              isOpen ? "border-amber-500/40 text-amber-500" : ""
            }`}
            aria-label={isOpen ? "Collapse section" : "Expand section"}
          >
            <ChevronDown className={`w-5 h-5 transition-transform duration-300 ${isOpen ? "rotate-180 text-amber-500" : ""}`} />
          </button>
        </div>
      </div>

      {/* Collapsible Content Body */}
      {isOpen && (
        <div className="px-5 md:px-6 pb-6 md:pb-8 pt-4 border-t border-neutral-800/80 animate-fade-in space-y-6">
          {children}
        </div>
      )}
    </div>
  );
}

interface SettingsProps {
  settings: AppSettings;
  onUpdateSettings: (settings: AppSettings) => void;
  onRefreshCollection: () => void;
  pianos: Piano[];
  onNavigateToPatchNotes: () => void;
}

const ACCENT_PRESETS = [
  { name: "Symphony Gold", hex: "#d97706", nameTag: "amber" }, // default amber-600
  { name: "Forest Forest", hex: "#10b981", nameTag: "emerald" },
  { name: "Concert Royal", hex: "#3b82f6", nameTag: "blue" },
  { name: "Imperial Ruby", hex: "#ef4444", nameTag: "red" },
  { name: "Opera Purple", hex: "#a855f7", nameTag: "purple" }
];

export default function Settings({ settings, onUpdateSettings, onRefreshCollection, pianos, onNavigateToPatchNotes }: SettingsProps) {
  const [confirmDeleteStep, setConfirmDeleteStep] = useState<0 | 1 | 2>(0);
  const [importStatus, setImportStatus] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    themes: false,
    customizer: false,
    fields: false,
    dataSync: false,
    history: false,
    caution: false,
  });

  const toggleSection = (key: string) => {
    setOpenSections(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const jsonInputRef = useRef<HTMLInputElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);

  const customFields = getFormCustomization(settings);
  const activeTheme = getThemeById(settings.premiumThemeId || (settings.theme === "light" ? "cherry" : "concert-ebony"));

  const handleCustomizationChange = (fieldKey: keyof FormCustomizationSettings, value: boolean) => {
    onUpdateSettings({
      ...settings,
      formCustomization: {
        ...customFields,
        [fieldKey]: value,
      }
    });
  };

  // Toggle Theme
  const handleThemeChange = (theme: "light" | "dark") => {
    const defaultThemeId = theme === "light" ? "cherry" : "concert-ebony";
    const t = PREMIUM_THEMES.find(x => x.id === defaultThemeId)!;
    onUpdateSettings({ 
      ...settings, 
      theme, 
      premiumThemeId: defaultThemeId,
      accentColor: t.colors.colorAccent
    });
  };

  // Change Premium Theme
  const handlePremiumThemeChange = (themeId: string) => {
    const selected = PREMIUM_THEMES.find(t => t.id === themeId);
    if (selected) {
      onUpdateSettings({
        ...settings,
        theme: selected.type,
        premiumThemeId: themeId,
        accentColor: selected.colors.colorAccent
      });
    }
  };

  // Change Accent Color
  const handleAccentChange = (hex: string) => {
    onUpdateSettings({ ...settings, accentColor: hex });
  };

  // Toggle Animations
  const handleAnimationsChange = (animations: boolean) => {
    onUpdateSettings({ ...settings, animations });
  };

  // JSON Export
  const exportJSON = () => {
    try {
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(pianos, null, 2));
      const downloadAnchor = document.createElement("a");
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `pianos_collection_${new Date().toISOString().split("T")[0]}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
    } catch (err) {
      console.error("JSON Export failed", err);
    }
  };

  // CSV Export
  const exportCSV = () => {
    try {
      if (pianos.length === 0) return;
      const headers = [
        "brand", "model", "type", "size", "serialNumber", "year", "finishColor", 
        "keys", "pedals", "location", "dateSeen", "datePlayed", "seen", "played", 
        "rating", "condition", "notes", "tags", "favorite", "createdAt"
      ];
      
      const csvRows = [];
      // Add Headers row
      csvRows.push(headers.join(","));

      // Format each record
      for (const p of pianos) {
        const values = headers.map(header => {
          let val = (p as any)[header];
          if (header === "tags") {
            val = Array.isArray(val) ? val.join(";") : "";
          }
          if (val === undefined || val === null) {
            val = "";
          }
          // Escape quotes and wrap strings containing commas or quotes
          const stringVal = String(val);
          if (stringVal.includes(",") || stringVal.includes('"') || stringVal.includes("\n")) {
            return `"${stringVal.replace(/"/g, '""')}"`;
          }
          return stringVal;
        });
        csvRows.push(values.join(","));
      }

      const csvContent = "data:text/csv;charset=utf-8," + encodeURIComponent(csvRows.join("\n"));
      const downloadAnchor = document.createElement("a");
      downloadAnchor.setAttribute("href", csvContent);
      downloadAnchor.setAttribute("download", `pianos_collection_${new Date().toISOString().split("T")[0]}.csv`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
    } catch (err) {
      console.error("CSV Export failed", err);
    }
  };

  // JSON Import
  const handleJSONImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const content = e.target?.result as string;
        const importedData = JSON.parse(content);

        if (!Array.isArray(importedData)) {
          throw new Error("Invalid file format. Expected a JSON array of pianos.");
        }

        let importedCount = 0;
        for (const item of importedData) {
          if (!item.brand || !item.model) continue; // Basic structural check
          const cleanPiano: Piano = {
            brand: String(item.brand),
            model: String(item.model),
            type: String(item.type || "Grand"),
            size: String(item.size || ""),
            serialNumber: String(item.serialNumber || ""),
            year: String(item.year || ""),
            finishColor: String(item.finishColor || ""),
            keys: Number(item.keys) || 88,
            pedals: Number(item.pedals) || 3,
            location: String(item.location || ""),
            dateSeen: String(item.dateSeen || ""),
            datePlayed: String(item.datePlayed || ""),
            seen: Boolean(item.seen),
            played: Boolean(item.played),
            rating: Number(item.rating) || 5,
            condition: String(item.condition || "Excellent"),
            notes: String(item.notes || ""),
            tags: Array.isArray(item.tags) ? item.tags.map(String) : [],
            favorite: Boolean(item.favorite),
            photos: Array.isArray(item.photos) ? item.photos.map(String) : [],
            createdAt: String(item.createdAt || new Date().toISOString())
          };
          if (item.id) cleanPiano.id = String(item.id);
          await savePiano(cleanPiano);
          importedCount++;
        }

        setImportStatus({ type: "success", message: `Successfully imported ${importedCount} pianos.` });
        onRefreshCollection();
      } catch (err: any) {
        setImportStatus({ type: "error", message: err.message || "Failed to parse JSON file." });
      }
    };
    reader.readAsText(file);
  };

  // Simple CSV Parser that handles double quotes and commas
  const parseCSV = (text: string) => {
    const lines = [];
    let row = [""];
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      const nextChar = text[i + 1];

      if (char === '"') {
        if (inQuotes && nextChar === '"') {
          row[row.length - 1] += '"';
          i++; // Skip double quote
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === "," && !inQuotes) {
        row.push("");
      } else if (char === "\r") {
        // Skip
      } else if (char === "\n" && !inQuotes) {
        lines.push(row);
        row = [""];
      } else {
        row[row.length - 1] += char;
      }
    }
    if (row.length > 1 || row[0] !== "") {
      lines.push(row);
    }
    return lines;
  };

  // CSV Import
  const handleCSVImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const content = e.target?.result as string;
        const csvRows = parseCSV(content);

        if (csvRows.length < 2) {
          throw new Error("Invalid CSV. File is empty or missing headers.");
        }

        const headers = csvRows[0].map(h => h.trim().toLowerCase());
        const rawDataRows = csvRows.slice(1);

        let importedCount = 0;
        for (const row of rawDataRows) {
          if (row.length < 2) continue; // Skip malformed empty rows
          
          const rowData: Record<string, string> = {};
          headers.forEach((header, index) => {
            rowData[header] = row[index] || "";
          });

          if (!rowData["brand"] || !rowData["model"]) continue;

          const tagsRaw = rowData["tags"] || "";
          const tags = tagsRaw ? tagsRaw.split(";").map(t => t.trim()) : [];

          const cleanPiano: Piano = {
            brand: rowData["brand"],
            model: rowData["model"],
            type: rowData["type"] || "Grand",
            size: rowData["size"] || "",
            serialNumber: rowData["serialnumber"] || rowData["serial_number"] || "",
            year: rowData["year"] || "",
            finishColor: rowData["finishcolor"] || rowData["finish_color"] || "",
            keys: Number(rowData["keys"]) || 88,
            pedals: Number(rowData["pedals"]) || 3,
            location: rowData["location"] || "",
            dateSeen: rowData["dateseen"] || rowData["date_seen"] || "",
            datePlayed: rowData["dateplayed"] || rowData["date_played"] || "",
            seen: rowData["seen"] === "true",
            played: rowData["played"] === "true",
            rating: Number(rowData["rating"]) || 5,
            condition: rowData["condition"] || "Excellent",
            notes: rowData["notes"] || "",
            tags,
            favorite: rowData["favorite"] === "true",
            photos: [], // Photos cannot easily be imported via CSV
            createdAt: rowData["createdat"] || rowData["created_at"] || new Date().toISOString()
          };

          await savePiano(cleanPiano);
          importedCount++;
        }

        setImportStatus({ type: "success", message: `Successfully imported ${importedCount} pianos (note: photos are not supported in CSV imports).` });
        onRefreshCollection();
      } catch (err: any) {
        setImportStatus({ type: "error", message: err.message || "Failed to parse CSV file." });
      }
    };
    reader.readAsText(file);
  };

  // Wipe All Data
  const handleWipeDatabase = async () => {
    await clearAllPianos();
    localStorage.removeItem("piano_achievements_v1");
    setConfirmDeleteStep(0);
    setImportStatus({ type: "success", message: "All pianos and achievements have been cleared successfully." });
    onRefreshCollection();
  };

  // Re-seed Database
  const handleReSeed = async () => {
    await clearAllPianos();
    await checkAndSeedDatabase();
    setImportStatus({ type: "success", message: "Database reset and seeded with starter collections." });
    onRefreshCollection();
  };

  return (
    <div className="space-y-8 animate-fade-in" id="settings-page">
      {/* Page Header */}
      <div className="border-b border-neutral-800 pb-5">
        <h2 className="text-3xl font-serif font-bold text-neutral-100 tracking-wide">Gallery Settings</h2>
        <p className="text-sm text-neutral-400">Personalize your digital piano museum showroom, adjust aesthetics, and manage catalog archives.</p>
      </div>

      {/* Import/Export Toast Notification */}
      {importStatus && (
        <div 
          className={`p-4 rounded-xl border flex items-start gap-3 shadow-lg transition-all animate-fade-in ${
            importStatus.type === "success" 
              ? "bg-emerald-950/20 border-emerald-600/30 text-emerald-200" 
              : "bg-red-950/20 border-red-600/30 text-red-200"
          }`}
        >
          <Info className="w-5 h-5 flex-shrink-0 text-amber-500" />
          <div className="flex-1 text-sm">
            {importStatus.message}
          </div>
          <button 
            onClick={() => setImportStatus(null)}
            className="text-xs font-semibold hover:underline px-2 py-1 bg-neutral-900 border border-neutral-800 rounded-md hover:border-neutral-700 text-neutral-300 transition-colors"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 1. Theme Showroom Selection */}
      <CollapsibleSection
        id="theme-showroom"
        icon={<Palette className="w-5 h-5 stroke-[1.5]" />}
        title="Exhibition Showroom Themes"
        subtitle="Select an exquisite color layout tailored for high-fidelity museum displays and performance halls."
        isOpen={openSections.themes}
        onToggle={() => toggleSection("themes")}
        badge={
          <span className="text-[10px] font-mono bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded border border-amber-500/20 font-semibold">
            {activeTheme.name}
          </span>
        }
        headerAction={
          <button
            onClick={() => handleAnimationsChange(!settings.animations)}
            className="flex items-center gap-2.5 px-3 py-1.5 bg-neutral-950 border border-neutral-800 rounded-lg hover:border-neutral-700 transition-all text-xs font-semibold text-neutral-300 focus:outline-none focus:ring-2 focus:ring-amber-500/25"
          >
            <span>Fluid Motion</span>
            <div className={`w-8 h-4 rounded-full relative transition-colors duration-200 ${settings.animations ? "bg-amber-600" : "bg-neutral-800"}`}>
              <div className={`w-3 h-3 rounded-full bg-neutral-950 absolute top-0.5 transition-all duration-200 ${settings.animations ? "left-4.5" : "left-0.5"}`} />
            </div>
          </button>
        }
      >
        {/* Premium Grid of Themes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
          {PREMIUM_THEMES.map((theme) => {
            const isSelected = settings.premiumThemeId === theme.id || 
              (!settings.premiumThemeId && theme.id === "concert-ebony");
            
            return (
              <button
                key={theme.id}
                onClick={() => handlePremiumThemeChange(theme.id)}
                className={`relative text-left p-4.5 rounded-xl border flex flex-col justify-between transition-all group focus:outline-none w-full ${
                  isSelected 
                    ? "border-amber-500 bg-neutral-950 shadow-md ring-1 ring-amber-500/20" 
                    : "border-neutral-800 bg-neutral-950/40 hover:bg-neutral-950/80 hover:border-neutral-700"
                }`}
                style={{
                  boxShadow: isSelected ? "var(--shadow-card)" : "none"
                }}
              >
                {/* Selected Indicator Checkmark */}
                {isSelected && (
                  <span className="absolute top-3 right-3 p-1 bg-amber-600 rounded-full text-neutral-950 shadow-sm shadow-amber-600/20 z-10 animate-fade-in">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </span>
                )}

                <div className="w-full space-y-3">
                  {/* Miniature Showroom Preview Box */}
                  <div 
                    className="w-full h-28 rounded-lg relative overflow-hidden border border-neutral-800/60 flex items-end justify-center p-2.5 shadow-inner transition-transform group-hover:scale-[1.02] duration-300"
                    style={{ backgroundColor: theme.colors.bgApp }}
                  >
                    {/* Wood grain pattern inside the preview */}
                    <WoodAccent themeId={theme.id} opacity={0.25} className="absolute inset-0" />
                    
                    {/* The tiny mock card styled like a dashboard card */}
                    <div 
                      className="w-full h-16 rounded bg-neutral-900 border p-2 relative shadow-md flex flex-col justify-between overflow-hidden" 
                      style={{ 
                        backgroundColor: theme.colors.bgCard, 
                        borderColor: theme.colors.borderColor,
                      }}
                    >
                      {/* Top accent highlight bar */}
                      <div className="absolute top-0 left-0 right-0 h-1" style={{ backgroundColor: theme.colors.colorAccent }} />
                      
                      <div className="space-y-1 mt-1">
                        <div className="w-3/5 h-1.5 rounded-sm" style={{ backgroundColor: theme.colors.textPrimary, opacity: 0.8 }} />
                        <div className="w-2/5 h-1 rounded-sm" style={{ backgroundColor: theme.colors.textSecondary, opacity: 0.5 }} />
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-bold" style={{ backgroundColor: theme.colors.colorAccent, color: theme.type === "dark" ? "#000" : "#fff" }}>
                          🎹
                        </div>
                        <div className="w-1/3 h-1 rounded-sm" style={{ backgroundColor: theme.colors.textMuted, opacity: 0.4 }} />
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-serif font-bold text-neutral-100 group-hover:text-amber-500 transition-colors leading-tight text-base flex items-center gap-1.5">
                      <span>{theme.name}</span>
                      {theme.id === "concert-ebony" && (
                        <span className="text-[8px] font-mono tracking-widest bg-amber-500/10 text-amber-400 px-1.5 py-0.5 rounded border border-amber-500/30 uppercase font-semibold">
                          FLAGSHIP
                        </span>
                      )}
                    </h4>
                    <span className="text-[9px] font-mono uppercase tracking-widest text-neutral-400 bg-neutral-900 border border-neutral-800 px-2.5 py-0.5 rounded-md mt-1.5 inline-block">
                      {theme.type} layout
                    </span>
                  </div>
                </div>

                <div className="space-y-2.5 pt-3 border-t border-neutral-900/60 w-full mt-3">
                  <p className="text-xs text-neutral-400 line-clamp-2 leading-relaxed font-sans min-h-[2rem]">{theme.tagline}</p>
                  <div className="flex items-center justify-between text-[10px] text-neutral-400">
                    <span>Hardware Accent:</span>
                    <span className="font-semibold flex items-center gap-1.5" style={{ color: theme.colors.colorAccent }}>
                      <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: theme.colors.colorAccent }} />
                      {theme.accentLabel}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </CollapsibleSection>

      {/* 2. Dynamic Showroom Customizer */}
      <CollapsibleSection
        id="showroom-customizer"
        icon={<Sliders className="w-5 h-5 stroke-[1.5]" />}
        title="Hardware Accents & Wood Grain"
        subtitle="Customize your performance hall highlights, metallic hardware luster, and procedural organic wood grains."
        isOpen={openSections.customizer}
        onToggle={() => toggleSection("customizer")}
        badge={
          <span className="text-[10px] font-mono bg-neutral-900 text-amber-500 px-2 py-0.5 rounded border border-neutral-800 font-semibold flex items-center gap-1">
            <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: settings.accentColor }} />
            {settings.accentColor.toUpperCase()}
          </span>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Column 1: Accent Color Picker */}
          <div className="space-y-4">
            <div className="space-y-1">
              <span className="text-xs font-mono tracking-widest text-neutral-400 uppercase font-bold block">
                Metallic Hardware Accent
              </span>
              <p className="text-[11px] text-neutral-500">Choose the luster highlight for badges, focus indicators, and custom vector decorations.</p>
            </div>

            {/* Presets Grid */}
            <div className="flex flex-wrap gap-2 pt-1">
              {ACCENT_PRESETS.map((preset) => {
                const isActive = settings.accentColor.toLowerCase() === preset.hex.toLowerCase();
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() => handleAccentChange(preset.hex)}
                    className={`w-9 h-9 rounded-full border-2 cursor-pointer transition-all flex items-center justify-center hover:scale-110 relative ${
                      isActive ? "border-amber-500 scale-105 shadow-md shadow-amber-500/10" : "border-neutral-800 hover:border-neutral-600"
                    }`}
                    style={{ backgroundColor: preset.hex }}
                    title={preset.name}
                  >
                    {isActive && (
                      <Check className="w-4 h-4 text-neutral-950 stroke-[3.5] drop-shadow-sm bg-white/40 p-0.5 rounded-full" />
                    )}
                  </button>
                );
              })}

              {/* Native HTML Color Input to give the user absolute choice */}
              <div className="relative w-9 h-9 rounded-full border border-neutral-800 overflow-hidden hover:scale-110 transition-all flex items-center justify-center bg-neutral-950">
                <input
                  type="color"
                  value={settings.accentColor}
                  onChange={(e) => handleAccentChange(e.target.value)}
                  className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                  title="Custom Color Selector"
                />
                <Palette className="w-4 h-4 text-neutral-400 pointer-events-none" />
              </div>
            </div>

            <div className="text-[11px] font-mono text-amber-500/90 font-semibold flex items-center gap-1.5 bg-neutral-950/60 p-2.5 rounded-lg border border-neutral-850">
              <span className="w-3.5 h-3.5 rounded-full inline-block border border-neutral-800" style={{ backgroundColor: settings.accentColor }} />
              <span>Showroom Hex: {settings.accentColor.toUpperCase()}</span>
            </div>
          </div>

          {/* Column 2: Exotic Wood Grain Selector */}
          <div className="space-y-4">
            <div className="space-y-1">
              <span className="text-xs font-mono tracking-widest text-neutral-400 uppercase font-bold block">
                Exotic Wood Grain Pattern
              </span>
              <p className="text-[11px] text-neutral-500">Pick a specific exotic timber layout to overlay, independently of the overall showroom theme.</p>
            </div>

            <select
              value={settings.woodGrainPattern || "inherit"}
              onChange={(e) => {
                onUpdateSettings({
                  ...settings,
                  woodGrainPattern: e.target.value
                });
              }}
              className="w-full bg-neutral-950 text-neutral-200 border border-neutral-800 rounded-xl p-3 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500/30 transition-all cursor-pointer"
            >
              <option value="inherit">Inherit Theme Default</option>
              <option value="concert-ebony">Concert Ebony (Glossy Polish)</option>
              <option value="rosewood">Exotic Rosewood (Wavy Ribbons)</option>
              <option value="walnut">American Walnut (Marble Swirls)</option>
              <option value="macassar">Macassar Ebony (Ink Stripes)</option>
              <option value="bubinga">African Bubinga (Curly Bubbles)</option>
              <option value="koa">Hawaiian Koa (Chatoyant Flame)</option>
              <option value="cherry">American Cherry (Smooth Luster)</option>
              <option value="birdseye">Birdseye Maple (Swirling Eyes)</option>
              <option value="satin-maple">Satin Maple (Beige Satin)</option>
              <option value="mahogany">Cuban Mahogany (Antiqued Grains)</option>
              <option value="claro-walnut">Claro Walnut (Chocolate Marble)</option>
              <option value="olive-ash">Olive Ash (Organic Sage Bands)</option>
              <option value="santos-rosewood">Santos Rosewood (Espresso Lines)</option>
            </select>
          </div>

          {/* Column 3: Wood Grain Intensity */}
          <div className="space-y-4">
            <div className="space-y-1">
              <span className="text-xs font-mono tracking-widest text-neutral-400 uppercase font-bold block">
                Wood Grain Intensity
              </span>
              <p className="text-[11px] text-neutral-500">Control the opacity and visibility of procedural vector wood grain patterns.</p>
            </div>

            <div className="space-y-2">
              <input
                type="range"
                min="0.02"
                max="0.60"
                step="0.01"
                value={settings.woodGrainOpacity !== undefined ? settings.woodGrainOpacity : 0.22}
                onChange={(e) => {
                  onUpdateSettings({
                    ...settings,
                    woodGrainOpacity: parseFloat(e.target.value)
                  });
                }}
                className="w-full accent-amber-500 h-1.5 bg-neutral-950 rounded-lg cursor-pointer appearance-none border border-neutral-800"
              />
              <div className="flex justify-between items-center text-[10px] text-neutral-500 font-mono">
                <span>2% (Minimal)</span>
                <span className="font-bold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                  {Math.round((settings.woodGrainOpacity !== undefined ? settings.woodGrainOpacity : 0.22) * 100)}% Intensity
                </span>
                <span>60% (Max Luster)</span>
              </div>
            </div>
          </div>

          {/* Column 4: Frosted Glass Opacity */}
          <div className="space-y-4">
            <div className="space-y-1">
              <span className="text-xs font-mono tracking-widest text-neutral-400 uppercase font-bold block">
                Frosted Glass Opacity
              </span>
              <p className="text-[11px] text-neutral-500">Adjust the opacity of frosted glass surfaces (--bg-card-glass).</p>
            </div>

            <div className="space-y-2">
              <input
                type="range"
                min="0.10"
                max="0.95"
                step="0.01"
                value={settings.cardOpacity !== undefined ? settings.cardOpacity : 0.60}
                onChange={(e) => {
                  onUpdateSettings({
                    ...settings,
                    cardOpacity: parseFloat(e.target.value)
                  });
                }}
                className="w-full accent-amber-500 h-1.5 bg-neutral-950 rounded-lg cursor-pointer appearance-none border border-neutral-800"
              />
              <div className="flex justify-between items-center text-[10px] text-neutral-500 font-mono">
                <span>10% (Sheer)</span>
                <span className="font-bold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                  {Math.round((settings.cardOpacity !== undefined ? settings.cardOpacity : 0.60) * 100)}% Opacity
                </span>
                <span>95% (Dense)</span>
              </div>
            </div>
          </div>
        </div>
      </CollapsibleSection>

      {/* 3. Customize Fields Section */}
      <CollapsibleSection
        icon={<Wrench className="w-5 h-5 stroke-[1.5]" />}
        title="Customize Form Fields"
        subtitle="Toggle optional input fields on the piano entry form to streamline your log creation. Required core fields remain locked."
        isOpen={openSections.fields}
        onToggle={() => toggleSection("fields")}
        badge={
          <span className="text-[10px] font-mono bg-neutral-900 text-neutral-400 px-2 py-0.5 rounded border border-neutral-800 font-semibold">
            14 Custom Controls
          </span>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Tuner Logs (OFF by default) */}
          <div className="p-4 bg-neutral-950/70 border border-amber-500/30 rounded-xl space-y-3 flex flex-col justify-between shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5" />
                  <span>Tuner Logs</span>
                </div>
                <p className="text-[10px] text-neutral-400 leading-normal">
                  Adds "I have tuned this piano" checkbox and tuning date log history.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCustomizationChange("enableTunerLogs", !customFields.enableTunerLogs)}
                className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  customFields.enableTunerLogs ? "bg-amber-600" : "bg-neutral-800"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-neutral-950 shadow ring-0 transition duration-200 ease-in-out ${
                    customFields.enableTunerLogs ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
            <div className="flex items-center justify-between text-[9px] font-mono border-t border-neutral-850 pt-2 text-amber-500/80">
              <span>SWITCH STATUS</span>
              <span className="font-bold uppercase bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">
                {customFields.enableTunerLogs ? "ON" : "OFF (DEFAULT)"}
              </span>
            </div>
          </div>

          {/* Discovery Map Location Plotter */}
          <div className="p-4 bg-neutral-950/60 border border-neutral-800 rounded-xl space-y-3 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-bold text-neutral-200">Discovery Map Geotagging</div>
                <p className="text-[10px] text-neutral-400 leading-normal">
                  Map coordinate plotter and pin location picker.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCustomizationChange("showMapLocation", !customFields.showMapLocation)}
                className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  customFields.showMapLocation ? "bg-amber-600" : "bg-neutral-800"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-neutral-950 shadow ring-0 transition duration-200 ease-in-out ${
                    customFields.showMapLocation ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
            <div className="text-[9px] font-mono text-neutral-500 border-t border-neutral-850 pt-2 flex justify-between">
              <span>FIELD OPTION</span>
              <span className={customFields.showMapLocation ? "text-emerald-400 font-bold" : "text-neutral-500"}>
                {customFields.showMapLocation ? "VISIBLE" : "HIDDEN"}
              </span>
            </div>
          </div>

          {/* Personal Rating */}
          <div className="p-4 bg-neutral-950/60 border border-neutral-800 rounded-xl space-y-3 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-bold text-neutral-200">Personal Rating Slider</div>
                <p className="text-[10px] text-neutral-400 leading-normal">
                  1-10 curator score evaluation slider.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCustomizationChange("showRating", !customFields.showRating)}
                className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  customFields.showRating ? "bg-amber-600" : "bg-neutral-800"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-neutral-950 shadow ring-0 transition duration-200 ease-in-out ${
                    customFields.showRating ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
            <div className="text-[9px] font-mono text-neutral-500 border-t border-neutral-850 pt-2 flex justify-between">
              <span>FIELD OPTION</span>
              <span className={customFields.showRating ? "text-emerald-400 font-bold" : "text-neutral-500"}>
                {customFields.showRating ? "VISIBLE" : "HIDDEN"}
              </span>
            </div>
          </div>

          {/* Serial Number */}
          <div className="p-4 bg-neutral-950/60 border border-neutral-800 rounded-xl space-y-3 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-bold text-neutral-200">Serial Number</div>
                <p className="text-[10px] text-neutral-400 leading-normal">
                  Serial number identifier text input.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCustomizationChange("showSerialNumber", !customFields.showSerialNumber)}
                className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  customFields.showSerialNumber ? "bg-amber-600" : "bg-neutral-800"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-neutral-950 shadow ring-0 transition duration-200 ease-in-out ${
                    customFields.showSerialNumber ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
            <div className="text-[9px] font-mono text-neutral-500 border-t border-neutral-850 pt-2 flex justify-between">
              <span>FIELD OPTION</span>
              <span className={customFields.showSerialNumber ? "text-emerald-400 font-bold" : "text-neutral-500"}>
                {customFields.showSerialNumber ? "VISIBLE" : "HIDDEN"}
              </span>
            </div>
          </div>

          {/* Year Built */}
          <div className="p-4 bg-neutral-950/60 border border-neutral-800 rounded-xl space-y-3 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-bold text-neutral-200">Manufacturing Year</div>
                <p className="text-[10px] text-neutral-400 leading-normal">
                  Year of build or manufacture.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCustomizationChange("showYearBuilt", !customFields.showYearBuilt)}
                className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  customFields.showYearBuilt ? "bg-amber-600" : "bg-neutral-800"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-neutral-950 shadow ring-0 transition duration-200 ease-in-out ${
                    customFields.showYearBuilt ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
            <div className="text-[9px] font-mono text-neutral-500 border-t border-neutral-850 pt-2 flex justify-between">
              <span>FIELD OPTION</span>
              <span className={customFields.showYearBuilt ? "text-emerald-400 font-bold" : "text-neutral-500"}>
                {customFields.showYearBuilt ? "VISIBLE" : "HIDDEN"}
              </span>
            </div>
          </div>

          {/* Size & Dimensions */}
          <div className="p-4 bg-neutral-950/60 border border-neutral-800 rounded-xl space-y-3 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-bold text-neutral-200">Dimensions & Size</div>
                <p className="text-[10px] text-neutral-400 leading-normal">
                  Physical height or grand length specs.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCustomizationChange("showDimensionsSize", !customFields.showDimensionsSize)}
                className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  customFields.showDimensionsSize ? "bg-amber-600" : "bg-neutral-800"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-neutral-950 shadow ring-0 transition duration-200 ease-in-out ${
                    customFields.showDimensionsSize ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
            <div className="text-[9px] font-mono text-neutral-500 border-t border-neutral-850 pt-2 flex justify-between">
              <span>FIELD OPTION</span>
              <span className={customFields.showDimensionsSize ? "text-emerald-400 font-bold" : "text-neutral-500"}>
                {customFields.showDimensionsSize ? "VISIBLE" : "HIDDEN"}
              </span>
            </div>
          </div>

          {/* Finish & Color */}
          <div className="p-4 bg-neutral-950/60 border border-neutral-800 rounded-xl space-y-3 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-bold text-neutral-200">Finish Shell & Color</div>
                <p className="text-[10px] text-neutral-400 leading-normal">
                  Wood veneer and cabinet polish selection.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCustomizationChange("showFinishColor", !customFields.showFinishColor)}
                className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  customFields.showFinishColor ? "bg-amber-600" : "bg-neutral-800"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-neutral-950 shadow ring-0 transition duration-200 ease-in-out ${
                    customFields.showFinishColor ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
            <div className="text-[9px] font-mono text-neutral-500 border-t border-neutral-850 pt-2 flex justify-between">
              <span>FIELD OPTION</span>
              <span className={customFields.showFinishColor ? "text-emerald-400 font-bold" : "text-neutral-500"}>
                {customFields.showFinishColor ? "VISIBLE" : "HIDDEN"}
              </span>
            </div>
          </div>

          {/* Keys & Pedals */}
          <div className="p-4 bg-neutral-950/60 border border-neutral-800 rounded-xl space-y-3 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-bold text-neutral-200">Keys & Pedals Count</div>
                <p className="text-[10px] text-neutral-400 leading-normal">
                  Keyboard key count and pedal count inputs.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCustomizationChange("showKeysPedals", !customFields.showKeysPedals)}
                className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  customFields.showKeysPedals ? "bg-amber-600" : "bg-neutral-800"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-neutral-950 shadow ring-0 transition duration-200 ease-in-out ${
                    customFields.showKeysPedals ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
            <div className="text-[9px] font-mono text-neutral-500 border-t border-neutral-850 pt-2 flex justify-between">
              <span>FIELD OPTION</span>
              <span className={customFields.showKeysPedals ? "text-emerald-400 font-bold" : "text-neutral-500"}>
                {customFields.showKeysPedals ? "VISIBLE" : "HIDDEN"}
              </span>
            </div>
          </div>

          {/* Condition */}
          <div className="p-4 bg-neutral-950/60 border border-neutral-800 rounded-xl space-y-3 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-bold text-neutral-200">Condition Rating</div>
                <p className="text-[10px] text-neutral-400 leading-normal">
                  Action playability & cabinet condition options.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCustomizationChange("showCondition", !customFields.showCondition)}
                className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  customFields.showCondition ? "bg-amber-600" : "bg-neutral-800"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-neutral-950 shadow ring-0 transition duration-200 ease-in-out ${
                    customFields.showCondition ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
            <div className="text-[9px] font-mono text-neutral-500 border-t border-neutral-850 pt-2 flex justify-between">
              <span>FIELD OPTION</span>
              <span className={customFields.showCondition ? "text-emerald-400 font-bold" : "text-neutral-500"}>
                {customFields.showCondition ? "VISIBLE" : "HIDDEN"}
              </span>
            </div>
          </div>

          {/* Seen & Played Checkboxes */}
          <div className="p-4 bg-neutral-950/60 border border-neutral-800 rounded-xl space-y-3 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-bold text-neutral-200">Seen & Played Checkboxes</div>
                <p className="text-[10px] text-neutral-400 leading-normal">
                  "I have Seen" and "I have Played" checkboxes & dates.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCustomizationChange("showSeenPlayedDates", !customFields.showSeenPlayedDates)}
                className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  customFields.showSeenPlayedDates ? "bg-amber-600" : "bg-neutral-800"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-neutral-950 shadow ring-0 transition duration-200 ease-in-out ${
                    customFields.showSeenPlayedDates ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
            <div className="text-[9px] font-mono text-neutral-500 border-t border-neutral-850 pt-2 flex justify-between">
              <span>FIELD OPTION</span>
              <span className={customFields.showSeenPlayedDates ? "text-emerald-400 font-bold" : "text-neutral-500"}>
                {customFields.showSeenPlayedDates ? "VISIBLE" : "HIDDEN"}
              </span>
            </div>
          </div>

          {/* Favorite Toggle */}
          <div className="p-4 bg-neutral-950/60 border border-neutral-800 rounded-xl space-y-3 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-bold text-neutral-200">Favorite Toggle</div>
                <p className="text-[10px] text-neutral-400 leading-normal">
                  "Mark as Collection Favorite" star button.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCustomizationChange("showFavoriteToggle", !customFields.showFavoriteToggle)}
                className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  customFields.showFavoriteToggle ? "bg-amber-600" : "bg-neutral-800"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-neutral-950 shadow ring-0 transition duration-200 ease-in-out ${
                    customFields.showFavoriteToggle ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
            <div className="text-[9px] font-mono text-neutral-500 border-t border-neutral-850 pt-2 flex justify-between">
              <span>FIELD OPTION</span>
              <span className={customFields.showFavoriteToggle ? "text-emerald-400 font-bold" : "text-neutral-500"}>
                {customFields.showFavoriteToggle ? "VISIBLE" : "HIDDEN"}
              </span>
            </div>
          </div>

          {/* Notes & Tags */}
          <div className="p-4 bg-neutral-950/60 border border-neutral-800 rounded-xl space-y-3 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-bold text-neutral-200">Notes & Exhibition Tags</div>
                <p className="text-[10px] text-neutral-400 leading-normal">
                  Description textarea and custom tags input.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCustomizationChange("showNotesTags", !customFields.showNotesTags)}
                className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  customFields.showNotesTags ? "bg-amber-600" : "bg-neutral-800"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-neutral-950 shadow ring-0 transition duration-200 ease-in-out ${
                    customFields.showNotesTags ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
            <div className="text-[9px] font-mono text-neutral-500 border-t border-neutral-850 pt-2 flex justify-between">
              <span>FIELD OPTION</span>
              <span className={customFields.showNotesTags ? "text-emerald-400 font-bold" : "text-neutral-500"}>
                {customFields.showNotesTags ? "VISIBLE" : "HIDDEN"}
              </span>
            </div>
          </div>

          {/* Photo Attachments */}
          <div className="p-4 bg-neutral-950/60 border border-neutral-800 rounded-xl space-y-3 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-bold text-neutral-200">Photo Attachments</div>
                <p className="text-[10px] text-neutral-400 leading-normal">
                  Image upload dropzone and photo gallery.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCustomizationChange("showPhotos", !customFields.showPhotos)}
                className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  customFields.showPhotos ? "bg-amber-600" : "bg-neutral-800"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-neutral-950 shadow ring-0 transition duration-200 ease-in-out ${
                    customFields.showPhotos ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
            <div className="text-[9px] font-mono text-neutral-500 border-t border-neutral-850 pt-2 flex justify-between">
              <span>FIELD OPTION</span>
              <span className={customFields.showPhotos ? "text-emerald-400 font-bold" : "text-neutral-500"}>
                {customFields.showPhotos ? "VISIBLE" : "HIDDEN"}
              </span>
            </div>
          </div>
        </div>
      </CollapsibleSection>

      {/* 4. Data Management Card */}
      <CollapsibleSection
        icon={<Database className="w-5 h-5 stroke-[1.5]" />}
        title="Library Ledger Sync"
        subtitle="Import or backup your custom collections."
        isOpen={openSections.dataSync}
        onToggle={() => toggleSection("dataSync")}
        badge={
          <span className="text-[10px] font-mono bg-neutral-900 text-neutral-400 px-2 py-0.5 rounded border border-neutral-800 font-semibold">
            {pianos.length} Specimen
          </span>
        }
      >
        <div className="space-y-6">
          {/* Export tools */}
          <div className="space-y-3">
            <label className="text-xs font-semibold uppercase tracking-wider text-neutral-400">Export Library</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                onClick={exportJSON}
                disabled={pianos.length === 0}
                className="flex items-center justify-center gap-2 bg-neutral-950 border border-neutral-800 hover:border-neutral-700 disabled:opacity-40 disabled:pointer-events-none p-3.5 rounded-xl text-xs font-bold text-neutral-200 transition-all hover:text-amber-500 cursor-pointer shadow-sm active:scale-98"
              >
                <Download className="w-4 h-4 text-amber-500" />
                <span>Export JSON (Full Backup)</span>
              </button>
              <button
                onClick={exportCSV}
                disabled={pianos.length === 0}
                className="flex items-center justify-center gap-2 bg-neutral-950 border border-neutral-800 hover:border-neutral-700 disabled:opacity-40 disabled:pointer-events-none p-3.5 rounded-xl text-xs font-bold text-neutral-200 transition-all hover:text-amber-500 cursor-pointer shadow-sm active:scale-98"
              >
                <Download className="w-4 h-4 text-amber-500" />
                <span>Export CSV (Spreadsheet)</span>
              </button>
            </div>
          </div>

          {/* Import tools */}
          <div className="space-y-3">
            <label className="text-xs font-semibold uppercase tracking-wider text-neutral-400">Import Archives</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="file"
                ref={jsonInputRef}
                accept=".json"
                onChange={handleJSONImport}
                className="hidden"
              />
              <input
                type="file"
                ref={csvInputRef}
                accept=".csv"
                onChange={handleCSVImport}
                className="hidden"
              />
              <button
                onClick={() => jsonInputRef.current?.click()}
                className="flex items-center justify-center gap-2 bg-neutral-950 border border-neutral-800 hover:border-neutral-700 p-3.5 rounded-xl text-xs font-bold text-neutral-200 transition-all hover:text-amber-500 cursor-pointer shadow-sm active:scale-98"
              >
                <Upload className="w-4 h-4 text-amber-500" />
                <span>Import JSON</span>
              </button>
              <button
                onClick={() => csvInputRef.current?.click()}
                className="flex items-center justify-center gap-2 bg-neutral-950 border border-neutral-800 hover:border-neutral-700 p-3.5 rounded-xl text-xs font-bold text-neutral-200 transition-all hover:text-amber-500 cursor-pointer shadow-sm active:scale-98"
              >
                <Upload className="w-4 h-4 text-amber-500" />
                <span>Import CSV</span>
              </button>
            </div>
            <p className="text-[10px] text-neutral-400 leading-relaxed italic pt-1">
              * Appending imported data will not delete existing items. Overwriting operates based on unique record IDs if a match of brand, model, and serial number is detected.
            </p>
          </div>
        </div>
      </CollapsibleSection>

      {/* 5. System Ledger & Updates */}
      <CollapsibleSection
        icon={<History className="w-5 h-5 stroke-[1.5]" />}
        title="Curator's History"
        subtitle="Track development records, patches, and version updates."
        isOpen={openSections.history}
        onToggle={() => toggleSection("history")}
        badge={
          <span className="text-[10px] font-mono bg-amber-600/15 text-amber-500 px-2 py-0.5 rounded border border-amber-500/25 font-semibold">
            v1.15.13
          </span>
        }
      >
        <div className="space-y-5">
          <div className="space-y-3.5 bg-neutral-950/40 p-4.5 rounded-xl border border-neutral-800/50">
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-neutral-200 flex items-center gap-1.5">
                <span>Showroom Changelog</span>
                <span className="text-[9px] font-mono bg-amber-600/15 text-amber-500 px-1.5 py-0.5 rounded border border-amber-500/25">v1.15.13</span>
              </h4>
              <p className="text-xs text-neutral-400 leading-relaxed">
                Review complete application histories, offline improvements, and new dynamic structural layouts.
              </p>
            </div>
            <button
              onClick={onNavigateToPatchNotes}
              className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 text-neutral-950 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-amber-600/10 active:scale-95 duration-150 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
            >
              <History className="w-4 h-4 stroke-[2]" />
              <span>Open Curator's Ledger</span>
            </button>
          </div>

          <div className="border-t border-neutral-800 pt-4">
            <div className="flex items-center gap-2 text-[10px] text-neutral-400 font-mono">
              <Activity className="w-3.5 h-3.5 text-emerald-500" />
              <span>SYSTEM CONNECTION: SECURED CLOUD DATABASE</span>
            </div>
          </div>
        </div>
      </CollapsibleSection>

      {/* 6. Cautionary Actions Section */}
      <CollapsibleSection
        icon={<AlertTriangle className="w-5 h-5 stroke-[1.5]" />}
        title="Cautionary Curator Controls"
        subtitle="Irreversible catalog database changes and seed operations."
        isOpen={openSections.caution}
        onToggle={() => toggleSection("caution")}
        variant="danger"
        badge={
          <span className="text-[10px] font-mono bg-red-950/40 text-red-400 px-2 py-0.5 rounded border border-red-800/40 font-semibold">
            Irreversible Tools
          </span>
        }
      >
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-bold text-neutral-200">Reseed Starter Museum Exhibits</div>
              <p className="text-xs text-neutral-400">Resets the database and populates with initial world-class historic piano specimens.</p>
            </div>
            <button
              onClick={handleReSeed}
              className="px-4 py-2.5 bg-neutral-950 border border-neutral-800 hover:border-amber-500/60 hover:text-amber-500 text-xs font-bold rounded-xl text-neutral-300 transition-all flex items-center gap-2 cursor-pointer shadow-sm focus:outline-none active:scale-95"
            >
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>Reseed Masterworks</span>
            </button>
          </div>

          <hr className="border-neutral-800/60" />

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-bold text-neutral-200">Deconstruct All Database Specimen Records</div>
              <p className="text-xs text-neutral-400 text-red-400/90">Wipe the locally cached catalog. This deletes all custom pianos, logs, and photos irreversibly.</p>
            </div>

            <div className="self-start">
              {confirmDeleteStep === 0 && (
                <button
                  onClick={() => setConfirmDeleteStep(1)}
                  className="px-4 py-2.5 bg-red-950/15 hover:bg-red-950/30 border border-red-600/30 hover:border-red-600 text-xs font-bold rounded-xl text-red-400 transition-all flex items-center gap-1.5 cursor-pointer shadow-sm focus:outline-none active:scale-95"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Wipe Museum Catalog</span>
                </button>
              )}

              {confirmDeleteStep === 1 && (
                <div className="flex flex-col gap-2 items-end">
                  <span className="text-xs font-semibold text-red-400 animate-pulse">Confirm wipe? All images will be lost!</span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setConfirmDeleteStep(0)}
                      className="px-3 py-1.5 bg-neutral-950 border border-neutral-800 text-xs font-medium rounded-lg text-neutral-400 hover:text-neutral-200 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => setConfirmDeleteStep(2)}
                      className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-xs font-bold rounded-lg text-neutral-950 hover:shadow-md transition-all active:scale-95"
                    >
                      Confirm Wipe
                    </button>
                  </div>
                </div>
              )}

              {confirmDeleteStep === 2 && (
                <div className="flex flex-col gap-2 items-end">
                  <span className="text-xs font-bold text-red-500 animate-pulse">FINAL CONGREGATION: Are you absolutely certain?</span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setConfirmDeleteStep(0)}
                      className="px-3 py-1.5 bg-neutral-950 border border-neutral-800 text-xs font-medium rounded-lg text-neutral-400 hover:text-neutral-200 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleWipeDatabase}
                      className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-xs font-bold rounded-lg text-neutral-950 hover:shadow-md transition-all active:scale-95"
                    >
                      Wipe Database Now
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </CollapsibleSection>
    </div>
  );
}
