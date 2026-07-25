/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { 
  syncLibrary, 
  getCurrentSession, 
  getSyncHistory, 
  getPendingSyncCount, 
  logOutUser,
  isOnline,
  clearSyncHistory,
  prepareDeepSync,
  executeDeepSyncWrite,
  PianoConflict,
  FIELD_LABELS,
  formatFirestoreError
} from "../firebaseService";
import { SyncHistoryItem, UserSession, Piano } from "../types";
import AuthScreen from "./AuthScreen";
import { 
  Cloud, 
  CloudOff, 
  RefreshCw, 
  History, 
  CheckCircle2, 
  AlertTriangle, 
  User, 
  LogOut, 
  Wifi, 
  WifiOff, 
  Database,
  ArrowUp,
  ArrowDown,
  Trash2,
  Clock,
  Sparkles
} from "lucide-react";

interface SyncScreenProps {
  onSyncComplete: () => void;
}

export default function SyncScreen({ onSyncComplete }: SyncScreenProps) {
  const [session, setSession] = useState<UserSession>(getCurrentSession());
  const [online, setOnline] = useState<boolean>(isOnline());
  const [syncing, setSyncing] = useState<boolean>(false);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [history, setHistory] = useState<SyncHistoryItem[]>([]);
  const [syncSummary, setSyncSummary] = useState<any | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>("");

  // Deep library synchronization and field-level conflict states
  const [isDeepSyncing, setIsDeepSyncing] = useState<boolean>(false);
  const [showConflictModal, setShowConflictModal] = useState<boolean>(false);
  const [localOnlyPianos, setLocalOnlyPianos] = useState<Piano[]>([]);
  const [onlineOnlyPianos, setOnlineOnlyPianos] = useState<Piano[]>([]);
  const [nonConflictingMerged, setNonConflictingMerged] = useState<Piano[]>([]);
  const [conflicts, setConflicts] = useState<PianoConflict[]>([]);
  const [currentConflictIndex, setCurrentConflictIndex] = useState<number>(0);
  const [selectedFieldChoices, setSelectedFieldChoices] = useState<Record<string, "local" | "online">>({});
  const [resolvedPianos, setResolvedPianos] = useState<Piano[]>([]);

  // Track online / offline status dynamically
  useEffect(() => {
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    // Initial counts and history
    updateStatusData();

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [session.isLoggedIn]);

  const updateStatusData = async () => {
    if (session.isLoggedIn) {
      const count = await getPendingSyncCount();
      setPendingCount(count);
      setHistory(getSyncHistory());
    }
  };

  const handleAuthSuccess = () => {
    setSession(getCurrentSession());
    updateStatusData();
  };

  const handleLogout = () => {
    logOutUser();
    setSession(getCurrentSession());
    setSyncSummary(null);
    setErrorMsg("");
  };

  const handleSync = async () => {
    setErrorMsg("");
    setSyncSummary(null);

    if (!online) {
      setErrorMsg("Offline. Changes will sync the next time you press Sync Library while connected.");
      return;
    }

    setSyncing(true);

    try {
      const summary = await syncLibrary();
      setSyncSummary({
        ...summary,
        success: true
      });
      // Trigger update to the parent component list of pianos
      onSyncComplete();
    } catch (err: any) {
      console.error(err);
      setErrorMsg(formatFirestoreError(err));
    } finally {
      setSyncing(false);
      updateStatusData();
    }
  };

  const handleDeepSyncInit = async () => {
    setErrorMsg("");
    setSyncSummary(null);

    if (!online) {
      setErrorMsg("Offline status detected. You must be connected to run a deep database synchronization.");
      return;
    }

    setIsDeepSyncing(true);

    try {
      const results = await prepareDeepSync(session.username);
      
      setLocalOnlyPianos(results.localOnly);
      setOnlineOnlyPianos(results.onlineOnly);
      setNonConflictingMerged(results.nonConflictingMerged);
      setConflicts(results.conflicts);
      setResolvedPianos([]);

      if (results.conflicts.length > 0) {
        // We have conflicts! Initialize selections for the first conflict
        const firstConflict = results.conflicts[0];
        const initialChoices: Record<string, "local" | "online"> = {};
        
        // Default to whichever side has the newer updatedAt timestamp
        const localTime = new Date(firstConflict.localPiano.updatedAt || "").getTime();
        const onlineTime = new Date(firstConflict.onlinePiano.updatedAt || "").getTime();
        const defaultChoice = localTime >= onlineTime ? "local" : "online";

        firstConflict.fields.forEach((f) => {
          initialChoices[f.key] = defaultChoice;
        });

        setSelectedFieldChoices(initialChoices);
        setCurrentConflictIndex(0);
        setShowConflictModal(true);
      } else {
        // No conflicts! Merge and execute write immediately
        const pianosToSave: { local: Piano; upload: boolean; download: boolean }[] = [];

        // 1. Local-only upload
        results.localOnly.forEach((p) => {
          pianosToSave.push({
            local: p,
            upload: true,
            download: false
          });
        });

        // 2. Online-only download
        results.onlineOnly.forEach((p) => {
          pianosToSave.push({
            local: p,
            upload: false,
            download: true
          });
        });

        // 3. Non-conflicting merged
        results.nonConflictingMerged.forEach((p) => {
          pianosToSave.push({
            local: p,
            upload: true,
            download: true
          });
        });

        if (pianosToSave.length === 0) {
          setSyncSummary({
            uploaded: 0,
            downloaded: 0,
            deleted: 0,
            conflicts: 0,
            durationMs: 0,
            success: true
          });
          return;
        }

        const summary = await executeDeepSyncWrite(session.username, pianosToSave);
        setSyncSummary({
          ...summary,
          success: true
        });
        onSyncComplete();
      }
    } catch (err: any) {
      console.error(err);
      setErrorMsg(formatFirestoreError(err));
    } finally {
      setIsDeepSyncing(false);
      updateStatusData();
    }
  };

  const handleChoiceChange = (key: string, choice: "local" | "online") => {
    setSelectedFieldChoices((prev) => ({
      ...prev,
      [key]: choice
    }));
  };

  const handleUseAllLocal = () => {
    const currentConflict = conflicts[currentConflictIndex];
    const updated: Record<string, "local" | "online"> = {};
    currentConflict.fields.forEach((f) => {
      updated[f.key] = "local";
    });
    setSelectedFieldChoices(updated);
  };

  const handleUseAllOnline = () => {
    const currentConflict = conflicts[currentConflictIndex];
    const updated: Record<string, "local" | "online"> = {};
    currentConflict.fields.forEach((f) => {
      updated[f.key] = "online";
    });
    setSelectedFieldChoices(updated);
  };

  const handleSaveConflictResolution = async () => {
    const currentConflict = conflicts[currentConflictIndex];
    
    // Construct merged piano
    // Start with local piano so we preserve photos
    const resolvedPiano: Piano = {
      ...currentConflict.localPiano,
      ...currentConflict.onlinePiano,
      photos: currentConflict.localPiano.photos || [], // keep local photos
    };

    // Apply the selections
    currentConflict.fields.forEach((f) => {
      const choice = selectedFieldChoices[f.key];
      const val = choice === "local" ? f.localValue : f.onlineValue;
      (resolvedPiano as any)[f.key] = val;
    });

    // Handle tags union
    const localTags = currentConflict.localPiano.tags || [];
    const onlineTags = currentConflict.onlinePiano.tags || [];
    resolvedPiano.tags = Array.from(new Set([...localTags, ...onlineTags]));

    // Set updated timestamps
    resolvedPiano.updatedAt = new Date().toISOString();
    resolvedPiano.needsSync = true;

    const nextResolvedList = [...resolvedPianos, resolvedPiano];
    setResolvedPianos(nextResolvedList);

    const nextIndex = currentConflictIndex + 1;
    if (nextIndex < conflicts.length) {
      // Move to next conflict
      const nextConflict = conflicts[nextIndex];
      const nextChoices: Record<string, "local" | "online"> = {};
      
      const localTime = new Date(nextConflict.localPiano.updatedAt || "").getTime();
      const onlineTime = new Date(nextConflict.onlinePiano.updatedAt || "").getTime();
      const defaultChoice = localTime >= onlineTime ? "local" : "online";

      nextConflict.fields.forEach((f) => {
        nextChoices[f.key] = defaultChoice;
      });

      setSelectedFieldChoices(nextChoices);
      setCurrentConflictIndex(nextIndex);
    } else {
      // Done with all conflicts! Execute full write
      setShowConflictModal(false);
      setIsDeepSyncing(true);

      try {
        const pianosToSave: { local: Piano; upload: boolean; download: boolean }[] = [];

        // 1. Local-only upload
        localOnlyPianos.forEach((p) => {
          pianosToSave.push({
            local: p,
            upload: true,
            download: false
          });
        });

        // 2. Online-only download
        onlineOnlyPianos.forEach((p) => {
          pianosToSave.push({
            local: p,
            upload: false,
            download: true
          });
        });

        // 3. Non-conflicting merged
        nonConflictingMerged.forEach((p) => {
          pianosToSave.push({
            local: p,
            upload: true,
            download: true
          });
        });

        // 4. Resolved conflicts
        nextResolvedList.forEach((p) => {
          pianosToSave.push({
            local: p,
            upload: true,
            download: true
          });
        });

        const summary = await executeDeepSyncWrite(session.username, pianosToSave);
        setSyncSummary({
          ...summary,
          success: true
        });
        onSyncComplete();
      } catch (err: any) {
        console.error(err);
        setErrorMsg(formatFirestoreError(err));
      } finally {
        setIsDeepSyncing(false);
        updateStatusData();
      }
    }
  };

  const handleClearHistory = () => {
    clearSyncHistory();
    setHistory([]);
  };

  // Render Login page if not logged in
  if (!session.isLoggedIn) {
    return (
      <div className="py-10 animate-fade-in">
        <AuthScreen onAuthSuccess={handleAuthSuccess} />
      </div>
    );
  }

  // Get last sync record
  const lastSync = history.find(h => h.status === "success");

  return (
    <div className="space-y-8 animate-fade-in" id="sync-portal">
      
      {/* Page Title Header */}
      <div className="border-b border-neutral-900 pb-5">
        <h1 className="text-3xl font-serif text-neutral-100 font-bold tracking-wide flex items-center gap-2.5">
          <Cloud className="w-8 h-8 text-amber-500" />
          <span>Cloud Archive Synchronization</span>
        </h1>
        <p className="text-sm text-neutral-400 mt-1">
          Synchronize your indexed specimens with your remote database to secure your collection across all devices.
        </p>
      </div>

      {/* Online/Offline Banner if offline */}
      {!online && (
        <div className="p-4 bg-amber-950/20 border border-amber-900/40 rounded-2xl flex items-start gap-3 text-amber-500 text-xs md:text-sm animate-pulse leading-relaxed">
          <CloudOff className="w-5 h-5 flex-shrink-0 mt-0.5 text-amber-500" />
          <div>
            <p className="font-bold">Offline Status Detected</p>
            <p className="text-xs text-neutral-400 mt-1">
              Offline. Changes will sync the next time you press Sync Library while connected. No data will be lost; everything will continue to save locally on this device.
            </p>
          </div>
        </div>
      )}

      {/* Sync Control Panels Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left column: Action & Status Card (Spans 2 cols) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 md:p-8 space-y-6 shadow-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-amber-600/5 rounded-full blur-3xl" />
            
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-800 pb-5">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-neutral-100">
                  <User className="w-5 h-5 text-amber-500" />
                </div>
                <div>
                  <span className="text-[10px] text-neutral-500 uppercase tracking-widest font-mono block">Logged In Curator</span>
                  <span className="font-serif font-bold text-neutral-200 text-base">{session.username}</span>
                </div>
              </div>

              <button
                onClick={handleLogout}
                className="px-4 py-2 border border-neutral-800 hover:border-red-900/40 bg-neutral-950 text-neutral-400 hover:text-red-400 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all hover:bg-red-950/10 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Log Out Session</span>
              </button>
            </div>

            {/* Sync Summary Widget after sync runs */}
            {syncSummary && (
              <div className="p-5 bg-emerald-950/20 border border-emerald-900/50 rounded-2xl space-y-3.5 animate-slide-up">
                <div className="flex items-center gap-2 text-emerald-400 font-serif font-bold text-sm">
                  <CheckCircle2 className="w-5 h-5 text-emerald-500 animate-pulse" />
                  <span>Library Synchronization Completed!</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-neutral-950/50 border border-neutral-900 p-3 rounded-xl text-center">
                    <span className="text-[10px] text-neutral-500 font-mono block uppercase">Uploaded</span>
                    <span className="text-emerald-500 text-lg font-serif font-bold block mt-1">↑ {syncSummary.uploaded}</span>
                  </div>
                  <div className="bg-neutral-950/50 border border-neutral-900 p-3 rounded-xl text-center">
                    <span className="text-[10px] text-neutral-500 font-mono block uppercase">Downloaded</span>
                    <span className="text-sky-500 text-lg font-serif font-bold block mt-1">↓ {syncSummary.downloaded}</span>
                  </div>
                  <div className="bg-neutral-950/50 border border-neutral-900 p-3 rounded-xl text-center">
                    <span className="text-[10px] text-neutral-500 font-mono block uppercase">Deleted</span>
                    <span className="text-red-500 text-lg font-serif font-bold block mt-1"> {syncSummary.deleted}</span>
                  </div>
                  <div className="bg-neutral-950/50 border border-neutral-900 p-3 rounded-xl text-center">
                    <span className="text-[10px] text-neutral-500 font-mono block uppercase">Conflicts</span>
                    <span className="text-amber-500 text-lg font-serif font-bold block mt-1"> {syncSummary.conflicts}</span>
                  </div>
                </div>
                <p className="text-[11px] text-neutral-400 font-mono text-right">
                  Completed in {(syncSummary.durationMs / 1000).toFixed(2)} seconds
                </p>
              </div>
            )}

            {/* Error Message widget */}
            {errorMsg && (
              <div className="p-4 bg-red-950/30 border border-red-900/40 rounded-2xl flex items-start gap-2.5 text-red-400 text-xs leading-relaxed animate-shake">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="space-y-4">
              <h3 className="font-serif text-lg font-medium text-neutral-200">Sync Controls</h3>
              <p className="text-xs text-neutral-400 leading-relaxed">
                Pressing the sync button will compare timestamps of all local recordings and your Firestore records. Photos will stay local to your devices forever and are excluded from backups to minimize cloud space and optimize networking.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 pt-2">
                <button
                  onClick={handleSync}
                  disabled={syncing || isDeepSyncing}
                  className="px-6 py-3 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-neutral-950 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-amber-600/10 min-w-[180px]"
                >
                  <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
                  <span>{syncing ? "Syncing..." : "Sync Library"}</span>
                </button>

                <button
                  onClick={handleDeepSyncInit}
                  disabled={syncing || isDeepSyncing}
                  className="px-6 py-3 bg-neutral-950 hover:bg-neutral-900 border border-amber-600/30 text-amber-500 hover:text-amber-400 disabled:opacity-50 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg min-w-[180px]"
                >
                  <Sparkles className={`w-4 h-4 ${isDeepSyncing ? "animate-spin" : ""}`} />
                  <span>{isDeepSyncing ? "Analyzing Specimens..." : "Deep Sync & Merge"}</span>
                </button>

                <div className="text-xs text-neutral-400 flex items-center gap-2">
                  <Database className="w-4 h-4 text-amber-500/80" />
                  <span>
                    <strong>{pendingCount}</strong> local change{pendingCount !== 1 ? "s" : ""} pending upload
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Sync Rules & Explanations Panel */}
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 space-y-4 shadow-md">
            <h3 className="font-serif text-lg font-medium text-neutral-200 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>Offline-First Architecture Design</span>
            </h3>
            <ul className="space-y-2.5 text-xs text-neutral-400 list-disc pl-5 leading-relaxed">
              <li>
                <strong>Automatic Local Persistence:</strong> All recordings are saved into IndexedDB first. No cloud lag or outages will disrupt your work.
              </li>
              <li>
                <strong>Conflict Resolution (Newest Wins):</strong> If changes are made to the same piano record on multiple devices, the edit with the latest timestamp (`updatedAt`) automatically prevails.
              </li>
              <li>
                <strong>Individual Photo Syncing:</strong> Main catalog sync excludes photo payloads to keep synchronization lightning fast. You can sync photos individually when selecting any piano record, with automatic high-quality compression!
              </li>
            </ul>
          </div>
        </div>

        {/* Right column: Status details & Sync History */}
        <div className="space-y-6">
          
          {/* Metadata parameters checklist card */}
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-4">
            <h3 className="font-serif text-base font-bold text-neutral-200">Device Status</h3>
            
            <div className="space-y-3.5 text-xs text-neutral-300">
              {/* Connection Status */}
              <div className="flex justify-between items-center border-b border-neutral-800 pb-2.5">
                <span className="text-neutral-400">Connection Status:</span>
                <span className="flex items-center gap-1.5 font-semibold">
                  {online ? (
                    <>
                      <Wifi className="w-3.5 h-3.5 text-emerald-500" />
                      <span className="text-emerald-500">Online</span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
                      <span className="text-amber-500 font-bold">Offline Mode</span>
                    </>
                  )}
                </span>
              </div>

              {/* Last Sync */}
              <div className="flex justify-between items-center border-b border-neutral-800 pb-2.5">
                <span className="text-neutral-400">Last Sync Time:</span>
                <span className="font-mono text-[11px] font-bold text-neutral-200">
                  {lastSync ? new Date(lastSync.timestamp).toLocaleString() : "Never"}
                </span>
              </div>

              {/* Uploaded last */}
              <div className="flex justify-between items-center border-b border-neutral-800 pb-2.5">
                <span className="text-neutral-400">Last Upload Count:</span>
                <span className="font-semibold text-neutral-200">
                  {lastSync ? `↑ ${lastSync.uploaded}` : "0"}
                </span>
              </div>

              {/* Downloaded last */}
              <div className="flex justify-between items-center">
                <span className="text-neutral-400">Last Download Count:</span>
                <span className="font-semibold text-neutral-200">
                  {lastSync ? `↓ ${lastSync.downloaded}` : "0"}
                </span>
              </div>
            </div>
          </div>

          {/* Sync History Logs Card */}
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-base font-bold text-neutral-200 flex items-center gap-1.5">
                <History className="w-4 h-4 text-neutral-400" />
                <span>Sync Logs</span>
              </h3>
              {history.length > 0 && (
                <button
                  onClick={handleClearHistory}
                  className="text-[10px] text-neutral-500 hover:text-red-400 transition-colors cursor-pointer"
                  title="Clear history logs"
                >
                  Clear Logs
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <div className="py-6 text-center text-neutral-500 text-xs">
                No past synchronization logs available.
              </div>
            ) : (
              <div className="space-y-3 max-h-[250px] overflow-y-auto pr-1">
                {history.map((log) => (
                  <div 
                    key={log.id} 
                    className={`p-2.5 rounded-xl border text-xs ${
                      log.status === "success" 
                        ? "bg-neutral-950/40 border-neutral-800/60" 
                        : "bg-red-950/10 border-red-900/20"
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="font-mono text-[9px] text-neutral-500">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </span>
                      <span className={`font-bold font-mono text-[9px] px-1.5 py-0.5 rounded-full ${
                        log.status === "success" 
                          ? "bg-emerald-950/40 text-emerald-400 border border-emerald-900/30" 
                          : "bg-red-950/30 text-red-400 border border-red-900/30"
                      }`}>
                        {log.status === "success" ? "SUCCESS" : "FAILED"}
                      </span>
                    </div>

                    {log.status === "success" ? (
                      <div className="mt-1.5 flex items-center justify-between text-neutral-400 text-[11px]">
                        <span className="flex items-center gap-1">
                          <ArrowUp className="w-3 h-3 text-emerald-500" />
                          <span>Uploaded: {log.uploaded}</span>
                        </span>
                        <span className="flex items-center gap-1">
                          <ArrowDown className="w-3 h-3 text-sky-500" />
                          <span>Downloaded: {log.downloaded}</span>
                        </span>
                        <span className="text-neutral-600">|</span>
                        <span>{(log.durationMs / 1000).toFixed(1)}s</span>
                      </div>
                    ) : (
                      <p className="mt-1 text-red-400 text-[11px] leading-snug">
                        {log.errorMessage || "Interrupted Connection"}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

      </div>

      {/* Conflict Resolution Modal */}
      {showConflictModal && conflicts[currentConflictIndex] && (
        <div className="fixed inset-0 z-50 bg-neutral-950/95 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-slide-up">
            
            {/* Header */}
            <div className="p-6 border-b border-neutral-800 flex items-center justify-between bg-neutral-950/40">
              <div>
                <span className="text-[10px] font-mono text-amber-500 uppercase tracking-widest block font-semibold">
                  Conflict Resolution ({currentConflictIndex + 1} of {conflicts.length})
                </span>
                <h2 className="font-serif text-xl font-bold text-neutral-100 mt-1">
                  {conflicts[currentConflictIndex].brand} — {conflicts[currentConflictIndex].model}
                </h2>
              </div>
              <div className="px-3 py-1 bg-amber-500/10 border border-amber-500/20 rounded-full text-[11px] font-semibold text-amber-400">
                Field Differences Found
              </div>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto space-y-5 flex-1 custom-scrollbar">
              <p className="text-xs text-neutral-400 leading-relaxed">
                The database detected conflicting records for this piano. Please review the values below and select which field you want to keep. By default, the newer update is pre-selected.
              </p>

              {/* Global actions */}
              <div className="flex gap-3 pb-2">
                <button
                  onClick={handleUseAllLocal}
                  className="flex-1 py-2 bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 text-xs font-semibold rounded-xl transition-all cursor-pointer"
                >
                  Select All Local
                </button>
                <button
                  onClick={handleUseAllOnline}
                  className="flex-1 py-2 bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 text-xs font-semibold rounded-xl transition-all cursor-pointer"
                >
                  Select All Online
                </button>
              </div>

              {/* Fields */}
              <div className="space-y-4">
                {conflicts[currentConflictIndex].fields.map((field) => {
                  const isLocalSelected = selectedFieldChoices[field.key] === "local";
                  const isOnlineSelected = selectedFieldChoices[field.key] === "online";

                  // Helper to format values for display
                  const formatValue = (v: any) => {
                    if (v === true) return "Yes";
                    if (v === false) return "No";
                    if (v === undefined || v === null || v === "") return "(Empty)";
                    return String(v);
                  };

                  return (
                    <div key={field.key} className="p-4 bg-neutral-950/60 border border-neutral-800/80 rounded-2xl space-y-2">
                      <span className="text-xs font-mono text-neutral-400 font-bold tracking-wide">
                        {field.label}
                      </span>

                      <div className="grid grid-cols-2 gap-3 pt-1">
                        {/* Local Choice Card */}
                        <button
                          onClick={() => handleChoiceChange(field.key, "local")}
                          className={`p-3 rounded-xl border text-left transition-all relative overflow-hidden cursor-pointer ${
                            isLocalSelected 
                              ? "bg-amber-950/20 border-amber-600 text-amber-300" 
                              : "bg-neutral-900/40 border-neutral-800/50 hover:border-neutral-700 text-neutral-400"
                          }`}
                        >
                          <span className="text-[9px] font-mono uppercase tracking-widest block text-neutral-500 mb-1">
                            Local Device
                          </span>
                          <span className="text-xs font-medium block break-all">
                            {formatValue(field.localValue)}
                          </span>
                        </button>

                        {/* Online Choice Card */}
                        <button
                          onClick={() => handleChoiceChange(field.key, "online")}
                          className={`p-3 rounded-xl border text-left transition-all relative overflow-hidden cursor-pointer ${
                            isOnlineSelected 
                              ? "bg-amber-950/20 border-amber-600 text-amber-300" 
                              : "bg-neutral-900/40 border-neutral-800/50 hover:border-neutral-700 text-neutral-400"
                          }`}
                        >
                          <span className="text-[9px] font-mono uppercase tracking-widest block text-neutral-500 mb-1">
                            Cloud Archive
                          </span>
                          <span className="text-xs font-medium block break-all">
                            {formatValue(field.onlineValue)}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Footer */}
            <div className="p-6 border-t border-neutral-800 bg-neutral-950/40 flex items-center justify-between">
              <span className="text-xs text-neutral-500 font-mono">
                All actions are temporary until final confirmation.
              </span>
              <button
                onClick={handleSaveConflictResolution}
                className="px-6 py-2.5 bg-amber-600 hover:bg-amber-700 text-neutral-950 text-xs font-bold rounded-xl transition-all cursor-pointer shadow-md"
              >
                {currentConflictIndex === conflicts.length - 1 ? "Complete Deep Sync" : "Resolve & Continue"}
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
