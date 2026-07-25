/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from "react";
import { Piano, formatDateMonthDayYear } from "../types";
import { detectLocation } from "../utils/geoLookup";
import CommunityShareCard from "./CommunityShareCard";
import { getModels } from "../dbRef";
import { RefModel } from "../dbRefTypes";
import { 
  ChevronLeft, 
  ChevronRight, 
  ArrowLeft, 
  Edit3, 
  Trash2, 
  Star, 
  Calendar, 
  MapPin, 
  Hash, 
  Settings, 
  Key, 
  Layers, 
  Heart,
  Eye,
  CheckCircle,
  FileText,
  Cpu,
  CloudUpload,
  CloudDownload,
  Cloud,
  Loader2,
  CheckCircle2,
  Wrench
} from "lucide-react";
import { 
  uploadIndividualPianoPhoto, 
  downloadAllCloudPhotosForPiano, 
  checkCloudPhotoAvailable, 
  getCurrentSession 
} from "../firebaseService";

interface PianoDetailProps {
  piano: Piano;
  pianos: Piano[]; // Full active list for Prev/Next navigation
  onEdit: (piano: Piano) => void;
  onDelete: (id: string) => Promise<void>;
  onClose: () => void;
  onSelectPiano: (piano: Piano) => void;
  onUpdatePiano?: (piano: Piano) => Promise<void> | void;
  onViewOnMap?: (piano: Piano) => void;
  onOpenTuningLog?: (piano: Piano) => void;
}

export default function PianoDetail({ piano, pianos, onEdit, onDelete, onClose, onSelectPiano, onUpdatePiano, onViewOnMap, onOpenTuningLog }: PianoDetailProps) {
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [matchedRefModel, setMatchedRefModel] = useState<RefModel | null>(null);

  const [session, setSession] = useState(getCurrentSession());
  const [cloudPhotoAvailable, setCloudPhotoAvailable] = useState<boolean>(!!piano.hasCloudPhotos);
  const [isSyncingPhoto, setIsSyncingPhoto] = useState(false);
  const [photoSyncMsg, setPhotoSyncMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const geoInfo = detectLocation(piano.latitude, piano.longitude);

  const photoCount = piano.photos?.length || 0;

  useEffect(() => {
    const sess = getCurrentSession();
    setSession(sess);
    setPhotoSyncMsg(null);
    setCloudPhotoAvailable(!!piano.hasCloudPhotos);

    if (sess.isLoggedIn && piano.id) {
      checkCloudPhotoAvailable(sess.username, piano.id).then((res) => {
        if (res.available) {
          setCloudPhotoAvailable(true);
        }
      });
    }
  }, [piano.id, piano.hasCloudPhotos]);

  const handleUploadPhoto = async () => {
    if (!session.isLoggedIn) {
      setPhotoSyncMsg({ type: "error", text: "Please sign in on the Sync screen to upload photos." });
      return;
    }
    if (!piano.photos || piano.photos.length === 0 || !piano.photos[activePhotoIndex]) {
      return;
    }

    setIsSyncingPhoto(true);
    setPhotoSyncMsg(null);

    try {
      const currentPhoto = piano.photos[activePhotoIndex];
      const result = await uploadIndividualPianoPhoto(
        session.username,
        piano.id!,
        activePhotoIndex,
        currentPhoto
      );

      const updatedPhotos = [...(piano.photos || [])];
      updatedPhotos[activePhotoIndex] = result.compressedDataUrl;

      const updatedPiano: Piano = {
        ...piano,
        photos: updatedPhotos,
        hasCloudPhotos: true,
        cloudPhotoCount: result.photoCount
      };

      if (onUpdatePiano) {
        await onUpdatePiano(updatedPiano);
      } else {
        onSelectPiano(updatedPiano);
      }

      setCloudPhotoAvailable(true);
      setPhotoSyncMsg({
        type: "success",
        text: "Photo compressed & saved automatically to piano on this device!"
      });
    } catch (err: any) {
      console.error("Failed to upload photo:", err);
      setPhotoSyncMsg({
        type: "error",
        text: err.message || "Failed to upload photo to cloud."
      });
    } finally {
      setIsSyncingPhoto(false);
    }
  };

  const handleDownloadPhotos = async () => {
    if (!session.isLoggedIn) {
      setPhotoSyncMsg({ type: "error", text: "Please sign in on the Sync screen to download photos." });
      return;
    }

    setIsSyncingPhoto(true);
    setPhotoSyncMsg(null);

    try {
      const downloadedUrls = await downloadAllCloudPhotosForPiano(session.username, piano.id!);
      const existingPhotos = piano.photos || [];
      const combinedPhotos = [...existingPhotos];

      downloadedUrls.forEach((url) => {
        if (!combinedPhotos.includes(url)) {
          combinedPhotos.push(url);
        }
      });

      const updatedPiano: Piano = {
        ...piano,
        photos: combinedPhotos.length > 0 ? combinedPhotos : downloadedUrls,
        hasCloudPhotos: true
      };

      if (onUpdatePiano) {
        await onUpdatePiano(updatedPiano);
      } else {
        onSelectPiano(updatedPiano);
      }

      setActivePhotoIndex(0);
      setPhotoSyncMsg({
        type: "success",
        text: "Picture synced and saved automatically to piano on this device!"
      });
    } catch (err: any) {
      console.error("Failed to download photos:", err);
      setPhotoSyncMsg({
        type: "error",
        text: err.message || "Failed to download photo from cloud."
      });
    } finally {
      setIsSyncingPhoto(false);
    }
  };

  useEffect(() => {
    let active = true;
    const findMatchedModel = async () => {
      try {
        const models = await getModels(piano.brand);
        if (!active) return;
        
        const userModelLower = piano.model.toLowerCase().trim();
        const matched = models.find(m => {
          const refModelLower = m.modelName.toLowerCase().trim();
          return refModelLower === userModelLower || 
                 refModelLower.includes(userModelLower) || 
                 userModelLower.includes(refModelLower);
        });
        
        if (matched) {
          setMatchedRefModel(matched);
        } else {
          setMatchedRefModel(null);
        }
      } catch (err) {
        console.error("Failed to fetch matching reference model for price display", err);
      }
    };
    
    findMatchedModel();
    return () => {
      active = false;
    };
  }, [piano.brand, piano.model]);

  // Find index of current piano in the active collection list
  const currentIndex = pianos.findIndex((p) => p.id === piano.id);
  const hasPrevious = currentIndex > 0;
  const hasNext = currentIndex < pianos.length - 1;

  const navigatePrevious = () => {
    if (hasPrevious) {
      onSelectPiano(pianos[currentIndex - 1]);
      setActivePhotoIndex(0);
    }
  };

  const navigateNext = () => {
    if (hasNext) {
      onSelectPiano(pianos[currentIndex + 1]);
      setActivePhotoIndex(0);
    }
  };

  const handleDelete = async () => {
    if (piano.id) {
      await onDelete(piano.id);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto pb-16 animate-page-enter" id="piano-detail">
      
      {/* 1. Top Navbar (Elegant Showroom Back Button + Prev/Next) */}
      <div className="flex items-center justify-between border-b border-neutral-800 pb-5">
        <button
          onClick={onClose}
          className="flex items-center gap-2.5 text-neutral-400 hover:text-amber-500 transition-all text-xs font-bold uppercase tracking-wider cursor-pointer group"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1.5 transition-transform text-amber-500" />
          <span>Back to Museum Showcase</span>
        </button>

        {/* Previous / Next navigation */}
        <div className="flex items-center gap-2">
          <button
            onClick={navigatePrevious}
            disabled={!hasPrevious}
            className="p-2 rounded-xl border border-neutral-800 hover:border-amber-500/30 bg-neutral-900/50 hover:bg-neutral-900 text-neutral-400 hover:text-amber-500 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
            title="Previous Piano"
          >
            <ChevronLeft className="w-4.5 h-4.5" />
          </button>
          <span className="text-xs font-mono font-bold text-neutral-500 px-3 bg-neutral-950 py-1.5 rounded-lg border border-neutral-805">
            {currentIndex + 1} <span className="text-neutral-600">/</span> {pianos.length}
          </span>
          <button
            onClick={navigateNext}
            disabled={!hasNext}
            className="p-2 rounded-xl border border-neutral-800 hover:border-amber-500/30 bg-neutral-900/50 hover:bg-neutral-900 text-neutral-400 hover:text-amber-500 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
            title="Next Piano"
          >
            <ChevronRight className="w-4.5 h-4.5" />
          </button>
        </div>
      </div>

      {/* 2. Main Detail Layout */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
        
        {/* LEFT COLUMN: Premium Frame Gallery */}
        <div className="space-y-4">
          
          {/* Portrait Framed Screen */}
          <div className="relative aspect-[4/3] w-full bg-neutral-950 rounded-2xl overflow-hidden border border-neutral-800 p-1 flex items-center justify-center museum-glow shadow-2xl">
            <div className="w-full h-full rounded-xl overflow-hidden relative flex items-center justify-center bg-neutral-900">
              {photoCount > 0 ? (
                <>
                  <img
                    src={piano.photos[activePhotoIndex]}
                    alt={`${piano.brand} ${piano.model}`}
                    className="w-full h-full object-cover select-none animate-fade-in"
                    referrerPolicy="no-referrer"
                  />
                  
                  {/* Gallery Overlays */}
                  {photoCount > 1 && (
                    <>
                      <button
                        onClick={() => setActivePhotoIndex((prev) => (prev > 0 ? prev - 1 : photoCount - 1))}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 p-2 rounded-full bg-neutral-950/80 hover:bg-amber-500 border border-neutral-800 hover:border-amber-600 text-neutral-300 hover:text-neutral-950 transition-all cursor-pointer"
                      >
                        <ChevronLeft className="w-4.5 h-4.5 stroke-[2.5]" />
                      </button>
                      <button
                        onClick={() => setActivePhotoIndex((prev) => (prev < photoCount - 1 ? prev + 1 : 0))}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 p-2 rounded-full bg-neutral-950/80 hover:bg-amber-500 border border-neutral-800 hover:border-amber-600 text-neutral-300 hover:text-neutral-950 transition-all cursor-pointer"
                      >
                        <ChevronRight className="w-4.5 h-4.5 stroke-[2.5]" />
                      </button>

                      {/* Dots indicators */}
                      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1.5 bg-neutral-950/80 px-3 py-1.5 rounded-full border border-neutral-800/85">
                        {piano.photos.map((_, idx) => (
                          <button
                            key={idx}
                            onClick={() => setActivePhotoIndex(idx)}
                            className={`w-1.5 h-1.5 rounded-full transition-all focus:outline-none ${
                              idx === activePhotoIndex ? "bg-amber-500 w-3.5" : "bg-neutral-600 hover:bg-neutral-400"
                            }`}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </>
              ) : (
                /* High-End Portrait Keybed Fallback representation */
                <div className="w-full h-full flex flex-col justify-between bg-stone-950 relative overflow-hidden select-none">
                  <div className="flex-1 flex flex-col justify-center items-center p-6 relative z-10">
                    <span className="text-[9px] font-mono font-bold text-amber-500 uppercase tracking-widest bg-amber-500/10 border border-amber-500/20 px-3 py-1 rounded-md inline-block mb-3">
                      Exhibition Record
                    </span>
                    <h3 className="font-serif text-3xl font-bold tracking-wide text-neutral-100 keep-text-white text-center">{piano.brand}</h3>
                    <p className="text-xs text-neutral-400 keep-text-light-gray font-mono uppercase tracking-widest mt-1">Model {piano.model}</p>
                    
                    {cloudPhotoAvailable || piano.hasCloudPhotos ? (
                      <div className="mt-3 bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 text-center space-y-2 z-20 max-w-[260px]">
                        <div className="flex items-center justify-center gap-1.5 text-amber-400 text-xs font-bold">
                          <Cloud className="w-4 h-4 animate-bounce" />
                          <span>Picture available to sync</span>
                        </div>
                        <button
                          onClick={handleDownloadPhotos}
                          disabled={isSyncingPhoto}
                          className="w-full flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-400 text-neutral-950 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shadow-md disabled:opacity-50"
                        >
                          {isSyncingPhoto ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <CloudDownload className="w-3.5 h-3.5" />
                          )}
                          <span>Sync Picture to Device</span>
                        </button>
                      </div>
                    ) : (
                      <p className="text-[10px] text-neutral-500 bg-neutral-950/80 border border-neutral-800/60 px-4 py-2.5 rounded-xl font-mono mt-4 max-w-[240px] mx-auto leading-relaxed text-center">
                        Photos are stored locally on this device's curator vault.
                      </p>
                    )}
                  </div>

                  {/* Beautiful proportional piano keys (C to C, 2 Octaves) */}
                  <div className="w-full h-[35%] relative border-t border-stone-800/85">
                    <div className="absolute inset-0 flex">
                      {Array.from({ length: 15 }).map((_, index) => (
                        <div 
                          key={index} 
                          className="flex-1 bg-gradient-to-b from-stone-100 to-white border-r border-stone-300 last:border-r-0 rounded-b-[1px] shadow-[inset_0_-2px_2px_rgba(0,0,0,0.1),0_1px_1px_rgba(0,0,0,0.15)]"
                        />
                      ))}
                    </div>
                    {[1, 2, 4, 5, 6, 8, 9, 11, 12, 13].map((boundaryIndex) => {
                      const leftPercent = (boundaryIndex * 100) / 15;
                      return (
                        <div
                          key={boundaryIndex}
                          className="absolute top-0 bg-gradient-to-b from-stone-800 via-stone-900 to-neutral-950 rounded-b-[2px] shadow-[0_1.5px_2px_rgba(0,0,0,0.35)]"
                          style={{
                            left: `calc(${leftPercent}% - 1.85%)`,
                            width: "3.7%",
                            height: "60%",
                            zIndex: 10,
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Favorites Gold Tag */}
              {piano.favorite && (
                <div className="absolute top-4 right-4 bg-amber-500 border border-amber-600 p-2 rounded-full text-neutral-950 shadow-md">
                  <Star className="w-4 h-4 fill-neutral-950 text-neutral-950" />
                </div>
              )}
            </div>
          </div>

          {/* Sub Gallery Previews */}
          {photoCount > 1 && (
            <div className="grid grid-cols-5 gap-2.5 pt-1">
              {piano.photos.map((photo, index) => (
                <button
                  key={index}
                  onClick={() => setActivePhotoIndex(index)}
                  className={`aspect-square rounded-xl overflow-hidden border transition-all ${
                    index === activePhotoIndex
                      ? "border-amber-500 scale-95 ring-2 ring-amber-500/20"
                      : "border-neutral-800 hover:border-neutral-700"
                  }`}
                >
                  <img
                    src={photo}
                    alt="Preview thumbnail"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </button>
              ))}
            </div>
          )}

          {/* Simplified Single Photo Sync Button */}
          <div className="pt-1">
            <button
              onClick={() => {
                if (photoCount > 0) {
                  handleUploadPhoto();
                } else if (cloudPhotoAvailable || piano.hasCloudPhotos) {
                  handleDownloadPhotos();
                } else {
                  setPhotoSyncMsg({ type: "error", text: "Add a photo to this piano first to sync." });
                }
              }}
              disabled={isSyncingPhoto || photoSyncMsg?.type === "success"}
              className={`w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-bold text-xs transition-all cursor-pointer shadow-md ${
                photoSyncMsg?.type === "success"
                  ? "bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 cursor-default"
                  : "bg-amber-500 hover:bg-amber-400 text-neutral-950 disabled:opacity-60"
              }`}
            >
              {isSyncingPhoto ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-neutral-950" />
                  <span>Syncing...</span>
                </>
              ) : photoSyncMsg?.type === "success" ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>Synced</span>
                </>
              ) : (
                <>
                  <CloudUpload className="w-4 h-4" />
                  <span>Sync Photo to Cloud</span>
                </>
              )}
            </button>

            {photoSyncMsg && photoSyncMsg.type === "error" && (
              <p className="mt-2 text-center text-xs font-mono text-rose-400 bg-rose-500/10 border border-rose-500/20 py-2 px-3 rounded-lg">
                {photoSyncMsg.text}
              </p>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Museum Exhibition Specs & Notes */}
        <div className="space-y-6 text-left">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[9px] font-mono font-black text-amber-500 uppercase tracking-widest bg-amber-500/10 border border-amber-500/20 px-3 py-1 rounded-full">
                {piano.type}
              </span>
              <span className="text-[9px] font-mono font-bold text-neutral-400 uppercase tracking-widest bg-neutral-900 border border-neutral-800 px-3 py-1 rounded-full">
                {piano.condition} CONDITION
              </span>
            </div>

            <h1 className="text-4xl font-serif font-bold text-neutral-100 tracking-wide">{piano.brand}</h1>
            <p className="text-lg text-neutral-400 font-sans font-semibold">Model {piano.model}</p>
          </div>

          {/* Matching Reference Catalog Appraisal */}
          {matchedRefModel?.estimatedPriceMin !== undefined && matchedRefModel?.estimatedPriceMax !== undefined && (
            <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-2xl p-5 space-y-2 relative overflow-hidden animate-page-enter">
              <div className="absolute top-0 right-0 p-3 opacity-[0.03]">
                <FileText className="w-12 h-12 text-emerald-400" />
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span className="text-[10px] font-mono font-bold text-emerald-400 uppercase tracking-widest">
                  Estimated Catalog Value
                </span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-serif font-black text-emerald-400">
                  {new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(matchedRefModel.estimatedPriceMin)}
                </span>
                <span className="text-sm font-semibold text-neutral-500">—</span>
                <span className="text-2xl font-serif font-black text-emerald-400">
                  {new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(matchedRefModel.estimatedPriceMax)}
                </span>
                {matchedRefModel.priceYear && (
                  <span className="text-xs text-neutral-500 font-mono ml-2">({matchedRefModel.priceYear})</span>
                )}
              </div>
              <p className="text-[10px] text-neutral-400 leading-normal font-sans pt-1.5 border-t border-emerald-500/10">
                Matched automatically with catalog sheets for **{matchedRefModel.brand} {matchedRefModel.modelName}**. Actual retail and appraisal values are subject to regional supply, action playability, and cabinet finish quality.
              </p>
            </div>
          )}

          {/* Core Specs Grid */}
          <div className="grid grid-cols-2 gap-4 bg-neutral-900 border border-neutral-800 rounded-2xl p-5">
            {/* Year */}
            {piano.year && (
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-amber-500">
                  <Calendar className="w-4.5 h-4.5" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-[9px] text-neutral-500 uppercase tracking-wider font-bold">Build Year</div>
                  <div className="text-sm text-neutral-200 font-bold font-mono">{piano.year}</div>
                </div>
              </div>
            )}

            {/* Serial Number */}
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-amber-500">
                <Hash className="w-4.5 h-4.5" />
              </div>
              <div className="space-y-0.5">
                <div className="text-[9px] text-neutral-500 uppercase tracking-wider font-bold">Serial Number</div>
                <div className="text-sm text-neutral-200 font-bold font-mono truncate max-w-[130px]" title={piano.serialNumber}>
                  {piano.serialNumber || "Unmarked"}
                </div>
              </div>
            </div>

            {/* Size */}
            {piano.size && (
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-amber-500">
                  <Layers className="w-4.5 h-4.5" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-[9px] text-neutral-500 uppercase tracking-wider font-bold">Cabinet Dimension</div>
                  <div className="text-sm text-neutral-200 font-bold">{piano.size}</div>
                </div>
              </div>
            )}

            {/* Finish color */}
            {piano.finishColor && (
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-amber-500">
                  <Settings className="w-4.5 h-4.5" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-[9px] text-neutral-500 uppercase tracking-wider font-bold">Finish Shell</div>
                  <div className="text-sm text-neutral-200 font-bold truncate max-w-[130px]" title={piano.finishColor}>
                    {piano.finishColor}
                  </div>
                </div>
              </div>
            )}

            {/* Keys count */}
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-amber-500">
                <Key className="w-4.5 h-4.5" />
              </div>
              <div className="space-y-0.5">
                <div className="text-[9px] text-neutral-500 uppercase tracking-wider font-bold">Keyboard Keys</div>
                <div className="text-sm text-neutral-200 font-bold font-mono">{piano.keys || 88} Keys</div>
              </div>
            </div>

            {/* Pedals count */}
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-amber-500">
                <Layers className="w-4.5 h-4.5" />
              </div>
              <div className="space-y-0.5">
                <div className="text-[9px] text-neutral-500 uppercase tracking-wider font-bold">Pedal Lyre</div>
                <div className="text-sm text-neutral-200 font-bold font-mono">{piano.pedals} Pedals</div>
              </div>
            </div>
          </div>

          {/* Rating, Seen/Played status */}
          <div className="space-y-4 bg-neutral-900 border border-neutral-805 p-5 rounded-2xl">
            {/* Location */}
            {piano.location ? (
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="text-[9px] text-neutral-500 uppercase tracking-wider font-bold">Museum Showroom Location</div>
                  <div className="text-sm text-neutral-200 font-bold leading-normal">{piano.location}</div>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-3 text-neutral-600 italic">
                <MapPin className="w-5 h-5 text-neutral-800 flex-shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="text-[9px] text-neutral-700 uppercase tracking-wider font-bold">Museum Showroom Location</div>
                  <div className="text-sm">Location unlogged</div>
                </div>
              </div>
            )}

            {/* Geotagged Pin Indicator with View on Map option */}
            {piano.latitude !== undefined && piano.longitude !== undefined && onViewOnMap && (
              <div className="space-y-2 mt-1.5">
                <div className="flex items-center justify-between bg-neutral-950/60 border border-neutral-800/80 rounded-xl p-3 text-left">
                  <div className="flex items-center gap-2">
                    <span className="flex h-2 w-2 relative">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                    <span className="text-[10px] font-mono text-neutral-400">
                      Geotagged Pin ({piano.latitude.toFixed(4)}, {piano.longitude.toFixed(4)})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onViewOnMap(piano)}
                    className="px-2.5 py-1 bg-amber-500/10 hover:bg-amber-500 border border-amber-500/15 hover:border-amber-600 text-amber-500 hover:text-neutral-950 font-bold rounded-lg text-[10px] transition-all cursor-pointer"
                  >
                    View on Map
                  </button>
                </div>
                {geoInfo.country !== "Unknown" && (
                  <div className="text-[11px] bg-amber-500/5 border border-amber-500/10 text-amber-400 p-2.5 rounded-xl flex items-center gap-2 text-left">
                    <span className="text-sm">📍</span>
                    <div className="flex-1 leading-normal">
                      <span className="font-bold text-neutral-400">Offline Resolved: </span>
                      <span className="text-neutral-200 font-medium">{geoInfo.formatted}</span>
                      {geoInfo.stateCode && (
                        <span className="ml-1.5 bg-amber-500/20 text-[9px] font-mono px-1 py-0.5 rounded font-bold uppercase tracking-wider">
                          {geoInfo.stateCode}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Status Checks */}
            <div className="grid grid-cols-2 gap-4 border-t border-neutral-800/60 pt-4">
              <div className="flex items-center gap-2.5">
                <div className={`p-2 rounded-xl border ${piano.seen ? "bg-amber-500/10 border-amber-500/15 text-amber-500" : "bg-neutral-950 border-neutral-805 text-neutral-600"}`}>
                  <Eye className="w-4.5 h-4.5" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-[9px] text-neutral-500 uppercase tracking-wider font-bold">Sightings Log</div>
                  <div className="text-xs text-neutral-300 font-bold font-mono">
                    {piano.seen ? formatDateMonthDayYear(piano.dateSeen) : "No"}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <div className={`p-2 rounded-xl border ${piano.played ? "bg-emerald-500/10 border-emerald-500/15 text-emerald-500" : "bg-neutral-950 border-neutral-805 text-neutral-600"}`}>
                  <CheckCircle className="w-4.5 h-4.5" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-[9px] text-neutral-500 uppercase tracking-wider font-bold">Tested Acoustics</div>
                  <div className="text-xs text-neutral-300 font-bold font-mono">
                    {piano.played ? formatDateMonthDayYear(piano.datePlayed) : "No"}
                  </div>
                </div>
              </div>
            </div>

            {/* Rating Hearts */}
            <div className="flex items-center justify-between border-t border-neutral-800/60 pt-4">
              <span className="text-[9px] text-neutral-500 uppercase tracking-wider font-bold">Curator Rating</span>
              <div className="flex items-center gap-1">
                {Array.from({ length: 10 }).map((_, i) => (
                  <Heart
                    key={i}
                    className={`w-4 h-4 transition-transform hover:scale-110 ${
                      i < piano.rating
                        ? "fill-amber-500 text-amber-500"
                        : "text-neutral-700"
                    }`}
                  />
                ))}
                <span className="text-xs font-mono font-black text-neutral-300 pl-2">{piano.rating}/10</span>
              </div>
            </div>
          </div>

          {/* Digital Technical specs section */}
          {(piano.type === "Digital" || piano.type === "Digital Piano") && (
            <div className="space-y-4 bg-neutral-900 border border-neutral-800 p-5 rounded-2xl" id="digital-piano-specs-display">
              <div className="flex items-center gap-2 border-b border-neutral-800 pb-3">
                <Cpu className="w-5 h-5 text-amber-500 stroke-[1.8]" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-300">Digital Processor Specifications</h3>
              </div>

              {/* Keyboard, speakers & cabinet */}
              <div className="grid grid-cols-2 gap-x-4 gap-y-3.5 text-xs">
                {piano.series && (
                  <div className="space-y-0.5">
                    <span className="text-neutral-500 font-bold text-[10px] uppercase">Series Family</span>
                    <p className="text-neutral-200 font-semibold">{piano.series}</p>
                  </div>
                )}
                <div className="space-y-0.5">
                  <span className="text-neutral-500 font-bold text-[10px] uppercase">Key Action Hammer</span>
                  <p className="text-neutral-200 font-semibold">{piano.keyAction || "Weighted Action"}</p>
                </div>
                {piano.keyMaterial && (
                  <div className="space-y-0.5">
                    <span className="text-neutral-500 font-bold text-[10px] uppercase">Keycap Material</span>
                    <p className="text-neutral-200 font-semibold">{piano.keyMaterial}</p>
                  </div>
                )}
                <div className="space-y-0.5">
                  <span className="text-neutral-500 font-bold text-[10px] uppercase">Acoustic Speakers</span>
                  <p className="text-neutral-200 font-semibold">{piano.hasSpeakers !== false ? "Yes, built-in" : "No, auxiliary needed"}</p>
                </div>
                {piano.cabinetStyle && (
                  <div className="space-y-0.5">
                    <span className="text-neutral-500 font-bold text-[10px] uppercase">Cabinet Housing</span>
                    <p className="text-neutral-200 font-semibold">{piano.cabinetStyle}</p>
                  </div>
                )}
              </div>

              {/* Connectivity */}
              <div className="space-y-2.5 pt-3.5 border-t border-neutral-800/60">
                <span className="text-[9px] text-neutral-500 uppercase tracking-wider font-bold block">Connectivity Bus & Ports</span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { key: "midi", label: "MIDI Interface" },
                    { key: "usbMidi", label: "USB MIDI" },
                    { key: "usbAudio", label: "USB Audio Card" },
                    { key: "bluetoothMidi", label: "Bluetooth MIDI" },
                    { key: "bluetoothAudio", label: "Bluetooth Audio" },
                    { key: "wifi", label: "Wi-Fi Hub" },
                    { key: "lineOut", label: "Stereo Line Out" },
                    { key: "lineIn", label: "Stereo Line In" },
                    { key: "headphoneJacks", label: "Dual Headphones" },
                    { key: "microphoneInput", label: "Curator Mic In" },
                    { key: "sustainPedalInput", label: "Sustain Jack" },
                    { key: "triplePedalSupport", label: "Triple Lyre" }
                  ]
                    .filter((item) => !!(piano as any)[item.key])
                    .map((item) => (
                      <span
                        key={item.key}
                        className="bg-neutral-950 border border-neutral-805 text-amber-500 text-[10px] font-mono px-2.5 py-1 rounded-md"
                      >
                        ● {item.label}
                      </span>
                    ))}
                  {[
                    { key: "midi" },
                    { key: "usbMidi" },
                    { key: "usbAudio" },
                    { key: "bluetoothMidi" },
                    { key: "bluetoothAudio" },
                    { key: "wifi" },
                    { key: "lineOut" },
                    { key: "lineIn" },
                    { key: "headphoneJacks" },
                    { key: "microphoneInput" },
                    { key: "sustainPedalInput" },
                    { key: "triplePedalSupport" }
                  ].filter((item) => !!(piano as any)[item.key]).length === 0 && (
                    <span className="text-neutral-600 italic text-[10px]">No auxiliary connectivity registered</span>
                  )}
                </div>
              </div>

              {/* Software Features */}
              <div className="space-y-2.5 pt-3.5 border-t border-neutral-800/60">
                <span className="text-[9px] text-neutral-500 uppercase tracking-wider font-bold block">Embedded Software Features</span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { key: "touchScreen", label: "Capacitive Touch Screen" },
                    { key: "lcdDisplay", label: "Showroom LCD Display" },
                    { key: "recordingFunction", label: "Exhibition Recording" },
                    { key: "metronome", label: "Internal Metronome" },
                    { key: "rhythmStyles", label: "Rhythm Patterns" },
                    { key: "autoAccompaniment", label: "Auto Accompanist" },
                    { key: "splitMode", label: "Keyboard Split" },
                    { key: "dualVoice", label: "Dual Voices" },
                    { key: "layerMode", label: "Layer Modes" },
                    { key: "lessonMode", label: "Integrated Tutor" },
                    { key: "transpose", label: "Acoustic Transposer" },
                    { key: "tuningAdjustment", label: "Tuning Adjuster" }
                  ]
                    .filter((item) => !!(piano as any)[item.key])
                    .map((item) => (
                      <span
                        key={item.key}
                        className="bg-neutral-950 border border-neutral-805 text-amber-500 text-[10px] font-mono px-2.5 py-1 rounded-md"
                      >
                        ✓ {item.label}
                      </span>
                    ))}
                  {[
                    { key: "touchScreen" },
                    { key: "lcdDisplay" },
                    { key: "recordingFunction" },
                    { key: "metronome" },
                    { key: "rhythmStyles" },
                    { key: "autoAccompaniment" },
                    { key: "splitMode" },
                    { key: "dualVoice" },
                    { key: "layerMode" },
                    { key: "lessonMode" },
                    { key: "transpose" },
                    { key: "tuningAdjustment" }
                  ].filter((item) => !!(piano as any)[item.key]).length === 0 && (
                    <span className="text-neutral-600 italic text-[10px]">No software utilities registered</span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Tuning History Logs */}
          <div className="space-y-3 bg-neutral-900 border border-neutral-800 p-5 rounded-2xl">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
              <div className="flex items-center gap-2">
                <Wrench className="w-5 h-5 text-amber-500" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-300">Tuning Log History</h3>
              </div>
              {onOpenTuningLog && (
                <button
                  onClick={() => onOpenTuningLog(piano)}
                  className="px-3 py-1 bg-amber-500/10 hover:bg-amber-500 text-amber-500 hover:text-neutral-950 border border-amber-500/20 hover:border-amber-600 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>Edit Tuning Log</span>
                </button>
              )}
            </div>

            <div className="space-y-2">
              {(piano.tuningLogs && piano.tuningLogs.length > 0) ? (
                piano.tuningLogs.map((log, idx) => (
                  <div key={log.id || idx} className="bg-neutral-950 p-3 rounded-xl border border-neutral-800 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2.5">
                      <CheckCircle className="w-4 h-4 text-emerald-400" />
                      <span className="font-mono font-bold text-neutral-200">{formatDateMonthDayYear(log.dateTuned)}</span>
                      {log.notes && (
                        <span className="text-neutral-400 italic font-sans">— {log.notes}</span>
                      )}
                    </div>
                    <span className="text-[10px] uppercase font-mono text-amber-500 bg-amber-500/10 border border-amber-500/20 px-2.5 py-0.5 rounded font-bold">Tuned</span>
                  </div>
                ))
              ) : piano.tuned ? (
                <div className="bg-neutral-950 p-3 rounded-xl border border-neutral-800 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle className="w-4 h-4 text-emerald-400" />
                    <span className="text-neutral-300 font-medium">Marked as tuned</span>
                  </div>
                  <span className="text-[10px] uppercase font-mono text-amber-500 bg-amber-500/10 border border-amber-500/20 px-2.5 py-0.5 rounded font-bold">Tuned</span>
                </div>
              ) : (
                <div className="bg-neutral-950 p-3 rounded-xl border border-neutral-800 flex items-center justify-between text-xs text-neutral-500">
                  <span>No tuning sessions recorded for this specimen.</span>
                  {onOpenTuningLog && (
                    <button
                      onClick={() => onOpenTuningLog(piano)}
                      className="text-amber-500 hover:underline font-bold text-xs"
                    >
                      + Add Tuning Log
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Community Map sharing */}
          <CommunityShareCard piano={piano} onUpdatePiano={onUpdatePiano} />

          {/* Repertoire Notes Description */}
          {piano.notes && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs text-neutral-400 font-bold border-b border-neutral-800 pb-2">
                <FileText className="w-4.5 h-4.5 text-amber-500" />
                <span>EXHIBITION CURATOR NOTES</span>
              </div>
              <p className="text-sm text-neutral-300 leading-relaxed italic bg-neutral-900/40 p-4 border border-neutral-800 rounded-xl relative">
                <span className="text-3xl text-amber-500/15 font-serif absolute top-1.5 left-2 select-none">“</span>
                <span className="pl-4.5 block relative z-10">{piano.notes}</span>
              </p>
            </div>
          )}

          {/* Tags */}
          {piano.tags && piano.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {piano.tags.map((tag) => (
                <span
                  key={tag}
                  className="bg-neutral-900 hover:bg-neutral-850 text-neutral-400 text-[10px] font-mono tracking-widest uppercase px-3 py-1.5 rounded-full border border-neutral-800 transition-colors"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}

          {/* Actions panel */}
          <div className="pt-5 flex gap-3 border-t border-neutral-800">
            <button
              onClick={() => onEdit(piano)}
              className="flex-1 flex items-center justify-center gap-2 bg-neutral-900 hover:bg-neutral-850 text-neutral-200 hover:text-amber-500 text-xs font-bold py-3.5 rounded-xl border border-neutral-800 hover:border-amber-500/20 transition-all cursor-pointer shadow-sm active:scale-95"
            >
              <Edit3 className="w-4 h-4 text-amber-500" />
              <span>Edit Record Details</span>
            </button>

            {showDeleteConfirm ? (
              <div className="flex-1 flex items-center gap-2">
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="flex-1 bg-neutral-950 border border-neutral-800 hover:border-neutral-700 text-neutral-400 text-xs font-bold py-3.5 rounded-xl transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  className="flex-1 bg-red-600 hover:bg-red-700 text-neutral-950 text-xs font-bold py-3.5 rounded-xl transition-all cursor-pointer"
                >
                  Wipe Record
                </button>
              </div>
            ) : (
              <button
                onClick={() => setShowDeleteConfirm(true)}
                className="flex-1 flex items-center justify-center gap-2 bg-neutral-950 hover:bg-red-950/20 hover:text-red-400 text-neutral-500 text-xs font-bold py-3.5 rounded-xl border border-neutral-800 hover:border-red-600/30 transition-all cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete Specimen</span>
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
