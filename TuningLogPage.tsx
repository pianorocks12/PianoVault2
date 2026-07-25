/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, FormEvent } from "react";
import { Piano, TuningEntry } from "../types";
import { 
  Wrench, 
  ArrowLeft, 
  Calendar, 
  Plus, 
  Trash2, 
  Check, 
  Save, 
  Clock, 
  Music, 
  FileText, 
  CheckCircle, 
  Info,
  Sparkles
} from "lucide-react";

interface TuningLogPageProps {
  piano: Piano;
  onSavePiano: (updatedPiano: Piano) => Promise<void>;
  onBack: () => void;
}

export default function TuningLogPage({ piano, onSavePiano, onBack }: TuningLogPageProps) {
  const [isTuned, setIsTuned] = useState<boolean>(!!piano.tuned);
  const [logs, setLogs] = useState<TuningEntry[]>(() => {
    if (piano.tuningLogs && piano.tuningLogs.length > 0) {
      return [...piano.tuningLogs];
    }
    if (piano.tuned) {
      return [
        {
          id: Date.now().toString(),
          dateTuned: new Date().toISOString().split("T")[0],
          notes: "Initial tuning recorded in archive"
        }
      ];
    }
    return [];
  });

  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // New entry form state
  const [newDate, setNewDate] = useState(new Date().toISOString().split("T")[0]);
  const [newNotes, setNewNotes] = useState("");
  const [showAddForm, setShowAddForm] = useState(logs.length === 0);

  // Editing state for existing log
  const [editingLogId, setEditingLogId] = useState<string | null>(null);

  const handleToggleTuned = () => {
    const nextState = !isTuned;
    setIsTuned(nextState);
    if (nextState && logs.length === 0) {
      setLogs([
        {
          id: Date.now().toString(),
          dateTuned: new Date().toISOString().split("T")[0],
          notes: "Marked as tuned"
        }
      ]);
    }
  };

  const handleAddLog = (e?: FormEvent) => {
    if (e) e.preventDefault();
    if (!newDate) return;

    const newEntry: TuningEntry = {
      id: Date.now().toString() + Math.random().toString(36).substring(2, 6),
      dateTuned: newDate,
      notes: newNotes.trim()
    };

    const updatedLogs = [newEntry, ...logs];
    setLogs(updatedLogs);
    setIsTuned(true);
    setNewNotes("");
    setNewDate(new Date().toISOString().split("T")[0]);
    setShowAddForm(false);
  };

  const handleDeleteLog = (id: string) => {
    const updated = logs.filter((l) => l.id !== id);
    setLogs(updated);
    if (updated.length === 0) {
      setIsTuned(false);
    }
  };

  const handleUpdateLogNote = (id: string, notes: string) => {
    setLogs((prev) =>
      prev.map((l) => (l.id === id ? { ...l, notes } : l))
    );
  };

  const handleUpdateLogDate = (id: string, dateTuned: string) => {
    setLogs((prev) =>
      prev.map((l) => (l.id === id ? { ...l, dateTuned } : l))
    );
  };

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      const updatedPiano: Piano = {
        ...piano,
        tuned: isTuned || logs.length > 0,
        tuningLogs: logs,
        updatedAt: new Date().toISOString()
      };
      await onSavePiano(updatedPiano);
      setSaveSuccess(true);
      setTimeout(() => {
        setSaveSuccess(false);
      }, 2000);
    } catch (e) {
      console.error("Failed to save tuning logs:", e);
    } finally {
      setSaving(false);
    }
  };

  const presetNotes = [
    "A440 Standard Pitch Tuning",
    "Pitch Raise & Tuning",
    "Hammer Voicing & Tone Balance",
    "Keybed Action Regulation",
    "Humidity & Climate Tuning Adjustment",
    "Pre-Concert Tuning Maintenance"
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-6 animate-fade-in text-left">
      {/* Top Bar Navigation */}
      <div className="flex items-center justify-between gap-4 border-b border-neutral-800/80 pb-4">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-neutral-400 hover:text-amber-500 text-xs font-bold transition-colors bg-neutral-900 border border-neutral-800 hover:border-amber-500/30 px-3.5 py-2 rounded-xl cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Catalog</span>
        </button>

        <div className="flex items-center gap-2">
          {saveSuccess && (
            <span className="text-emerald-400 text-xs font-bold flex items-center gap-1.5 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-xl animate-fade-in">
              <Check className="w-3.5 h-3.5" />
              <span>Saved Successfully</span>
            </span>
          )}

          <button
            onClick={handleSaveAll}
            disabled={saving}
            className="flex items-center gap-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-neutral-950 font-bold text-xs px-5 py-2.5 rounded-xl shadow-lg transition-all cursor-pointer active:scale-95"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? "Saving Logs..." : "Save Tuning Changes"}</span>
          </button>
        </div>
      </div>

      {/* Header Banner for Instrument Specimen */}
      <div className="bg-neutral-900/90 border border-neutral-800 rounded-2xl p-6 relative overflow-hidden shadow-xl">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-xl bg-neutral-950 border border-neutral-800 flex items-center justify-center overflow-hidden flex-shrink-0">
              {piano.photos && piano.photos.length > 0 ? (
                <img
                  src={piano.photos[0]}
                  alt={`${piano.brand} ${piano.model}`}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Wrench className="w-7 h-7 text-amber-500" />
              )}
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono uppercase tracking-widest font-bold bg-amber-500/10 text-amber-500 border border-amber-500/20 px-2.5 py-0.5 rounded">
                  {piano.type}
                </span>
                {piano.year && (
                  <span className="text-xs font-mono text-neutral-400">Built {piano.year}</span>
                )}
              </div>
              <h1 className="text-2xl font-serif font-bold text-neutral-100">
                {piano.brand} <span className="text-amber-500">{piano.model}</span>
              </h1>
              <p className="text-xs text-neutral-400 font-sans">
                {piano.location ? `📍 ${piano.location}` : "Showroom location unlogged"}
                {piano.serialNumber && ` • Serial #${piano.serialNumber}`}
              </p>
            </div>
          </div>

          {/* Current Tuned Status Badge & Toggle */}
          <div className="flex flex-col items-start md:items-end gap-2 bg-neutral-950/80 border border-neutral-800/80 p-4 rounded-xl w-full md:w-auto">
            <div className="flex items-center gap-2">
              <div
                className={`w-3 h-3 rounded-full ${
                  isTuned || logs.length > 0 ? "bg-emerald-500 animate-pulse" : "bg-neutral-600"
                }`}
              />
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-neutral-300">
                {isTuned || logs.length > 0 ? "Acoustically In Tune" : "Requires Tuning"}
              </span>
            </div>

            <button
              onClick={handleToggleTuned}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 border ${
                isTuned || logs.length > 0
                  ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25"
                  : "bg-neutral-900 border-neutral-750 text-neutral-300 hover:border-amber-500/40"
              }`}
            >
              <CheckCircle className="w-3.5 h-3.5" />
              <span>{isTuned || logs.length > 0 ? "Marked as Tuned" : "Toggle Tuned Status"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Action Toolbar */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Wrench className="w-5 h-5 text-amber-500" />
          <h2 className="text-base font-serif font-bold text-neutral-200">
            Tuning History & Servicing Ledger
          </h2>
          <span className="text-xs font-mono font-bold text-amber-500 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full">
            {logs.length} {logs.length === 1 ? "Record" : "Records"}
          </span>
        </div>

        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="flex items-center gap-1.5 bg-neutral-900 hover:bg-neutral-850 text-amber-500 border border-amber-500/30 hover:border-amber-500/60 font-bold text-xs px-3.5 py-2 rounded-xl transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{showAddForm ? "Hide Form" : "Add Tuning Entry"}</span>
        </button>
      </div>

      {/* New Tuning Entry Form Card */}
      {showAddForm && (
        <form
          onSubmit={handleAddLog}
          className="bg-neutral-900/90 border border-amber-500/30 p-5 rounded-2xl space-y-4 shadow-lg animate-scale-up"
        >
          <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-amber-400 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>Register New Tuning Session</span>
            </h3>
            <span className="text-[10px] text-neutral-500 font-mono">Date & Notes Entry</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5 md:col-span-1">
              <label className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider block">
                Date Tuned
              </label>
              <input
                type="date"
                required
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs font-mono text-neutral-200 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider block">
                Curator Notes / Servicing Details
              </label>
              <input
                type="text"
                placeholder="e.g. Standard pitch adjustment A440, voiced hammers..."
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          {/* Quick Presets */}
          <div className="space-y-1.5 pt-1">
            <span className="text-[10px] text-neutral-500 uppercase tracking-wider font-bold block">
              Quick Preset Notes
            </span>
            <div className="flex flex-wrap gap-2">
              {presetNotes.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setNewNotes(preset)}
                  className="text-[10px] bg-neutral-950 hover:bg-amber-500/10 text-neutral-400 hover:text-amber-400 border border-neutral-800 hover:border-amber-500/30 px-2.5 py-1 rounded-lg transition-all cursor-pointer"
                >
                  + {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-neutral-800/80">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 bg-neutral-950 text-neutral-400 hover:text-neutral-200 text-xs font-bold rounded-xl border border-neutral-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-amber-500 hover:bg-amber-600 text-neutral-950 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>Record Entry</span>
            </button>
          </div>
        </form>
      )}

      {/* Logs List Section */}
      <div className="space-y-3">
        {logs.length === 0 ? (
          <div className="bg-neutral-900/40 border border-neutral-800 rounded-2xl p-12 text-center space-y-3">
            <Clock className="w-10 h-10 text-neutral-600 mx-auto" />
            <h3 className="text-sm font-serif font-bold text-neutral-300">No tuning entries recorded yet.</h3>
            <p className="text-xs text-neutral-500 max-w-sm mx-auto">
              Click the "Add Tuning Entry" button above to log a date and notes when this piano was serviced.
            </p>
          </div>
        ) : (
          logs.map((log, index) => {
            const isEditing = editingLogId === log.id;

            return (
              <div
                key={log.id || index}
                className="bg-neutral-900 border border-neutral-800 hover:border-neutral-750 p-4 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all shadow-md"
              >
                <div className="flex items-start gap-3.5 flex-1 min-w-0">
                  <div className="p-2.5 bg-amber-500/10 border border-amber-500/20 text-amber-500 rounded-xl flex-shrink-0 mt-0.5">
                    <Wrench className="w-4 h-4" />
                  </div>

                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-3">
                      {isEditing ? (
                        <input
                          type="date"
                          value={log.dateTuned}
                          onChange={(e) => handleUpdateLogDate(log.id, e.target.value)}
                          className="bg-neutral-950 border border-amber-500 rounded px-2 py-1 text-xs font-mono text-amber-400 focus:outline-none"
                        />
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-sm text-neutral-100">
                            {log.dateTuned}
                          </span>
                          <span className="text-[10px] font-mono uppercase bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded font-bold">
                            Tuned
                          </span>
                        </div>
                      )}
                    </div>

                    {isEditing ? (
                      <input
                        type="text"
                        value={log.notes || ""}
                        onChange={(e) => handleUpdateLogNote(log.id, e.target.value)}
                        placeholder="Notes or servicing details..."
                        className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-1.5 text-xs text-neutral-200 focus:outline-none focus:border-amber-500"
                      />
                    ) : (
                      <p className="text-xs text-neutral-300 leading-relaxed italic">
                        {log.notes ? `“${log.notes}”` : "No specific notes recorded for this tuning session."}
                      </p>
                    )}
                  </div>
                </div>

                {/* Edit & Delete Action Buttons */}
                <div className="flex items-center gap-2 self-end md:self-center flex-shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-neutral-800 w-full md:w-auto justify-end">
                  {isEditing ? (
                    <button
                      onClick={() => setEditingLogId(null)}
                      className="px-3 py-1.5 bg-amber-500 text-neutral-950 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Done</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => setEditingLogId(log.id)}
                      className="px-3 py-1.5 bg-neutral-950 hover:bg-neutral-800 text-neutral-300 border border-neutral-800 rounded-lg text-xs font-bold transition-all cursor-pointer"
                    >
                      Edit Entry
                    </button>
                  )}

                  <button
                    onClick={() => handleDeleteLog(log.id)}
                    className="p-2 bg-neutral-950 hover:bg-rose-950/40 text-neutral-500 hover:text-rose-400 border border-neutral-800 hover:border-rose-600/30 rounded-lg transition-all cursor-pointer"
                    title="Delete Entry"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Save Button Banner */}
      <div className="bg-neutral-900 border border-neutral-800 p-5 rounded-2xl flex items-center justify-between gap-4 pt-4">
        <div className="flex items-center gap-2 text-xs text-neutral-400">
          <Info className="w-4 h-4 text-amber-500 flex-shrink-0" />
          <span>All edits are stored safely in your local offline museum archive upon clicking save.</span>
        </div>

        <button
          onClick={handleSaveAll}
          disabled={saving}
          className="flex items-center gap-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-neutral-950 font-bold text-xs px-6 py-3 rounded-xl shadow-lg transition-all cursor-pointer active:scale-95"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? "Saving Changes..." : "Save All Log Entries"}</span>
        </button>
      </div>
    </div>
  );
}
