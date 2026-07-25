/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, useEffect } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import Supercluster from "supercluster";
import { PublicPianoListing, CommunityRole } from "../types";
import { fetchCommunityPianos, reportCommunityPiano, getCurrentUserRole, removeCommunityListingAdmin } from "../firebaseService";
import { CommunityModeration } from "./CommunityModeration";
import { Loader2, RefreshCw, EyeOff, Flag, X, AlertTriangle, ShieldCheck, Music, Plus, Minus, RotateCcw, MapPin, ShieldAlert, Compass } from "lucide-react";

const LIGHT_STYLE: any = {
  version: 8,
  sources: {
    "raster-tiles": {
      type: "raster",
      tiles: [
        "https://a.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png",
        "https://b.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png",
        "https://c.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png",
        "https://d.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png"
      ],
      tileSize: 256,
      attribution: "© OpenStreetMap contributors, © CARTO",
    },
  },
  layers: [{ id: "simple-tiles", type: "raster", source: "raster-tiles", minzoom: 0, maxzoom: 20 }],
};

const DARK_STYLE: any = {
  version: 8,
  sources: {
    "raster-tiles": {
      type: "raster",
      tiles: [
        "https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png",
        "https://b.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png",
        "https://c.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png",
        "https://d.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png"
      ],
      tileSize: 256,
      attribution: "© OpenStreetMap contributors, © CARTO",
    },
  },
  layers: [{ id: "simple-tiles", type: "raster", source: "raster-tiles", minzoom: 0, maxzoom: 20 }],
};

const REPORT_REASONS = [
  "Inappropriate content",
  "Unsafe or misleading location",
  "This is not a real piano listing",
  "Spam or duplicate",
  "Other",
];

export default function CommunityMap() {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const clusterIndexRef = useRef<Supercluster<{ listingId: string }> | null>(null);
  const renderRef = useRef<() => void>(() => {});

  const [listings, setListings] = useState<PublicPianoListing[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [userRole, setUserRole] = useState<CommunityRole>("user");
  const [mainTab, setMainTab] = useState<"map" | "moderation">("map");

  const [reportTarget, setReportTarget] = useState<PublicPianoListing | null>(null);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState("");
  const [reportStatus, setReportStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [isLightMode, setIsLightMode] = useState(() => {
    return typeof document !== "undefined" && document.documentElement.classList.contains("light");
  });

  const loadListings = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [data, roleData] = await Promise.all([
        fetchCommunityPianos(),
        getCurrentUserRole()
      ]);
      setListings(data);
      setUserRole(roleData.role);
    } catch (e: any) {
      setError(e?.message || "Couldn't load the Community Map right now.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadListings();
  }, []);

  // Sync theme changes
  useEffect(() => {
    const observer = new MutationObserver(() => {
      const isLight = document.documentElement.classList.contains("light");
      setIsLightMode(isLight);
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  // Switch style on theme change
  useEffect(() => {
    if (mapRef.current) {
      mapRef.current.setStyle(isLightMode ? LIGHT_STYLE : DARK_STYLE);
    }
  }, [isLightMode]);

  // Initialize map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: isLightMode ? LIGHT_STYLE : DARK_STYLE,
      center: [-98.5, 39.8],
      zoom: 3.2,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    mapRef.current = map;

    map.on("load", () => {
      map.resize();
      renderRef.current();
    });
    map.on("moveend", () => renderRef.current());
    map.on("zoomend", () => renderRef.current());

    const resizeObserver = new ResizeObserver(() => {
      if (mapRef.current) {
        mapRef.current.resize();
      }
    });
    resizeObserver.observe(mapContainerRef.current);

    // Initial resize trigger
    const timer = setTimeout(() => {
      map.resize();
    }, 150);

    return () => {
      clearTimeout(timer);
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Zoom controls
  const zoomIn = () => mapRef.current?.zoomIn();
  const zoomOut = () => mapRef.current?.zoomOut();
  const resetViewport = () => {
    if (mapRef.current) {
      mapRef.current.flyTo({ center: [-98.5, 39.8], zoom: 3.2 });
    }
  };

  const handleFocusPianoOnMap = (pianoId: string) => {
    const listing = listings.find((l) => l.id === pianoId);
    if (!listing) {
      alert("Piano listing not found.");
      return;
    }
    if (listing.latitude == null || listing.longitude == null || listing.privacyLevel === "hidden") {
      alert("This piano listing does not have a public location on the map.");
      return;
    }

    setMainTab("map");

    setTimeout(() => {
      if (mapRef.current) {
        mapRef.current.flyTo({
          center: [listing.longitude as number, listing.latitude as number],
          zoom: 14,
          essential: true,
        });

        // Find marker and open popup
        const targetMarker = markersRef.current.find((m) => (m as any)._pianoListingId === pianoId);
        if (targetMarker) {
          // Close open popups first
          markersRef.current.forEach((m) => {
            const p = m.getPopup();
            if (p && p.isOpen()) p.remove();
          });

          const popup = targetMarker.getPopup();
          if (popup) {
            popup.addTo(mapRef.current);
          }
        }
      }
    }, 150);
  };

  // Rebuild the cluster index whenever listings change, then render for the current view
  useEffect(() => {
    const pinned = listings.filter((l) => l.privacyLevel !== "hidden" && l.latitude != null && l.longitude != null);

    const index = new Supercluster<{ listingId: string }>({ radius: 50, maxZoom: 16 });
    index.load(
      pinned.map((l) => ({
        type: "Feature",
        properties: { listingId: l.id },
        geometry: { type: "Point", coordinates: [l.longitude as number, l.latitude as number] },
      }))
    );
    clusterIndexRef.current = index;

    const isOperatorOrManager = userRole === "operator" || userRole === "manager";

    const renderClusters = () => {
      const map = mapRef.current;
      const clusterIndex = clusterIndexRef.current;
      if (!map || !clusterIndex) return;

      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];

      const b = map.getBounds();
      const bbox: [number, number, number, number] = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
      const zoom = Math.round(map.getZoom());
      const clusters = clusterIndex.getClusters(bbox, zoom);

      clusters.forEach((feature: any) => {
        const [lng, lat] = feature.geometry.coordinates;

        // --- Cluster bubble ---
        if (feature.properties.cluster) {
          const count = feature.properties.point_count as number;
          const size = count < 10 ? 34 : count < 50 ? 42 : 50;
          const el = document.createElement("div");
          el.className = "cursor-pointer group flex items-center justify-center";
          el.style.width = `${size}px`;
          el.style.height = `${size}px`;
          el.innerHTML = `
            <div style="width:${size}px;height:${size}px;border-radius:9999px;display:flex;align-items:center;justify-content:center;
              background:#D4AF37;border:2.5px solid #ffffff;box-shadow:0 4px 12px -1px rgba(0,0,0,0.5);
              font-weight:800;color:#171717;font-size:${count < 100 ? "12px" : "11px"};font-family:sans-serif;
              transition:transform 150ms ease;" class="group-hover:scale-110">
              ${count}
            </div>`;
          el.onclick = () => {
            const clusterId = feature.properties.cluster_id;
            const expansionZoom = Math.min(clusterIndex.getClusterExpansionZoom(clusterId), 18);
            map.flyTo({ center: [lng, lat], zoom: expansionZoom, essential: true });
          };
          const marker = new maplibregl.Marker({ element: el }).setLngLat([lng, lat]).addTo(map);
          markersRef.current.push(marker);
          return;
        }

        // --- Individual pin ---
        const listing = listings.find((l) => l.id === feature.properties.listingId);
        if (!listing) return;

        const isFuzzed = listing.privacyLevel === "fuzzed";
        const accent = isFuzzed ? "#38bdf8" : "#D4AF37";

        const el = document.createElement("div");
        el.className = "cursor-pointer group flex items-center justify-center relative";
        el.style.width = "28px";
        el.style.height = "28px";
        el.innerHTML = `
          <div style="width:26px;height:26px;border-radius:9999px;display:flex;align-items:center;justify-content:center;
            background:${accent};border:2px solid #ffffff;box-shadow:0 4px 10px -1px rgba(0,0,0,0.45);
            transition:transform 150ms ease;" class="group-hover:scale-110">
            <span style="font-size:11px;line-height:1;">${isFuzzed ? "≈" : "♪"}</span>
          </div>`;

        const photoHtml =
          listing.photos && listing.photos.length > 0
            ? `<img src="${listing.photos[0]}" referrerPolicy="no-referrer" class="w-full h-24 object-cover rounded-lg mb-2 border border-neutral-200" />`
            : "";
        const privacyBadge = isFuzzed
          ? `<span class="bg-sky-100 text-sky-700 px-1.5 py-0.5 rounded text-[8px] font-bold border border-sky-200 uppercase tracking-wide whitespace-nowrap">≈ Approximate</span>`
          : `<span class="bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded text-[8px] font-bold border border-amber-200 uppercase tracking-wide whitespace-nowrap">Exact Pin</span>`;

        const popupNode = document.createElement("div");
        popupNode.className = "font-sans text-xs text-left";
        popupNode.style.minWidth = "200px";
        popupNode.style.maxWidth = "250px";
        popupNode.innerHTML = `
          <div class="space-y-2">
            ${photoHtml}
            <div class="flex items-start justify-between gap-1.5">
              <h4 class="font-serif font-black text-xs leading-tight" style="color:#111827;">${escapeHtml(listing.brand)} ${escapeHtml(listing.model)}</h4>
              ${privacyBadge}
            </div>
            <p class="text-[9px] text-neutral-500 font-mono font-medium">${escapeHtml(listing.type)}${listing.year ? " · " + escapeHtml(listing.year) : ""}</p>
            ${listing.locationLabel ? `<div class="flex items-center gap-1 text-[10px] text-neutral-700 font-semibold truncate"><span class="text-amber-600">📍</span><span class="truncate">${escapeHtml(listing.locationLabel)}</span></div>` : ""}
            ${listing.publicNote ? `<p class="text-[10px] text-neutral-600 italic leading-snug border-t border-neutral-100 pt-1.5">${escapeHtml(listing.publicNote)}</p>` : ""}
          </div>
        `;

        if (isOperatorOrManager) {
          const deleteBtn = document.createElement("button");
          deleteBtn.innerHTML = "🗑 Remove Pin (Admin)";
          deleteBtn.className =
            "text-[10px] font-bold text-red-600 hover:text-red-700 hover:bg-red-50 bg-red-50/60 border border-red-200 px-2 py-1 rounded-lg mt-2 cursor-pointer w-full text-center transition-all block";
          deleteBtn.onclick = async () => {
            if (confirm(`Admin Action: Remove "${listing.brand} ${listing.model}" from the Community Map?`)) {
              try {
                await removeCommunityListingAdmin(listing.id);
                loadListings();
              } catch (e: any) {
                alert("Failed to remove pin: " + (e.message || e));
              }
            }
          };
          popupNode.appendChild(deleteBtn);
        } else {
          const reportBtn = document.createElement("button");
          reportBtn.textContent = "Report this listing";
          reportBtn.className = "text-[9px] text-neutral-400 hover:text-red-500 mt-2 cursor-pointer transition-colors block";
          reportBtn.onclick = () => setReportTarget(listing);
          popupNode.appendChild(reportBtn);
        }

        const popup = new maplibregl.Popup({ offset: 14, closeButton: true }).setDOMContent(popupNode);
        const marker = new maplibregl.Marker({ element: el })
          .setLngLat([listing.longitude as number, listing.latitude as number])
          .setPopup(popup)
          .addTo(map);

        (marker as any)._pianoListingId = listing.id;
        markersRef.current.push(marker);
      });
    };

    renderRef.current = renderClusters;
    renderClusters();

    // Fit bounds once, on first load of a non-empty set (not on every pan/zoom re-render)
    const map = mapRef.current;
    if (pinned.length > 0 && map) {
      const bounds = new maplibregl.LngLatBounds();
      pinned.forEach((l) => bounds.extend([l.longitude as number, l.latitude as number]));
      map.fitBounds(bounds, { padding: 60, maxZoom: 12 });
    }
  }, [listings, userRole]);

  const hiddenListings = listings.filter((l) => l.privacyLevel === "hidden" || l.latitude == null || l.longitude == null);

  const submitReport = async () => {
    if (!reportTarget) return;
    setReportStatus("sending");
    try {
      await reportCommunityPiano(reportTarget.id, reportReason, reportDetails);
      setReportStatus("sent");
    } catch {
      setReportStatus("error");
    }
  };

  const closeReportModal = () => {
    setReportTarget(null);
    setReportStatus("idle");
    setReportReason(REPORT_REASONS[0]);
    setReportDetails("");
  };

  return (
    <div className="flex flex-col h-full space-y-3">
      {/* Top Navigation Bar (Shown if user is Operator or Manager) */}
      {(userRole === "operator" || userRole === "manager") && (
        <div className="flex items-center justify-between border-b border-neutral-800 pb-2 px-1 gap-2">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setMainTab("map")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                mainTab === "map"
                  ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                  : "bg-neutral-900 hover:bg-neutral-800 text-neutral-400 border border-neutral-800"
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Explore Map</span>
            </button>

            <button
              onClick={() => setMainTab("moderation")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                mainTab === "moderation"
                  ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                  : "bg-neutral-900 hover:bg-neutral-800 text-neutral-400 border border-neutral-800"
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
              <span>Moderation Dashboard</span>
              <span className={`text-[10px] uppercase font-bold px-1.5 py-0.2 rounded-full border ${
                userRole === "operator"
                  ? "bg-amber-500/30 text-amber-300 border-amber-400/40"
                  : "bg-blue-500/30 text-blue-300 border-blue-400/40"
              }`}>
                {userRole}
              </span>
            </button>
          </div>

          <button
            onClick={loadListings}
            disabled={isLoading}
            className="p-2 rounded-lg border border-neutral-800 hover:border-amber-500/30 bg-neutral-900/50 text-neutral-400 hover:text-amber-500 transition-all cursor-pointer shrink-0"
            title="Refresh listings"
          >
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          </button>
        </div>
      )}

      {mainTab === "moderation" && (userRole === "operator" || userRole === "manager") ? (
        <CommunityModeration
          userRole={userRole}
          listings={listings}
          onRefreshListings={loadListings}
          onFocusPianoOnMap={handleFocusPianoOnMap}
        />
      ) : (
        <>
          {userRole === "user" && (
            <div className="flex items-center justify-between px-1 shrink-0">
              <div className="text-[11px] text-neutral-500 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>Pianos here were shared voluntarily by their owners. Home locations may be approximate or hidden.</span>
              </div>
              <button
                onClick={loadListings}
                disabled={isLoading}
                className="p-2 rounded-lg border border-neutral-800 hover:border-amber-500/30 bg-neutral-900/50 text-neutral-400 hover:text-amber-500 transition-all cursor-pointer shrink-0"
                title="Refresh listings"
              >
                {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              </button>
            </div>
          )}

          {error && (
            <div className="text-xs bg-red-500/5 border border-red-500/10 text-red-400 p-3 rounded-xl flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Main Map Container with Explicit Height */}
      <div className="relative w-full h-[520px] md:h-[620px] rounded-2xl overflow-hidden border border-neutral-800 bg-neutral-950 shadow-inner">
        <div ref={mapContainerRef} className="w-full h-full" />

        {/* Map Controls */}
        <div className="absolute top-4 left-4 z-10 flex flex-col gap-1.5">
          <button
            onClick={zoomIn}
            className="w-8 h-8 bg-neutral-950/90 hover:bg-neutral-900 text-neutral-300 rounded-xl border border-neutral-800 shadow-md flex items-center justify-center transition-all cursor-pointer font-bold active:scale-95"
            title="Zoom In"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            onClick={zoomOut}
            className="w-8 h-8 bg-neutral-950/90 hover:bg-neutral-900 text-neutral-300 rounded-xl border border-neutral-800 shadow-md flex items-center justify-center transition-all cursor-pointer font-bold active:scale-95"
            title="Zoom Out"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            onClick={resetViewport}
            className="w-8 h-8 bg-neutral-950/90 hover:bg-neutral-900 text-neutral-300 rounded-xl border border-neutral-800 shadow-md flex items-center justify-center transition-all cursor-pointer font-bold active:scale-95"
            title="Reset Atlas View"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Loading Overlay */}
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-neutral-950/70 z-20 backdrop-blur-xs">
            <div className="flex flex-col items-center gap-2">
              <Loader2 className="w-7 h-7 text-amber-500 animate-spin" />
              <span className="text-xs text-neutral-400 font-mono">Loading Community Atlas...</span>
            </div>
          </div>
        )}

        {/* Empty state overlay */}
        {!isLoading && listings.length === 0 && !error && (
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10 bg-neutral-950/90 border border-neutral-800 rounded-2xl px-4 py-2.5 shadow-xl flex items-center gap-2.5 text-xs text-neutral-300 backdrop-blur-md">
            <MapPin className="w-4 h-4 text-amber-500 shrink-0" />
            <span>No public community pianos shared yet. Be the first to share one!</span>
          </div>
        )}

        {/* Legend */}
        {!isLoading && listings.some((l) => l.privacyLevel !== "hidden") && (
          <div className="absolute bottom-4 right-4 z-10 bg-neutral-950/90 border border-neutral-800 rounded-xl px-3 py-2.5 space-y-1.5 backdrop-blur-sm shadow-md">
            <div className="flex items-center gap-2 text-[10px] text-neutral-300 font-semibold">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 border border-white/40 shrink-0" />
              <span>Exact location</span>
            </div>
            <div className="flex items-center gap-2 text-[10px] text-neutral-300 font-semibold">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400 border border-white/40 shrink-0" />
              <span>Approximate area</span>
            </div>
            <div className="flex items-center gap-2 text-[10px] text-neutral-300 font-semibold">
              <span className="w-4 h-4 rounded-full bg-amber-500 border border-white/40 shrink-0 flex items-center justify-center text-[7px] font-black text-neutral-950">9</span>
              <span>Cluster — tap to expand</span>
            </div>
          </div>
        )}
      </div>

      {hiddenListings.length > 0 && (
        <div className="mt-2 space-y-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
            <EyeOff className="w-3.5 h-3.5" />
            <span>Shared without a pin ({hiddenListings.length})</span>
          </div>
          <div className="space-y-2">
            {hiddenListings.map((listing) => (
              <div
                key={listing.id}
                className="bg-neutral-900 border border-neutral-800 rounded-xl p-3 text-xs flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-2.5">
                  <Music className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
                  <div>
                    <div className="font-bold text-neutral-200">
                      {listing.brand} {listing.model}
                    </div>
                    <div className="text-neutral-500">
                      {listing.type}
                      {listing.year ? ` · ${listing.year}` : ""}
                      {listing.locationLabel ? ` · ${listing.locationLabel}` : ""}
                    </div>
                    {listing.publicNote && <div className="text-neutral-400 italic mt-1">{listing.publicNote}</div>}
                  </div>
                </div>
                <button
                  onClick={() => setReportTarget(listing)}
                  className="text-neutral-600 hover:text-red-400 transition-colors cursor-pointer shrink-0"
                >
                  <Flag className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {reportTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/80 p-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 w-full max-w-sm space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-neutral-200 flex items-center gap-2">
                <Flag className="w-4 h-4 text-red-400" />
                Report Listing
              </h4>
              <button onClick={closeReportModal} className="text-neutral-500 hover:text-neutral-300 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {reportStatus === "sent" ? (
              <div className="text-xs text-emerald-400 bg-emerald-500/5 border border-emerald-500/10 p-3 rounded-xl">
                Thanks — this listing has been reported for review.
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  {REPORT_REASONS.map((r) => (
                    <label key={r} className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
                      <input
                        type="radio"
                        name="report-reason"
                        checked={reportReason === r}
                        onChange={() => setReportReason(r)}
                        className="accent-amber-500"
                      />
                      {r}
                    </label>
                  ))}
                </div>
                <textarea
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value.slice(0, 500))}
                  placeholder="Optional details..."
                  rows={3}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-neutral-200 placeholder:text-neutral-600 focus:outline-none focus:border-amber-500/40 resize-none"
                />
                {reportStatus === "error" && (
                  <div className="text-[11px] text-red-400">Couldn't submit the report. Try again.</div>
                )}
                <button
                  onClick={submitReport}
                  disabled={reportStatus === "sending"}
                  className="w-full flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-neutral-50 text-xs font-bold py-3 rounded-xl transition-all cursor-pointer disabled:opacity-50"
                >
                  {reportStatus === "sending" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Flag className="w-4 h-4" />}
                  Submit Report
                </button>
              </>
            )}
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}

function escapeHtml(str: string): string {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

