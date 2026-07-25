/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from "react";
import { Piano, Achievement, AppSettings } from "./types";
import { getThemeById, applyThemeSemanticTokens } from "./themes";
import WoodAccent from "./components/WoodAccent";
import pianoIcon from "./piano_icon.jpg";

const APP_VERSION = "1.15.13";
import { getPianos, savePiano, deletePiano, checkAndSeedDatabase } from "./db";
import { checkAchievements } from "./achievements";

// Import Custom Modular Components
import Home from "./components/Home";
import PianoList from "./components/PianoList";
import PianoDetail from "./components/PianoDetail";
import PianoForm from "./components/PianoForm";
import Statistics from "./components/Statistics";
import AchievementsGrid from "./components/AchievementsGrid";
import Settings from "./components/Settings";
import SyncScreen from "./components/SyncScreen";
import PatchNotes from "./components/PatchNotes";
import PianoDiscoveryMap from "./components/PianoDiscoveryMap";
import CommunityMap from "./components/CommunityMap";
import PianoRefDatabase from "./components/PianoRefDatabase";
import TuningLogPage from "./components/TuningLogPage";

// Import Lucide Icons
import { 
  Music, 
  Home as HomeIcon, 
  BookOpen, 
  BarChart3, 
  Award, 
  Settings as SettingsIcon,
  Download,
  X,
  Sparkles,
  ArrowRight,
  Plus,
  Cloud,
  MapPin,
  Coins
} from "lucide-react";

const DEFAULT_SETTINGS: AppSettings = {
  theme: "dark",
  accentColor: "#D4AF37", // Steinway Gold
  animations: true,
  premiumThemeId: "concert-ebony",
  cardOpacity: 0.60,
  woodGrainOpacity: 0.22
};

export default function App() {
  const [splashState, setSplashState] = useState<"splash" | "zoomed" | "fadeout" | "dashboard">("splash");
  const [activeTab, setActiveTab] = useState<"home" | "list" | "stats" | "achievements" | "settings" | "add" | "detail" | "edit" | "sync" | "patchNotes" | "map" | "reference_db">("home");
  const [isMapFullScreen, setIsMapFullScreen] = useState(false);
  const [mapMode, setMapMode] = useState<"personal" | "community">("personal");

  useEffect(() => {
    // Stage 1: Display starting screen, then trigger zoom fill
    const timer1 = setTimeout(() => {
      setSplashState("zoomed");
    }, 1800);

    // Stage 2: Zoom animation finishes, trigger fade out of the entire overlay
    const timer2 = setTimeout(() => {
      setSplashState("fadeout");
    }, 3000);

    // Stage 3: Fade out completes, unmount splash overlay entirely
    const timer3 = setTimeout(() => {
      setSplashState("dashboard");
    }, 4000);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
    };
  }, []);
  const [pianos, setPianos] = useState<Piano[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [settings, setSettings] = useState<AppSettings>(() => {
    const savedSettings = localStorage.getItem("piano_settings_v1");
    if (savedSettings) {
      try {
        return JSON.parse(savedSettings);
      } catch (e) {
        console.error("Failed to parse settings", e);
      }
    }
    return DEFAULT_SETTINGS;
  });
  
  // Active Navigation Selectors
  const [selectedPiano, setSelectedPiano] = useState<Piano | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [initialFavoriteFilter, setInitialFavoriteFilter] = useState(false);
  const [prefilledCoords, setPrefilledCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [prefilledPianoData, setPrefilledPianoData] = useState<{ brand: string; model: string; size: string; type: string } | null>(null);

  const handleAddNewPianoAtCoords = (lat: number, lng: number) => {
    setPrefilledPianoData(null);
    setPrefilledCoords({ lat, lng });
    setActiveTab("add");
  };

  // Toast Celebrations for unlocked achievements
  const [unlockedToast, setUnlockedToast] = useState<Achievement | null>(null);

  // PWA Install Prompt State
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<any>(null);
  const [showInstallBanner, setShowInstallBanner] = useState(false);
  const [online, setOnline] = useState<boolean>(typeof navigator !== "undefined" ? navigator.onLine : true);

  // Connection Listener for Offline Banner
  useEffect(() => {
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // 1. Initial Launch: Load Database, Achievements, and Settings
  useEffect(() => {
    // Load data
    loadCollection();

    // Listen for PWA installation trigger
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      setDeferredInstallPrompt(e);
      setShowInstallBanner(true);
    });
  }, []);

  // 2. React to Setting changes (Theme, Accent Color, Animations)
  useEffect(() => {
    // Save to local storage
    localStorage.setItem("piano_settings_v1", JSON.stringify(settings));

    // Dynamic Premium Theme Resolution
    const activeThemeId = settings.premiumThemeId || (settings.theme === "light" ? "cherry" : "concert-ebony");
    const activeTheme = getThemeById(activeThemeId);
    const root = document.documentElement;

    if (activeTheme.type === "light") {
      root.classList.add("light");
    } else {
      root.classList.remove("light");
    }

    // Dynamically apply all semantic design tokens & relative luminance contrast corrections
    applyThemeSemanticTokens(settings);

    // Animation classes
    if (!settings.animations) {
      root.classList.add("no-animations");
    } else {
      root.classList.remove("no-animations");
    }
  }, [settings]);

  // Load database and evaluate milestones
  const loadCollection = async () => {
    try {
      const dbPianos = await checkAndSeedDatabase();
      setPianos(dbPianos);
      
      // Compute milestones
      const { unlockedList } = checkAchievements(dbPianos);
      setAchievements(unlockedList);
    } catch (e) {
      console.error("Failed to read database", e);
    }
  };

  // Save Piano (Create / Edit)
  const handleSavePiano = async (piano: Piano) => {
    try {
      // Keep copy of old achievements for comparison
      const oldAchievements = [...achievements];

      // Save to IndexedDB
      await savePiano(piano);
      
      // Refresh local list
      const dbPianos = await getPianos();
      setPianos(dbPianos);

      // Check achievements
      const { unlockedList, newlyUnlocked } = checkAchievements(dbPianos);
      setAchievements(unlockedList);

      // Trigger achievement toast if newly unlocked
      if (newlyUnlocked.length > 0) {
        setUnlockedToast(newlyUnlocked[0]);
        // Auto dismiss after 4 seconds
        setTimeout(() => {
          setUnlockedToast(null);
        }, 5000);
      }

      // Navigate back to the list or detail
      setPrefilledCoords(null);
      if (activeTab === "edit") {
        setSelectedPiano(piano);
        setActiveTab("detail");
      } else {
        setActiveTab("list");
      }
    } catch (e) {
      console.error("Failed to save record", e);
    }
  };

  // Update Piano locally without navigating away (e.g., photo sync)
  const handleUpdatePianoLocally = async (updatedPiano: Piano) => {
    try {
      await savePiano(updatedPiano, true);
      const dbPianos = await getPianos();
      setPianos(dbPianos);
      setSelectedPiano(updatedPiano);
    } catch (e) {
      console.error("Failed to update piano locally", e);
    }
  };

  // Delete Piano
  const handleDeletePiano = async (id: string) => {
    try {
      await deletePiano(id);
      setSelectedPiano(null);
      await loadCollection();
      setActiveTab("list");
    } catch (e) {
      console.error("Failed to delete record", e);
    }
  };

  // Handle Select from grid list
  const handleSelectPiano = (piano: Piano) => {
    setSelectedPiano(piano);
    setActiveTab("detail");
  };

  // Select piano and edit
  const handleEditPianoTrigger = (piano: Piano) => {
    setSelectedPiano(piano);
    setActiveTab("edit");
  };

  // Handle navbar search triggers
  const handleSearchQueryChange = (query: string) => {
    setSearchQuery(query);
  };

  // Trigger PWA Installation
  const handleInstallPWA = async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    console.log(`User response to installation: ${outcome}`);
    setDeferredInstallPrompt(null);
    setShowInstallBanner(false);
  };

  return (
    <div 
      className="fixed inset-0 w-full flex flex-col justify-between transition-colors duration-300 overflow-hidden"
      style={{ backgroundColor: "var(--bg-app)", color: "var(--text-primary)" }}
    >
      {/* Global premium wood grain backdrop */}
      <WoodAccent 
        themeId={settings.premiumThemeId || (settings.theme === "light" ? "cherry" : "concert-ebony")} 
        woodGrainOpacity={settings.woodGrainOpacity !== undefined ? settings.woodGrainOpacity : 0.22} 
        patternOverride={settings.woodGrainPattern}
        accentColorOverride={settings.accentColor}
        className="absolute inset-0 pointer-events-none z-0" 
      />
      
      {/* Top Museum Header Frame */}
      {!(activeTab === "map" && isMapFullScreen) && (
        <header className="sticky top-0 z-30 bg-neutral-950/80 backdrop-blur-md border-b border-neutral-900 px-4 md:px-8 py-4 flex items-center justify-between overflow-hidden">
          <WoodAccent 
            themeId={settings.premiumThemeId || "concert-ebony"} 
            woodGrainOpacity={settings.woodGrainOpacity !== undefined ? settings.woodGrainOpacity : 0.22} 
            patternOverride={settings.woodGrainPattern}
            accentColorOverride={settings.accentColor}
            className="absolute inset-0 z-0" 
          />
          
          <button 
            type="button"
            onClick={() => { setSelectedPiano(null); setInitialFavoriteFilter(false); setActiveTab("home"); }}
            className="relative z-10 flex items-center text-left gap-2.5 cursor-pointer select-none group focus:outline-none focus:ring-2 focus:ring-amber-500/30 rounded-xl p-1 -m-1"
          >
            <div className="w-10 h-10 bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden flex items-center justify-center shadow-md group-hover:scale-105 transition-all">
              <img 
                src={pianoIcon} 
                alt="PianoVault Icon" 
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="space-y-0.5">
              <span className="font-serif text-lg font-bold tracking-wider text-neutral-100 block leading-none">
                PianoVault
              </span>
              <span className="text-[9px] font-mono tracking-widest text-neutral-500 uppercase block">
                Museum Archive Indexer
              </span>
              <span className="text-[9px] font-mono text-amber-500/80 block leading-none font-semibold mt-0.5">
                v{APP_VERSION}
              </span>
            </div>
          </button>

          {/* Mini stats count */}
          <div className="relative z-10 text-right">
            <div className="text-xs font-mono font-bold text-neutral-200">{pianos.length} Specimen</div>
            <div className="text-[9px] font-mono text-neutral-500 uppercase tracking-wider">Indexed Locally</div>
          </div>
        </header>
      )}

      {/* Offline Status Warning Banner */}
      {!online && !(activeTab === "map" && isMapFullScreen) && (
        <div className="bg-amber-600/10 border-b border-amber-600/20 px-4 py-3 text-center text-xs text-amber-500 font-semibold flex items-center justify-center gap-2 animate-slide-down">
          <span>Offline. Changes will sync the next time you press Sync Library while connected.</span>
        </div>
      )}

      {/* PWA Installation Notification Banner */}
      {showInstallBanner && !(activeTab === "map" && isMapFullScreen) && (
        <div className="bg-amber-600 text-neutral-950 px-4 py-3 text-center text-xs flex items-center justify-between gap-4 border-b border-amber-700 animate-slide-down">
          <div className="flex items-center gap-2 font-semibold">
            <Download className="w-4 h-4" />
            <span>PianoVault is fully ready to install as an offline desktop/mobile App!</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleInstallPWA}
              className="px-3.5 py-1.5 bg-neutral-950 hover:bg-neutral-900 text-amber-500 font-bold rounded-lg text-[11px] transition-colors cursor-pointer"
            >
              Install App
            </button>
            <button
              onClick={() => setShowInstallBanner(false)}
              className="text-neutral-950 hover:text-neutral-800 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Container Stage */}
      <main className={`flex-1 ${
        activeTab === "map" && isMapFullScreen 
          ? "w-full h-full p-0 max-w-none overflow-hidden" 
          : "max-w-7xl w-full mx-auto px-4 md:px-8 py-8 overflow-y-auto"
      } relative z-10`}>
        
        {/* TAB ROUTING */}
        {activeTab === "home" && (
          <Home
            pianos={pianos}
            achievements={achievements}
            onSelectPiano={handleSelectPiano}
            activeThemeId={settings.premiumThemeId || (settings.theme === "light" ? "cherry" : "concert-ebony")}
            onNavigateToTab={(tab) => {
              if (tab === "add") {
                setSelectedPiano(null);
                setActiveTab("add");
              } else {
                setActiveTab(tab);
              }
            }}
            onSearchQueryChange={handleSearchQueryChange}
            onShowFavoritesOnly={() => {
              setInitialFavoriteFilter(true);
              setActiveTab("list");
            }}
            onNavigateToReferenceDb={() => setActiveTab("reference_db")}
          />
        )}

        {activeTab === "reference_db" && (
          <PianoRefDatabase
            onBack={() => setActiveTab("home")}
            activeThemeId={settings.premiumThemeId || (settings.theme === "light" ? "cherry" : "concert-ebony")}
            onAddToCatalog={(brand, model, size, type) => {
              setPrefilledPianoData({ brand, model, size, type });
              setPrefilledCoords(null);
              setActiveTab("add");
            }}
            pianos={pianos}
          />
        )}

         {activeTab === "list" && (
          <div key={initialFavoriteFilter ? "fav" : "all"}>
            <PianoList
              pianos={pianos}
              onSelectPiano={handleSelectPiano}
              onAddNewPiano={() => { setSelectedPiano(null); setPrefilledPianoData(null); setPrefilledCoords(null); setActiveTab("add"); }}
              initialFavoriteFilter={initialFavoriteFilter}
              onAddNewPianoAtCoords={handleAddNewPianoAtCoords}
              onOpenTuningLog={(p) => {
                setSelectedPiano(p);
                setActiveTab("tuningLog");
              }}
            />
          </div>
        )}

        {activeTab === "map" && (
          <div className="flex flex-col h-full">
            {!(isMapFullScreen && mapMode === "personal") && (
              <div className="flex gap-2 px-1 pb-3 shrink-0">
                <button
                  onClick={() => setMapMode("personal")}
                  className={`flex-1 text-xs font-bold py-2.5 rounded-xl border transition-all cursor-pointer ${
                    mapMode === "personal"
                      ? "bg-amber-500 text-neutral-950 border-amber-500"
                      : "bg-neutral-900 text-neutral-400 border-neutral-800 hover:border-neutral-700"
                  }`}
                >
                  My Pianos
                </button>
                <button
                  onClick={() => setMapMode("community")}
                  className={`flex-1 text-xs font-bold py-2.5 rounded-xl border transition-all cursor-pointer ${
                    mapMode === "community"
                      ? "bg-amber-500 text-neutral-950 border-amber-500"
                      : "bg-neutral-900 text-neutral-400 border-neutral-800 hover:border-neutral-700"
                  }`}
                >
                  Community Map
                </button>
              </div>
            )}

            {mapMode === "personal" ? (
              <PianoDiscoveryMap
                pianos={pianos}
                onSelectPiano={handleSelectPiano}
                onAddNewPianoAtCoords={handleAddNewPianoAtCoords}
                interactiveMode={false}
                initialSelectedPianoId={selectedPiano?.id}
                isFullScreen={isMapFullScreen}
                onFullScreenChange={setIsMapFullScreen}
              />
            ) : (
              <CommunityMap />
            )}
          </div>
        )}

        {activeTab === "stats" && (
          <Statistics 
            pianos={pianos} 
            onEditPiano={handleEditPianoTrigger}
            onSelectPiano={handleSelectPiano}
          />
        )}

        {activeTab === "achievements" && (
          <AchievementsGrid 
            achievements={achievements} 
            activeThemeId={settings.premiumThemeId || (settings.theme === "light" ? "cherry" : "concert-ebony")}
          />
        )}

        {activeTab === "settings" && (
          <Settings
            settings={settings}
            onUpdateSettings={setSettings}
            onRefreshCollection={loadCollection}
            pianos={pianos}
            onNavigateToPatchNotes={() => setActiveTab("patchNotes")}
          />
        )}

        {activeTab === "patchNotes" && (
          <PatchNotes
            onBack={() => setActiveTab("settings")}
          />
        )}

        {activeTab === "sync" && (
          <SyncScreen
            onSyncComplete={loadCollection}
          />
        )}

        {activeTab === "add" && (
          <PianoForm
            settings={settings}
            onSave={async (piano) => {
              await handleSavePiano(piano);
              setPrefilledPianoData(null);
              setPrefilledCoords(null);
            }}
            onCancel={() => { 
              setPrefilledCoords(null); 
              setPrefilledPianoData(null); 
              setActiveTab("list"); 
            }}
            pianos={pianos}
            prefilledCoords={prefilledCoords}
            prefilledData={prefilledPianoData}
          />
        )}

        {activeTab === "edit" && selectedPiano && (
          <PianoForm
            settings={settings}
            pianoToEdit={selectedPiano}
            onSave={handleSavePiano}
            onCancel={() => { setPrefilledCoords(null); setPrefilledPianoData(null); setActiveTab("detail"); }}
            pianos={pianos}
          />
        )}

        {activeTab === "detail" && selectedPiano && (
          <PianoDetail
            piano={selectedPiano}
            pianos={pianos} // pass full active list for prev/next
            onEdit={handleEditPianoTrigger}
            onDelete={handleDeletePiano}
            onClose={() => setActiveTab("list")}
            onSelectPiano={setSelectedPiano}
            onUpdatePiano={handleUpdatePianoLocally}
            onViewOnMap={(p) => {
              setSelectedPiano(p);
              setActiveTab("map");
            }}
            onOpenTuningLog={(p) => {
              setSelectedPiano(p);
              setActiveTab("tuningLog");
            }}
          />
        )}

        {activeTab === "tuningLog" && selectedPiano && (
          <TuningLogPage
            piano={selectedPiano}
            onSavePiano={async (p) => {
              await handleSavePiano(p);
              setSelectedPiano(p);
            }}
            onBack={() => setActiveTab("list")}
          />
        )}
      </main>

      {/* Floating Action Button for easy addition from anywhere */}
      {activeTab !== "add" && activeTab !== "edit" && !(activeTab === "map" && isMapFullScreen) && (
        <button
          onClick={() => { setSelectedPiano(null); setPrefilledPianoData(null); setPrefilledCoords(null); setActiveTab("add"); }}
          className="fixed bottom-20 md:bottom-24 right-6 bg-amber-600 hover:bg-amber-700 text-neutral-950 p-4 rounded-full shadow-2xl transition-transform hover:scale-110 active:scale-95 focus:outline-none focus:ring-4 focus:ring-amber-500/25 z-40 cursor-pointer"
          title="Add Specimen"
        >
          <Plus className="w-6 h-6 stroke-[3]" />
        </button>
      )}

      {/* Bottom Floating Navigation (always positioned on bottom) */}
      {!(activeTab === "map" && isMapFullScreen) && (
        <footer className="sticky bottom-0 z-30 bg-neutral-950/95 backdrop-blur-md border-t border-neutral-900 w-full select-none">
          <div className="max-w-7xl mx-auto px-2 md:px-8 py-2 md:py-3.5 grid grid-cols-7 text-center text-[10px] md:text-xs">
            <button
              onClick={() => { setSelectedPiano(null); setInitialFavoriteFilter(false); setActiveTab("home"); }}
              className={`flex flex-col items-center gap-1.5 py-1.5 cursor-pointer transition-colors ${
                activeTab === "home" ? "text-amber-500 font-bold" : "text-neutral-500 hover:text-neutral-300"
              }`}
            >
              <HomeIcon className="w-5 h-5 md:w-5.5 md:h-5.5 mx-auto" />
              <span>Dashboard</span>
            </button>

            <button
              onClick={() => { setSelectedPiano(null); setInitialFavoriteFilter(false); setActiveTab("list"); }}
              className={`flex flex-col items-center gap-1.5 py-1.5 cursor-pointer transition-colors ${
                activeTab === "list" || activeTab === "detail" ? "text-amber-500 font-bold" : "text-neutral-500 hover:text-neutral-300"
              }`}
            >
              <BookOpen className="w-5 h-5 md:w-5.5 md:h-5.5 mx-auto" />
              <span>Catalog</span>
            </button>

            <button
              onClick={() => { setSelectedPiano(null); setInitialFavoriteFilter(false); setActiveTab("map"); }}
              className={`flex flex-col items-center gap-1.5 py-1.5 cursor-pointer transition-colors ${
                activeTab === "map" ? "text-amber-500 font-bold" : "text-neutral-500 hover:text-neutral-300"
              }`}
            >
              <MapPin className="w-5 h-5 md:w-5.5 md:h-5.5 mx-auto" />
              <span>Discovery Map</span>
            </button>

            <button
              onClick={() => { setSelectedPiano(null); setInitialFavoriteFilter(false); setActiveTab("stats"); }}
              className={`flex flex-col items-center gap-1.5 py-1.5 cursor-pointer transition-colors ${
                activeTab === "stats" ? "text-amber-500 font-bold" : "text-neutral-500 hover:text-neutral-300"
              }`}
            >
              <BarChart3 className="w-5 h-5 md:w-5.5 md:h-5.5 mx-auto" />
              <span>Analytics</span>
            </button>

            <button
              onClick={() => { setSelectedPiano(null); setInitialFavoriteFilter(false); setActiveTab("achievements"); }}
              className={`flex flex-col items-center gap-1.5 py-1.5 cursor-pointer transition-colors ${
                activeTab === "achievements" ? "text-amber-500 font-bold" : "text-neutral-500 hover:text-neutral-300"
              }`}
            >
              <Award className="w-5 h-5 md:w-5.5 md:h-5.5 mx-auto" />
              <span>Milestones</span>
            </button>

            <button
              onClick={() => { setSelectedPiano(null); setInitialFavoriteFilter(false); setActiveTab("sync"); }}
              className={`flex flex-col items-center gap-1.5 py-1.5 cursor-pointer transition-colors ${
                activeTab === "sync" ? "text-amber-500 font-bold" : "text-neutral-500 hover:text-neutral-300"
              }`}
            >
              <Cloud className="w-5 h-5 md:w-5.5 md:h-5.5 mx-auto" />
              <span>Sync</span>
            </button>

            <button
              onClick={() => { setSelectedPiano(null); setInitialFavoriteFilter(false); setActiveTab("settings"); }}
              className={`flex flex-col items-center gap-1.5 py-1.5 cursor-pointer transition-colors ${
                activeTab === "settings" || activeTab === "patchNotes" ? "text-amber-500 font-bold" : "text-neutral-500 hover:text-neutral-300"
              }`}
            >
              <SettingsIcon className="w-5 h-5 md:w-5.5 md:h-5.5 mx-auto" />
              <span>Settings</span>
            </button>
          </div>
        </footer>
      )}

      {/* GORGEOUS ACHIEVEMENT CELEBRATION TOAST OVERLAY */}
      {unlockedToast && (
        <div className="fixed bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 bg-gradient-to-r from-neutral-900 to-neutral-950 border-2 border-amber-500 p-4 rounded-2xl flex items-center gap-4.5 shadow-2xl shadow-amber-500/20 max-w-sm w-[90%] z-50 animate-slide-up hover:border-amber-400">
          <div className="p-3 bg-amber-600/10 border border-amber-500/30 text-amber-500 rounded-xl animate-bounce">
            <Sparkles className="w-7 h-7 fill-amber-500/10" />
          </div>
          
          <div className="flex-1 space-y-1">
            <div className="text-[10px] text-amber-500 uppercase tracking-widest font-extrabold font-mono flex items-center gap-1">
              <span>★ Milestone Unlocked!</span>
            </div>
            <div className="font-serif text-sm font-bold text-neutral-100">{unlockedToast.title}</div>
            <p className="text-[11px] text-neutral-400 leading-tight">{unlockedToast.description}</p>
          </div>

          <button
            onClick={() => setUnlockedToast(null)}
            className="text-neutral-500 hover:text-neutral-300 p-1 self-start"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* IMMERSIVE STARTING SCREEN SPLASH & ZOOM TRANSITION OVERLAY */}
      {splashState !== "dashboard" && (
        <div 
          className={`fixed inset-0 z-50 bg-gradient-to-b from-[#110e0c] via-[#050505] to-[#020202] flex flex-col items-center justify-center transition-all duration-[1000ms] ease-in-out ${
            splashState === "fadeout" ? "opacity-0 pointer-events-none" : "opacity-100 animate-fade-in"
          }`}
        >
          {/* Subtle wood grain background for splash */}
          <WoodAccent 
            themeId={settings.premiumThemeId || "concert-ebony"} 
            woodGrainOpacity={settings.woodGrainOpacity !== undefined ? settings.woodGrainOpacity : 0.22} 
            patternOverride={settings.woodGrainPattern}
            accentColorOverride={settings.accentColor}
            className="absolute inset-0" 
          />
          {/* Top text header - fades out on zoom */}
          <div 
            className={`text-center transition-all duration-[800ms] ease-in-out ${
              splashState !== "splash" ? "opacity-0 -translate-y-10" : "opacity-100 translate-y-0"
            } mb-8`}
          >
            <span className="text-[10px] font-mono tracking-[0.25em] text-amber-500/80 uppercase block font-semibold">
              MUSEUM ARCHIVE INDEXER
            </span>
          </div>

          {/* Centered Image Frame that grows and fills screen on zoom */}
          <div 
            className={`relative flex items-center justify-center transition-all duration-[1200ms] ease-in-out ${
              splashState !== "splash" 
                ? "w-screen h-screen rounded-none border-none shadow-none" 
                : "w-64 h-64 md:w-80 md:h-80 rounded-2xl border-2 border-amber-500/20 shadow-2xl shadow-amber-500/10"
            } overflow-hidden bg-neutral-900`}
          >
            <img 
              src={pianoIcon} 
              alt="PianoVault Splashing Frame" 
              className={`w-full h-full object-cover transition-all duration-[1200ms] ease-in-out ${
                splashState !== "splash" ? "scale-105" : "scale-100"
              }`}
              referrerPolicy="no-referrer"
            />
            {/* Vignette dark overlay inside the image frame, dissolving slightly when filled */}
            <div className={`absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/40 transition-all duration-1000 ${
              splashState !== "splash" ? "opacity-40" : "opacity-100"
            }`} />
          </div>

          {/* Bottom Branding & Loading Indicators - fades out on zoom */}
          <div 
            className={`text-center transition-all duration-[800ms] ease-in-out ${
              splashState !== "splash" ? "opacity-0 translate-y-10" : "opacity-100 translate-y-0"
            } mt-8 space-y-3.5`}
          >
            <h1 className="font-serif text-3xl font-bold tracking-widest text-stone-100 leading-tight">
              PianoVault
            </h1>
            <div className="flex items-center justify-center gap-2 text-xs font-mono text-stone-450 text-stone-300">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
              <span>Calibrating acoustics & logging Specimen records...</span>
            </div>
            <div className="text-[10px] font-mono text-stone-500 tracking-wider">
              v{APP_VERSION} • STANDALONE PWA INSTANT LOG
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
