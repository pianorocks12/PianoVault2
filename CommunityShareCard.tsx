/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from "react";
import { Piano, CommunityPrivacyLevel, PublicPianoListing } from "../types";
import { getCommunityEligibility, COMMUNITY_NOTE_MAX_LENGTH } from "../utils/communityPrivacy";
import {
  shareToCommunityMap,
  unshareFromCommunityMap,
  checkSerialDuplicate,
  submitDuplicateSuggestion,
  flagPossibleDuplicateListing,
  getCurrentUserUid,
} from "../firebaseService";
import { Globe, MapPin, EyeOff, Crosshair, ShieldCheck, Loader2, AlertTriangle, ImageOff, Copy, PlusCircle, Navigation, ArrowRight } from "lucide-react";

interface CommunityShareCardProps {
  piano: Piano;
  onUpdatePiano?: (piano: Piano) => Promise<void> | void;
}

const PRIVACY_OPTIONS: { value: CommunityPrivacyLevel; label: string; description: string; icon: any }[] = [
  {
    value: "exact",
    label: "Exact Location",
    description: "Shows the precise pin. Best for public/venue pianos, not recommended for a home.",
    icon: Crosshair,
  },
  {
    value: "fuzzed",
    label: "Approximate Location",
    description: "Shows a randomized pin within ~100-150m of the real spot — close enough to find the area, not your address.",
    icon: MapPin,
  },
  {
    value: "hidden",
    label: "No Pin",
    description: "No location shown at all, only the details you enter below (e.g. a neighborhood name).",
    icon: EyeOff,
  },
];

export default function CommunityShareCard({ piano, onUpdatePiano }: CommunityShareCardProps) {
  const eligibility = getCommunityEligibility(piano);
  const [privacyLevel, setPrivacyLevel] = useState<CommunityPrivacyLevel>(piano.communityPrivacyLevel || "fuzzed");
  const [publicNote, setPublicNote] = useState(piano.communityPublicNote || "");
  const [includePhotos, setIncludePhotos] = useState(!!piano.communityIncludePhotos);
  const [locationLabel, setLocationLabel] = useState("");
  const [isWorking, setIsWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  // Duplicate-serial detection flow
  const [duplicateMatch, setDuplicateMatch] = useState<PublicPianoListing | null>(null);
  const [duplicateStep, setDuplicateStep] = useState<"warning" | "addInfo" | "updateLocation" | null>(null);
  const [suggestionText, setSuggestionText] = useState("");
  const [duplicateWorking, setDuplicateWorking] = useState(false);
  const [duplicateDone, setDuplicateDone] = useState<"suggested" | "posted" | null>(null);

  const isShared = !!piano.communityShared;

  const publishListing = async () => {
    const updated = await shareToCommunityMap(piano, {
      privacyLevel,
      publicNote,
      includePhotos,
      locationLabel,
    });
    if (onUpdatePiano) await onUpdatePiano(updated);
    return updated;
  };

  const handleShare = async () => {
    setError(null);
    setIsWorking(true);
    try {
      const match = await checkSerialDuplicate(piano);
      if (match) {
        const uid = getCurrentUserUid();
        if (uid && match.ownerUid === uid) {
          setError("you already uploaded this piano");
          return;
        }
        setDuplicateMatch(match);
        setDuplicateStep("warning");
        return;
      }
      await publishListing();
      setExpanded(false);
    } catch (e: any) {
      setError(e?.message || "Couldn't share this piano right now.");
    } finally {
      setIsWorking(false);
    }
  };

  const handlePostAsNewAnyway = async () => {
    if (!duplicateMatch) return;
    setDuplicateWorking(true);
    setError(null);
    try {
      const updated = await publishListing();
      await flagPossibleDuplicateListing(updated.id, duplicateMatch.id);
      setDuplicateDone("posted");
    } catch (e: any) {
      setError(e?.message || "Couldn't share this piano right now.");
    } finally {
      setDuplicateWorking(false);
    }
  };

  const handleSubmitSuggestion = async () => {
    if (!duplicateMatch || !duplicateStep) return;
    if ((duplicateStep === "addInfo" || duplicateStep === "updateLocation") && !suggestionText.trim() && duplicateStep === "addInfo") {
      setError("Add a note describing what should change before sending.");
      return;
    }
    setDuplicateWorking(true);
    setError(null);
    try {
      if (duplicateStep === "addInfo") {
        await submitDuplicateSuggestion({
          existingListingId: duplicateMatch.id,
          type: "duplicate_add_info",
          proposedChanges: { publicNote: suggestionText.trim().slice(0, COMMUNITY_NOTE_MAX_LENGTH) },
          details: suggestionText.trim(),
        });
      } else {
        await submitDuplicateSuggestion({
          existingListingId: duplicateMatch.id,
          type: "duplicate_update_location",
          proposedChanges: { privacyLevel, locationLabel: locationLabel.trim() || undefined },
          details: suggestionText.trim() || undefined,
        });
      }
      setDuplicateDone("suggested");
    } catch (e: any) {
      setError(e?.message || "Couldn't send that suggestion right now.");
    } finally {
      setDuplicateWorking(false);
    }
  };

  const resetDuplicateFlow = () => {
    setDuplicateMatch(null);
    setDuplicateStep(null);
    setDuplicateDone(null);
    setSuggestionText("");
    setError(null);
  };

  const handleUnshare = async () => {
    setError(null);
    setIsWorking(true);
    try {
      const updated = await unshareFromCommunityMap(piano);
      if (onUpdatePiano) await onUpdatePiano(updated);
    } catch (e: any) {
      setError(e?.message || "Couldn't remove this listing right now.");
    } finally {
      setIsWorking(false);
    }
  };

  return (
    <div className="space-y-3 bg-neutral-900 border border-neutral-800 p-5 rounded-2xl">
      <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
        <div className="flex items-center gap-2">
          <Globe className="w-5 h-5 text-amber-500" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-300">Community Map</h3>
        </div>
        {isShared && (
          <span className="text-[10px] uppercase font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded font-bold flex items-center gap-1">
            <ShieldCheck className="w-3 h-3" /> Shared
          </span>
        )}
      </div>

      {!eligibility.eligible ? (
        <div className="text-xs text-neutral-500 bg-neutral-950/60 border border-neutral-800 rounded-xl p-3 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <span>
            Add <span className="text-neutral-300 font-semibold">{eligibility.missing.join(" and ")}</span> to this
            record before it can be shared to the Community Map. This just confirms the entry is complete —
            the serial number itself is never made public.
          </span>
        </div>
      ) : isShared ? (
        <div className="space-y-3 text-xs">
          <p className="text-neutral-400 leading-relaxed">
            This piano is visible on the Community Map with{" "}
            <span className="text-neutral-200 font-semibold">
              {piano.communityPrivacyLevel === "exact"
                ? "its exact location"
                : piano.communityPrivacyLevel === "hidden"
                ? "no pin (details only)"
                : "an approximate, randomized location"}
            </span>
            .
          </p>
          <button
            onClick={handleUnshare}
            disabled={isWorking}
            className="w-full flex items-center justify-center gap-2 bg-neutral-950 hover:bg-red-950/20 hover:text-red-400 text-neutral-400 text-xs font-bold py-3 rounded-xl border border-neutral-800 hover:border-red-600/30 transition-all cursor-pointer disabled:opacity-50"
          >
            {isWorking ? <Loader2 className="w-4 h-4 animate-spin" /> : <EyeOff className="w-4 h-4" />}
            <span>Remove from Community Map</span>
          </button>
        </div>
      ) : duplicateMatch ? (
        <div className="space-y-4 text-xs">
          {duplicateDone === "suggested" ? (
            <div className="bg-emerald-500/5 border border-emerald-500/20 text-emerald-400 p-3.5 rounded-xl flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
              <span>Thanks — your suggestion was sent to an operator for review. No new pin was created.</span>
            </div>
          ) : duplicateDone === "posted" ? (
            <div className="bg-amber-500/5 border border-amber-500/20 text-amber-400 p-3.5 rounded-xl flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
              <span>Shared as a new listing. An operator has been notified to double-check both pins.</span>
            </div>
          ) : (
            <>
              <div className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center gap-2 text-amber-500 font-bold uppercase tracking-wide text-[10px]">
                  <Copy className="w-3.5 h-3.5" />
                  <span>Possible duplicate found</span>
                </div>
                <p className="text-neutral-300 leading-relaxed">
                  A piano with a matching serial number is already on the Community Map:
                </p>
                <div className="bg-neutral-950/60 border border-neutral-800 rounded-lg p-3 space-y-1">
                  <div className="font-bold text-neutral-200">
                    {duplicateMatch.brand} {duplicateMatch.model}
                  </div>
                  <div className="text-neutral-500">
                    {duplicateMatch.type}
                    {duplicateMatch.year ? ` · ${duplicateMatch.year}` : ""}
                  </div>
                  {duplicateMatch.locationLabel && <div className="text-neutral-500">📍 {duplicateMatch.locationLabel}</div>}
                  {duplicateMatch.publicNote && <div className="text-neutral-400 italic">{duplicateMatch.publicNote}</div>}
                  <div className="text-[10px] uppercase tracking-wide text-amber-500 pt-0.5">
                    {duplicateMatch.privacyLevel === "exact"
                      ? "Exact location"
                      : duplicateMatch.privacyLevel === "fuzzed"
                      ? "Approximate location"
                      : "No pin shown"}
                  </div>
                </div>
              </div>

              {duplicateStep === "warning" ? (
                <div className="space-y-2">
                  <button
                    onClick={() => setDuplicateStep("addInfo")}
                    className="w-full flex items-center justify-between gap-2 bg-neutral-950/80 hover:border-amber-500/50 border border-neutral-800 text-neutral-200 text-xs font-bold py-3 px-3.5 rounded-xl transition-all cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <PlusCircle className="w-4 h-4 text-amber-500 shrink-0" />
                      <span>Add info to the existing post</span>
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-neutral-500" />
                  </button>

                  <button
                    onClick={() => setDuplicateStep("updateLocation")}
                    className="w-full flex items-center justify-between gap-2 bg-neutral-950/80 hover:border-amber-500/50 border border-neutral-800 text-neutral-200 text-xs font-bold py-3 px-3.5 rounded-xl transition-all cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Navigation className="w-4 h-4 text-amber-500 shrink-0" />
                      <span>Add or update location of the piano</span>
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-neutral-500" />
                  </button>

                  <button
                    onClick={resetDuplicateFlow}
                    className="w-full flex items-center justify-center gap-2 bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 text-xs font-bold py-3 rounded-xl transition-all cursor-pointer"
                  >
                    <span>Do not post (Cancel)</span>
                  </button>

                  <button
                    onClick={handlePostAsNewAnyway}
                    disabled={duplicateWorking}
                    className="w-full flex items-center justify-center gap-2 bg-neutral-950/40 hover:bg-neutral-950 border border-neutral-800/80 hover:border-red-600/30 text-neutral-500 hover:text-red-400 text-[11px] font-semibold py-2 rounded-xl transition-all cursor-pointer disabled:opacity-50 pt-2"
                  >
                    {duplicateWorking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Globe className="w-3.5 h-3.5" />}
                    <span>This is a different piano — post as a separate pin anyway</span>
                  </button>
                </div>
              ) : duplicateStep === "addInfo" ? (
                <div className="space-y-2.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                    What should be added or corrected?
                  </label>
                  <textarea
                    value={suggestionText}
                    onChange={(e) => setSuggestionText(e.target.value.slice(0, 500))}
                    rows={3}
                    placeholder="e.g. This piano was recently retuned, or the condition has changed..."
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-neutral-200 placeholder:text-neutral-600 focus:outline-none focus:border-amber-500/40 resize-none"
                  />
                  {error && <div className="text-[11px] text-red-400">{error}</div>}
                  <div className="flex gap-2">
                    <button
                      onClick={() => setDuplicateStep("warning")}
                      className="flex-1 bg-neutral-950 border border-neutral-800 text-neutral-400 text-xs font-bold py-3 rounded-xl cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      onClick={handleSubmitSuggestion}
                      disabled={duplicateWorking}
                      className="flex-1 flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-bold py-3 rounded-xl cursor-pointer disabled:opacity-50"
                    >
                      {duplicateWorking ? <Loader2 className="w-4 h-4 animate-spin" /> : <PlusCircle className="w-4 h-4" />}
                      Send Suggestion
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                    Suggested location for the existing listing
                  </label>
                  <div className="space-y-2">
                    {PRIVACY_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const selected = privacyLevel === opt.value;
                      return (
                        <button
                          key={opt.value}
                          onClick={() => setPrivacyLevel(opt.value)}
                          className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer flex items-center gap-2.5 ${
                            selected ? "bg-amber-500/10 border-amber-500/40" : "bg-neutral-950/60 border-neutral-800 hover:border-neutral-700"
                          }`}
                        >
                          <Icon className={`w-4 h-4 shrink-0 ${selected ? "text-amber-500" : "text-neutral-500"}`} />
                          <span className={`text-xs font-bold ${selected ? "text-amber-500" : "text-neutral-300"}`}>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={locationLabel}
                    onChange={(e) => setLocationLabel(e.target.value)}
                    placeholder="e.g. Riverside neighborhood, downtown cafe..."
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-neutral-200 placeholder:text-neutral-600 focus:outline-none focus:border-amber-500/40"
                  />
                  <textarea
                    value={suggestionText}
                    onChange={(e) => setSuggestionText(e.target.value.slice(0, 500))}
                    rows={2}
                    placeholder="Optional note for the operator"
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-neutral-200 placeholder:text-neutral-600 focus:outline-none focus:border-amber-500/40 resize-none"
                  />
                  {error && <div className="text-[11px] text-red-400">{error}</div>}
                  <div className="flex gap-2">
                    <button
                      onClick={() => setDuplicateStep("warning")}
                      className="flex-1 bg-neutral-950 border border-neutral-800 text-neutral-400 text-xs font-bold py-3 rounded-xl cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      onClick={handleSubmitSuggestion}
                      disabled={duplicateWorking}
                      className="flex-1 flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-bold py-3 rounded-xl cursor-pointer disabled:opacity-50"
                    >
                      {duplicateWorking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Navigation className="w-4 h-4" />}
                      Send Suggestion
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      ) : !expanded ? (
        <button
          onClick={() => setExpanded(true)}
          className="w-full flex items-center justify-center gap-2 bg-amber-500/10 hover:bg-amber-500 text-amber-500 hover:text-neutral-950 border border-amber-500/20 hover:border-amber-600 text-xs font-bold py-3 rounded-xl transition-all cursor-pointer"
        >
          <Globe className="w-4 h-4" />
          <span>Share to Community Map</span>
        </button>
      ) : (
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Location Privacy</label>
            <div className="space-y-2">
              {PRIVACY_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const selected = privacyLevel === opt.value;
                return (
                  <button
                    key={opt.value}
                    onClick={() => setPrivacyLevel(opt.value)}
                    className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 ${
                      selected
                        ? "bg-amber-500/10 border-amber-500/40"
                        : "bg-neutral-950/60 border-neutral-800 hover:border-neutral-700"
                    }`}
                  >
                    <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${selected ? "text-amber-500" : "text-neutral-500"}`} />
                    <span>
                      <span className={`block text-xs font-bold ${selected ? "text-amber-500" : "text-neutral-300"}`}>
                        {opt.label}
                      </span>
                      <span className="block text-[11px] text-neutral-500 leading-snug mt-0.5">{opt.description}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
              Location Label (optional)
            </label>
            <input
              type="text"
              value={locationLabel}
              onChange={(e) => setLocationLabel(e.target.value)}
              placeholder="e.g. Riverside neighborhood, downtown cafe..."
              className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-neutral-200 placeholder:text-neutral-600 focus:outline-none focus:border-amber-500/40"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
              Public Note (optional, {publicNote.length}/{COMMUNITY_NOTE_MAX_LENGTH})
            </label>
            <textarea
              value={publicNote}
              onChange={(e) => setPublicNote(e.target.value.slice(0, COMMUNITY_NOTE_MAX_LENGTH))}
              placeholder="Anything you'd want another player to know. This is separate from your private notes — write something you're OK with strangers reading."
              rows={3}
              className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-neutral-200 placeholder:text-neutral-600 focus:outline-none focus:border-amber-500/40 resize-none"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs text-neutral-400 cursor-pointer">
            <input
              type="checkbox"
              checked={includePhotos}
              onChange={(e) => setIncludePhotos(e.target.checked)}
              className="w-4 h-4 accent-amber-500"
            />
            <span>Include up to 3 photos publicly</span>
            {!includePhotos && <ImageOff className="w-3.5 h-3.5 text-neutral-600" />}
          </label>
          {privacyLevel !== "hidden" && (
            <p className="text-[10px] text-neutral-600 leading-relaxed">
              Photos can reveal interior details of a home. Leave this off unless you're comfortable with strangers seeing it.
            </p>
          )}

          {error && (
            <div className="text-[11px] bg-red-500/5 border border-red-500/10 text-red-400 p-2.5 rounded-xl">{error}</div>
          )}

          <div className="flex gap-2">
            <button
              onClick={() => setExpanded(false)}
              disabled={isWorking}
              className="flex-1 bg-neutral-950 border border-neutral-800 hover:border-neutral-700 text-neutral-400 text-xs font-bold py-3 rounded-xl transition-all cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={handleShare}
              disabled={isWorking}
              className="flex-1 flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-bold py-3 rounded-xl transition-all cursor-pointer disabled:opacity-50"
            >
              {isWorking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
              <span>Publish to Community Map</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
