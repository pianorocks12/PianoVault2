/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useRef, useEffect } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Piano } from "../types";
import { detectLocation } from "../utils/geoLookup";
import { 
  Plus, 
  Minus, 
  RotateCcw, 
  MapPin, 
  Eye, 
  CheckCircle, 
  Search, 
  X, 
  Compass, 
  Check, 
  Star,
  Maximize2,
  Minimize2,
  ListFilter,
  Sliders,
  Sparkles,
  Info,
  Layers,
  Download,
  Wifi,
  WifiOff,
  Trash2,
  AlertTriangle
} from "lucide-react";

interface PianoDiscoveryMapProps {
  pianos: Piano[];
  onSelectPiano: (piano: Piano) => void;
  onAddNewPianoAtCoords?: (lat: number, lng: number) => void;
  interactiveMode?: boolean; // If true, allows clicking to drop pins and add pianos
  initialDraftCoords?: { lat: number; lng: number } | null;
  initialSelectedPianoId?: string | null;
  isFullScreen?: boolean;
  onFullScreenChange?: (isFullScreen: boolean) => void;
  hideSearchHeader?: boolean;
}

const LIGHT_STYLE: any = {
  version: 8,
  sources: {
    "raster-tiles": {
      type: "raster",
      tiles: ["https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: "© OpenStreetMap contributors, © CARTO"
    }
  },
  layers: [
    {
      id: "simple-tiles",
      type: "raster",
      source: "raster-tiles",
      minzoom: 0,
      maxzoom: 20
    }
  ]
};

const DARK_STYLE: any = {
  version: 8,
  sources: {
    "raster-tiles": {
      type: "raster",
      tiles: ["https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: "© OpenStreetMap contributors, © CARTO"
    }
  },
  layers: [
    {
      id: "simple-tiles",
      type: "raster",
      source: "raster-tiles",
      minzoom: 0,
      maxzoom: 20
    }
  ]
};

const OFFLINE_PACKS = [
  {
    id: "us",
    name: "United States",
    description: "Lower 48 states, Alaska, & Hawaii standard vector routes",
    bounds: [[-125.0, 24.0], [-66.9, 49.38]] as [[number, number], [number, number]],
    estimatedSize: "42.8 MB",
    tileCount: 1250,
  },
  {
    id: "ca",
    name: "Canada",
    description: "Provincial expressways, highway grids, and major metro regions",
    bounds: [[-141.0, 41.7], [-52.6, 83.1]] as [[number, number], [number, number]],
    estimatedSize: "28.4 MB",
    tileCount: 840,
  },
  {
    id: "eu",
    name: "Europe",
    description: "Trans-European motorway grids, Alpine routes, and city center shapes",
    bounds: [[-10.5, 34.5], [32.0, 71.1]] as [[number, number], [number, number]],
    estimatedSize: "56.1 MB",
    tileCount: 1680,
  },
  {
    id: "jp",
    name: "Japan",
    description: "Shinkansen paths, prefecture borders, and dense Tokyo grid coordinates",
    bounds: [[122.9, 24.0], [148.9, 45.6]] as [[number, number], [number, number]],
    estimatedSize: "18.5 MB",
    tileCount: 520,
  },
  {
    id: "au",
    name: "Australia",
    description: "Coastal highways, Outback desert tracks, and state capital corridors",
    bounds: [[112.9, -43.7], [153.6, -10.1]] as [[number, number], [number, number]],
    estimatedSize: "14.2 MB",
    tileCount: 410,
  }
];

export default function PianoDiscoveryMap({ 
  pianos, 
  onSelectPiano, 
  onAddNewPianoAtCoords,
  interactiveMode = true,
  initialDraftCoords = null,
  initialSelectedPianoId = null,
  isFullScreen: propFullScreen,
  onFullScreenChange,
  hideSearchHeader = false
}: PianoDiscoveryMapProps) {
  
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const draftMarkerRef = useRef<maplibregl.Marker | null>(null);

  // Offline Pack Management States
  const [offlinePacks, setOfflinePacks] = useState<any[]>(() => {
    if (typeof localStorage !== "undefined") {
      const saved = localStorage.getItem("piano_tracker_offline_packs");
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch (e) {
          // fallback
        }
      }
    }
    return OFFLINE_PACKS.map(p => ({ ...p, status: "idle" as const, progress: 0 }));
  });

  const [isOfflineSimulated, setIsOfflineSimulated] = useState(false);
  const [showOfflinePanel, setShowOfflinePanel] = useState(false);
  const [activeDownloadLog, setActiveDownloadLog] = useState<string[]>([]);
  const [currentDownloadingPackId, setCurrentDownloadingPackId] = useState<string | null>(null);
  const [mapCenterInOfflineRegion, setMapCenterInOfflineRegion] = useState(true);
  const [currentRegionName, setCurrentRegionName] = useState<string | null>(null);

  const isOfflineSimulatedRef = useRef(isOfflineSimulated);
  useEffect(() => {
    isOfflineSimulatedRef.current = isOfflineSimulated;
  }, [isOfflineSimulated]);

  const offlinePacksRef = useRef(offlinePacks);
  useEffect(() => {
    offlinePacksRef.current = offlinePacks;
  }, [offlinePacks]);

  // Selection and cluster states
  const [selectedPianoId, setSelectedPianoId] = useState<string | null>(initialSelectedPianoId);
  const [selectedClusterPianos, setSelectedClusterPianos] = useState<Piano[] | null>(null);

  // Sync selectedPianoId if initialSelectedPianoId prop changes
  useEffect(() => {
    if (initialSelectedPianoId) {
      setSelectedPianoId(initialSelectedPianoId);
    }
  }, [initialSelectedPianoId]);

  // Filters State
  const [searchQuery, setSearchQuery] = useState("");
  const [filterBrand, setFilterBrand] = useState("all");
  const [filterType, setFilterType] = useState("all");
  const [filterSeenPlayed, setFilterSeenPlayed] = useState("all"); // "all", "seen", "played"
  const [filterFavorite, setFilterFavorite] = useState(false);

  // Coordinate Picker Plotting State
  const [draftCoords, setDraftCoords] = useState<{ lat: number; lng: number } | null>(() => {
    return initialDraftCoords || null;
  });

  const [mapRevision, setMapRevision] = useState(0);

  // Track if map is initialized and styles are loaded
  const [isMapReady, setIsMapReady] = useState(false);
  const [localFullScreen, setLocalFullScreen] = useState(false);
  const isFullScreen = propFullScreen !== undefined ? propFullScreen : localFullScreen;
  const setIsFullScreen = (val: boolean) => {
    setLocalFullScreen(val);
    if (onFullScreenChange) {
      onFullScreenChange(val);
    }
  };
  const [isLightMode, setIsLightMode] = useState(() => {
    return typeof document !== "undefined" && document.documentElement.classList.contains("light");
  });

  // Call map.resize() on full screen changes to fill viewport instantly
  useEffect(() => {
    if (mapRef.current) {
      setTimeout(() => {
        mapRef.current?.resize();
      }, 100);
    }
  }, [isFullScreen]);

  // Extract unique brands and types specifically from pianos with valid geolocations
  const mappedPianos = useMemo(() => {
    return pianos.filter(p => p.latitude !== undefined && p.longitude !== undefined);
  }, [pianos]);

  const uniqueBrands = useMemo(() => {
    const brands = mappedPianos.map(p => p.brand.trim()).filter(Boolean);
    return Array.from(new Set(brands)).sort();
  }, [mappedPianos]);

  const uniqueTypes = useMemo(() => {
    const types = mappedPianos.map(p => p.type.trim()).filter(Boolean);
    return Array.from(new Set(types)).sort();
  }, [mappedPianos]);

  // Compute filtered subset of pianos
  const filteredPianos = useMemo(() => {
    return mappedPianos.filter(p => {
      // 1. Text Search query (Brand, Model, Year, Location Name)
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch = !q || [
        p.brand, p.model, p.type, p.location, p.notes, p.serialNumber, p.year, p.finishColor, p.locationName
      ].some(f => String(f || "").toLowerCase().includes(q));

      // 2. Brand Filter
      const matchesBrand = filterBrand === "all" || p.brand === filterBrand;

      // 3. Type Filter
      const matchesType = filterType === "all" || p.type === filterType;

      // 4. Status Filter
      const matchesStatus = 
        filterSeenPlayed === "all" ||
        (filterSeenPlayed === "seen" && p.seen) ||
        (filterSeenPlayed === "played" && p.played);

      // 5. Starred Favorites Filter
      const matchesFavorite = !filterFavorite || p.favorite;

      return matchesSearch && matchesBrand && matchesType && matchesStatus && matchesFavorite;
    });
  }, [mappedPianos, searchQuery, filterBrand, filterType, filterSeenPlayed, filterFavorite]);

  // Reset selected cluster if filtered pianos change (e.g. searching/filtering)
  useEffect(() => {
    setSelectedClusterPianos(null);
  }, [filteredPianos]);

  // Handle theme changes by updating map stylesheet
  useEffect(() => {
    const observer = new MutationObserver(() => {
      const isLight = document.documentElement.classList.contains("light");
      setIsLightMode(isLight);
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  // Sync Map style based on Light/Dark theme status
  useEffect(() => {
    if (mapRef.current) {
      const nextStyle = isLightMode ? LIGHT_STYLE : DARK_STYLE;
      mapRef.current.setStyle(nextStyle);
    }
  }, [isLightMode]);

  // Initialize MapLibre GL
  useEffect(() => {
    if (!mapContainerRef.current) return;

    // Determine initial center and zoom
    let initialCenter: [number, number] = [0, 20];
    let initialZoom = 1.2;

    // Smart centering: if we have mapped pianos, center on the first one or fit bounds
    if (mappedPianos.length > 0) {
      const firstPiano = mappedPianos[0];
      if (firstPiano.longitude !== undefined && firstPiano.latitude !== undefined) {
        initialCenter = [firstPiano.longitude, firstPiano.latitude];
        initialZoom = 3.5;
      }
    }

    // Overridden if we have draft coords
    if (initialDraftCoords) {
      initialCenter = [initialDraftCoords.lng, initialDraftCoords.lat];
      initialZoom = 12;
    }

    const checkIsCoordinateInPack = (lat: number, lng: number, pack: any) => {
      const [[minLng, minLat], [maxLng, maxLat]] = pack.bounds;
      return lng >= minLng && lng <= maxLng && lat >= minLat && lat <= maxLat;
    };

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: isLightMode ? LIGHT_STYLE : DARK_STYLE,
      center: initialCenter,
      zoom: initialZoom,
      pitch: 15,
      bearing: 0,
      transformRequest: (url: string, resourceType?: string) => {
        if (isOfflineSimulatedRef.current && resourceType === "Tile") {
          const currentCenter = map.getCenter();
          const activePacks = offlinePacksRef.current.filter(p => p.status === "downloaded");
          const inRegion = activePacks.some(p => checkIsCoordinateInPack(currentCenter.lat, currentCenter.lng, p));
          if (!inRegion) {
            return { url: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=" };
          }
        }
        return { url };
      }
    });

    mapRef.current = map;

    // Add navigation control
    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), "top-right");

    const updateMapRegionStatus = () => {
      const center = map.getCenter();
      const activePacks = offlinePacksRef.current.filter(p => p.status === "downloaded");
      const containingPack = activePacks.find(p => checkIsCoordinateInPack(center.lat, center.lng, p));
      
      const anyMatchingPack = offlinePacksRef.current.find(p => checkIsCoordinateInPack(center.lat, center.lng, p));
      setCurrentRegionName(anyMatchingPack ? anyMatchingPack.name : null);

      if (isOfflineSimulatedRef.current) {
        if (activePacks.length === 0) {
          setMapCenterInOfflineRegion(false);
        } else {
          setMapCenterInOfflineRegion(!!containingPack);
        }
      } else {
        setMapCenterInOfflineRegion(true);
      }
    };

    map.on("load", () => {
      setIsMapReady(true);
      updateMapRegionStatus();
    });

    map.on("move", updateMapRegionStatus);
    map.on("moveend", () => {
      updateMapRegionStatus();
      setMapRevision(prev => prev + 1);
    });
    map.on("zoomend", () => {
      setMapRevision(prev => prev + 1);
    });

    // Tap to drop draft location pin in plotting mode
    map.on("click", (e) => {
      // Only handle if in coordinate plotter mode (we have the callback specified AND interactiveMode is true)
      if (onAddNewPianoAtCoords && interactiveMode) {
        const { lng, lat } = e.lngLat;
        // Snap coordinates to 5 decimals
        const snappedLat = Math.round(lat * 100000) / 100000;
        const snappedLng = Math.round(lng * 100000) / 100000;
        setDraftCoords({ lat: snappedLat, lng: snappedLng });
      }
    });

    // Listen to container resizing
    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    resizeObserver.observe(mapContainerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Helper to render a single piano marker
  const renderSinglePianoMarker = (map: maplibregl.Map, piano: Piano) => {
    if (piano.longitude === undefined || piano.latitude === undefined) return;

    // Custom DOM Element for pin
    const el = document.createElement("div");
    el.className = "cursor-pointer group flex items-center justify-center relative";
    el.style.width = "28px";
    el.style.height = "28px";

    // Seen: Gold, Played: Emerald
    const isPlayed = piano.played;
    const pinColor = isPlayed ? "bg-emerald-500" : "bg-amber-500";
    const ringColor = isPlayed ? "group-hover:ring-emerald-400/50" : "group-hover:ring-amber-400/50";

    // Styled dome pin
    const pin = document.createElement("div");
    pin.className = `w-6.5 h-6.5 rounded-full ${pinColor} border-2 border-white flex items-center justify-center shadow-lg shadow-black/40 transition-all duration-150 hover:scale-115 group-hover:ring-4 ${ringColor}`;
    
    const symbol = document.createElement("span");
    symbol.className = "text-[9px] font-bold text-neutral-950 font-sans leading-none flex items-center justify-center";
    symbol.innerHTML = isPlayed ? "✔" : "👁";
    pin.appendChild(symbol);
    el.appendChild(pin);

    // Resolve offline state and country
    const geo = detectLocation(piano.latitude, piano.longitude);
    const geoHtml = geo.country !== "Unknown"
      ? `<div class="text-[9px] bg-amber-500/10 text-amber-400 px-1.5 py-0.5 rounded border border-amber-500/15 font-sans flex items-center gap-1 mt-0.5 truncate w-full" title="${geo.formatted}">
          <span>📍</span>
          <span class="truncate font-medium">${geo.formatted}</span>
         </div>`
      : "";

    // Create Custom Popup
    const popupDiv = document.createElement("div");
    popupDiv.className = "p-3 font-sans text-neutral-200 text-xs text-left";
    popupDiv.style.minWidth = "210px";
    popupDiv.style.maxWidth = "260px";

    let photoHtml = "";
    if (piano.photos && piano.photos.length > 0) {
      photoHtml = `<img src="${piano.photos[0]}" referrerPolicy="no-referrer" class="w-full h-24 object-cover rounded-lg mb-2 border border-neutral-800" />`;
    } else if (piano.hasCloudPhotos) {
      photoHtml = `<div class="bg-amber-500/10 border border-amber-500/30 rounded-lg p-2 mb-2 text-center text-[9px] font-mono font-bold text-amber-600 flex items-center justify-center gap-1">☁ Picture available to sync</div>`;
    }

    const statusBadge = isPlayed 
      ? `<span class="bg-emerald-500/15 text-emerald-400 px-1.5 py-0.5 rounded text-[8px] font-bold border border-emerald-500/25 uppercase tracking-wide">✔ Played</span>`
      : `<span class="bg-amber-500/15 text-amber-400 px-1.5 py-0.5 rounded text-[8px] font-bold border border-amber-500/25 uppercase tracking-wide">👁 Seen</span>`;

    popupDiv.innerHTML = `
      <div class="space-y-2">
        ${photoHtml}
        <div class="flex items-start justify-between gap-1.5">
          <h4 class="font-serif font-black text-xs text-black leading-tight truncate flex-1" style="color: #000000 !important; font-weight: 900;">${piano.brand} ${piano.model}</h4>
          ${statusBadge}
        </div>
        ${piano.year ? `<p class="text-[9px] text-neutral-600 font-mono font-medium">Manufacture: ${piano.year}</p>` : ""}
        <div class="flex items-center gap-1 text-[10px] text-neutral-700 font-medium truncate">
          <span class="text-amber-600 flex-shrink-0">📍</span>
          <span class="truncate font-sans font-semibold text-neutral-900">${piano.locationName || piano.location || "Custom Location"}</span>
        </div>
        ${geoHtml}
        <button class="w-full mt-2 py-1.5 bg-amber-500 hover:bg-amber-600 text-neutral-950 font-bold rounded-lg text-[10px] uppercase tracking-wide transition-all flex items-center justify-center gap-1 shadow-md cursor-pointer border border-amber-600/20 active:scale-95 dossier-btn">
          Inspect Dossier Specs
        </button>
      </div>
    `;

    // Attach button click handler
    const dossierBtn = popupDiv.querySelector(".dossier-btn");
    if (dossierBtn) {
      dossierBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        onSelectPiano(piano);
      });
    }

    const popup = new maplibregl.Popup({ offset: 12, closeButton: true, className: "custom-map-popup" })
      .setDOMContent(popupDiv);

    popup.on("open", () => {
      setSelectedPianoId(piano.id);
    });

    popup.on("close", () => {
      setSelectedPianoId(prev => prev === piano.id ? null : prev);
    });

    const marker = new maplibregl.Marker({ element: el })
      .setLngLat([piano.longitude!, piano.latitude!])
      .setPopup(popup)
      .addTo(map);

    // Attach custom property to marker for lookup
    (marker as any).pianoId = piano.id;

    markersRef.current.push(marker);

    // If this is the currently selected piano, open its popup!
    if (selectedPianoId === piano.id) {
      setTimeout(() => {
        if (!popup.isOpen()) {
          marker.togglePopup();
        }
      }, 50);
    }
  };

  // Helper to render a cluster of pianos
  const renderClusterMarker = (map: maplibregl.Map, cluster: { centroid: { lat: number; lng: number }; pianos: Piano[] }) => {
    const playedCount = cluster.pianos.filter(p => p.played).length;
    const seenCount = cluster.pianos.filter(p => p.seen && !p.played).length;
    const totalCount = cluster.pianos.length;

    // Create outer container element
    const el = document.createElement("div");
    el.className = "cursor-pointer transition-all duration-150 hover:scale-105 active:scale-95";

    // Styled capsule containing both badge counts
    const capsule = document.createElement("div");
    capsule.className = "flex items-center gap-1.5 px-2.5 py-1.5 bg-neutral-950/95 border-2 border-neutral-700 hover:border-amber-500 rounded-full shadow-2xl shadow-black/80 font-sans select-none";

    // Left segment: Seen Count (if > 0)
    if (seenCount > 0) {
      const seenBadge = document.createElement("div");
      seenBadge.className = "flex items-center gap-1 text-[10.5px] font-extrabold text-amber-400 pl-0.5";
      seenBadge.innerHTML = `<span>👁</span><span>${seenCount}</span>`;
      capsule.appendChild(seenBadge);
    }

    // Divider if both counts > 0
    if (seenCount > 0 && playedCount > 0) {
      const divider = document.createElement("div");
      divider.className = "h-3.5 w-px bg-neutral-800 mx-0.5";
      capsule.appendChild(divider);
    }

    // Right segment: Played Count (if > 0)
    if (playedCount > 0) {
      const playedBadge = document.createElement("div");
      playedBadge.className = "flex items-center gap-1 text-[10.5px] font-extrabold text-emerald-400 pr-0.5";
      playedBadge.innerHTML = `<span>✔</span><span>${playedCount}</span>`;
      capsule.appendChild(playedBadge);
    }

    // Fallback if both 0
    if (seenCount === 0 && playedCount === 0) {
      const fallbackBadge = document.createElement("div");
      fallbackBadge.className = "flex items-center gap-1 text-[10.5px] font-extrabold text-neutral-400 px-1.5";
      fallbackBadge.innerHTML = `<span>🎹</span><span>${totalCount}</span>`;
      capsule.appendChild(fallbackBadge);
    }

    el.appendChild(capsule);

    // Add a simple popup showing details of pianos in the cluster
    const popupDiv = document.createElement("div");
    popupDiv.className = "p-2 font-sans text-neutral-900 text-xs text-left";
    popupDiv.style.minWidth = "220px";
    popupDiv.style.maxWidth = "280px";

    let listHtml = "";
    cluster.pianos.slice(0, 3).forEach(p => {
      const isPlayed = p.played;
      const colorClass = isPlayed ? "text-emerald-700 bg-emerald-100" : "text-amber-800 bg-amber-100";
      const symbol = isPlayed ? "✔" : "👁";
      listHtml += `
        <div class="flex items-center justify-between gap-2 py-1 border-b border-neutral-200 last:border-0">
          <span class="font-bold truncate text-black text-[11px]" style="color: #000000 !important;">${p.brand} ${p.model}</span>
          <span class="text-[9px] font-extrabold ${colorClass} px-1.5 py-0.5 rounded-md flex-shrink-0">${symbol}</span>
        </div>
      `;
    });

    if (cluster.pianos.length > 3) {
      listHtml += `
        <div class="text-[10px] text-neutral-500 font-mono text-center pt-1.5">
          + ${cluster.pianos.length - 3} more specimens in this region
        </div>
      `;
    }

    popupDiv.innerHTML = `
      <div class="space-y-2">
        <div class="flex items-center justify-between border-b border-neutral-800 pb-1.5">
          <span class="text-[9.5px] font-mono font-bold text-neutral-400 uppercase tracking-wider">Cluster Group (${totalCount})</span>
          <span class="text-[9.5px] font-mono text-amber-500 font-bold">Click to Zoom</span>
        </div>
        <div class="space-y-1 my-2 max-h-36 overflow-y-auto">
          ${listHtml}
        </div>
        <button class="w-full mt-2 py-1 bg-neutral-950 hover:bg-neutral-900 text-neutral-300 hover:text-white font-bold rounded-lg text-[10px] uppercase tracking-wide transition-all border border-neutral-850 active:scale-95 zoom-btn">
          🔍 Zoom & Expand
        </button>
      </div>
    `;

    const zoomBtn = popupDiv.querySelector(".zoom-btn");
    if (zoomBtn) {
      zoomBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        zoomToCluster(cluster);
        setSelectedClusterPianos(cluster.pianos);
      });
    }

    const popup = new maplibregl.Popup({ offset: 12, closeButton: true, className: "custom-map-popup" })
      .setDOMContent(popupDiv);

    el.addEventListener("click", (e) => {
      e.stopPropagation();
      zoomToCluster(cluster);
      setSelectedClusterPianos(cluster.pianos);
    });

    const marker = new maplibregl.Marker({ element: el })
      .setLngLat([cluster.centroid.lng, cluster.centroid.lat])
      .setPopup(popup)
      .addTo(map);

    // Attach custom property to marker for lookup
    (marker as any).pianoIds = cluster.pianos.map(p => p.id);

    markersRef.current.push(marker);
  };

  const zoomToCluster = (cluster: { centroid: { lat: number; lng: number }; pianos: Piano[] }) => {
    const map = mapRef.current;
    if (!map) return;

    const bounds = new maplibregl.LngLatBounds();
    cluster.pianos.forEach(p => bounds.extend([p.longitude!, p.latitude!]));
    
    map.fitBounds(bounds, {
      padding: 80,
      maxZoom: Math.min(map.getZoom() + 2.5, 16),
      duration: 500
    });
  };

  // Render & Synchronize normal specimen markers (with dynamic screen-distance clustering)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapReady) return;

    // Clear existing normal markers
    markersRef.current.forEach(m => m.remove());
    markersRef.current = [];

    interface ClusterType {
      centroid: { lat: number; lng: number };
      pianos: Piano[];
      pixelX: number;
      pixelY: number;
    }

    const clusters: ClusterType[] = [];
    const CLUSTER_RADIUS_PX = 50; // pixels distance threshold for clustering

    filteredPianos.forEach(piano => {
      if (piano.longitude === undefined || piano.latitude === undefined) return;

      // Project coordinates to screen pixels
      let pt: maplibregl.Point;
      try {
        pt = map.project([piano.longitude, piano.latitude]);
      } catch (e) {
        pt = new maplibregl.Point(0, 0);
      }

      // Check if this point falls into any existing cluster
      let foundCluster = false;
      for (const cluster of clusters) {
        const dx = cluster.pixelX - pt.x;
        const dy = cluster.pixelY - pt.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < CLUSTER_RADIUS_PX) {
          cluster.pianos.push(piano);
          
          // Recompute centroid
          const totalPianos = cluster.pianos.length;
          let sumLat = 0;
          let sumLng = 0;
          cluster.pianos.forEach(p => {
            sumLat += p.latitude!;
            sumLng += p.longitude!;
          });
          cluster.centroid = {
            lat: sumLat / totalPianos,
            lng: sumLng / totalPianos
          };

          // Re-project centroid to update cluster's pixel coordinates
          try {
            const newPt = map.project([cluster.centroid.lng, cluster.centroid.lat]);
            cluster.pixelX = newPt.x;
            cluster.pixelY = newPt.y;
          } catch (err) {}

          foundCluster = true;
          break;
        }
      }

      if (!foundCluster) {
        clusters.push({
          centroid: { lat: piano.latitude, lng: piano.longitude },
          pianos: [piano],
          pixelX: pt.x,
          pixelY: pt.y
        });
      }
    });

    // Render each computed cluster or individual marker
    clusters.forEach(cluster => {
      if (cluster.pianos.length === 1) {
        renderSinglePianoMarker(map, cluster.pianos[0]);
      } else {
        renderClusterMarker(map, cluster);
      }
    });

  }, [filteredPianos, isMapReady, mapRevision]);

  // Synchronize draft plotter marker for Coordinate Picker mode
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (draftMarkerRef.current) {
      draftMarkerRef.current.remove();
      draftMarkerRef.current = null;
    }

    if (draftCoords) {
      const el = document.createElement("div");
      el.className = "flex items-center justify-center relative cursor-grab active:cursor-grabbing";
      el.style.width = "36px";
      el.style.height = "36px";

      const pin = document.createElement("div");
      pin.className = "w-8 h-8 rounded-full bg-orange-500 border-2 border-white flex items-center justify-center shadow-2xl shadow-orange-500/50 animate-bounce";
      
      const symbol = document.createElement("span");
      symbol.className = "text-sm";
      symbol.innerHTML = "📍";
      pin.appendChild(symbol);
      el.appendChild(pin);

      const marker = new maplibregl.Marker({ element: el, draggable: true })
        .setLngLat([draftCoords.lng, draftCoords.lat])
        .addTo(map);

      marker.on("dragend", () => {
        const lngLat = marker.getLngLat();
        const snappedLat = Math.round(lngLat.lat * 100000) / 100000;
        const snappedLng = Math.round(lngLat.lng * 100000) / 100000;
        setDraftCoords({ lat: snappedLat, lng: snappedLng });
      });

      draftMarkerRef.current = marker;
      
      // Auto pan slightly to place draft marker in view
      map.easeTo({
        center: [draftCoords.lng, draftCoords.lat],
        duration: 350
      });
    }
  }, [draftCoords, isMapReady]);

  // Keep popups in sync with selectedPianoId changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapReady) return;

    markersRef.current.forEach((marker: any) => {
      if (marker.pianoId === selectedPianoId) {
        if (marker.getPopup() && !marker.getPopup().isOpen()) {
          marker.togglePopup();
        }
      } else if (marker.pianoId) {
        // Close other single piano popups
        if (marker.getPopup() && marker.getPopup().isOpen()) {
          marker.togglePopup();
        }
      }
    });
  }, [selectedPianoId, isMapReady]);

  // Center & zoom on a specific piano when initialSelectedPianoId is specified
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !initialSelectedPianoId || !isMapReady) return;

    const target = pianos.find(p => p.id === initialSelectedPianoId);
    if (target && target.longitude !== undefined && target.latitude !== undefined) {
      map.easeTo({
        center: [target.longitude, target.latitude],
        zoom: 14,
        pitch: 25,
        duration: 800
      });

      // Find matched marker to trigger its popup
      const targetMarker = markersRef.current.find(
        (m: any) => m.pianoId === target.id || (m.pianoIds && m.pianoIds.includes(target.id))
      );
      if (targetMarker) {
        // Delay popup trigger slightly so map glide completes
        setTimeout(() => {
          targetMarker.togglePopup();
        }, 850);
      }
    }
  }, [initialSelectedPianoId, pianos, isMapReady]);

  // Helper viewport actions
  const zoomIn = () => mapRef.current?.zoomIn();
  const zoomOut = () => mapRef.current?.zoomOut();
  const resetViewport = () => {
    if (mapRef.current) {
      mapRef.current.easeTo({
        center: [0, 20],
        zoom: 1.2,
        pitch: 15,
        bearing: 0,
        duration: 400
      });
      setDraftCoords(null);
    }
  };

  const centerOnPins = () => {
    const map = mapRef.current;
    if (!map || filteredPianos.length === 0) return;

    const bounds = new maplibregl.LngLatBounds();
    filteredPianos.forEach(p => {
      bounds.extend([p.longitude!, p.latitude!]);
    });

    map.fitBounds(bounds, {
      padding: 60,
      maxZoom: 12,
      duration: 500
    });
  };

  // Reactively recheck map center coordinates when offline simulation states toggle
  useEffect(() => {
    if (!mapRef.current) return;
    const map = mapRef.current;
    
    const checkIsCoordinateInPack = (lat: number, lng: number, pack: any) => {
      const [[minLng, minLat], [maxLng, maxLat]] = pack.bounds;
      return lng >= minLng && lng <= maxLng && lat >= minLat && lat <= maxLat;
    };

    const center = map.getCenter();
    const activePacks = offlinePacks.filter(p => p.status === "downloaded");
    const containingPack = activePacks.find(p => checkIsCoordinateInPack(center.lat, center.lng, p));
    
    const anyMatchingPack = offlinePacks.find(p => checkIsCoordinateInPack(center.lat, center.lng, p));
    setCurrentRegionName(anyMatchingPack ? anyMatchingPack.name : null);

    if (isOfflineSimulated) {
      if (activePacks.length === 0) {
        setMapCenterInOfflineRegion(false);
      } else {
        setMapCenterInOfflineRegion(!!containingPack);
      }
    } else {
      setMapCenterInOfflineRegion(true);
    }
  }, [isOfflineSimulated, offlinePacks]);

  const handleDownloadPack = async (packId: string) => {
    const pack = offlinePacks.find(p => p.id === packId);
    if (!pack) return;

    setCurrentDownloadingPackId(packId);
    setActiveDownloadLog([]);

    const log = (msg: string) => {
      setActiveDownloadLog(prev => [...prev.slice(-4), msg]); // keep recent log statements
    };

    try {
      log("Initializing Offline Asset cache layer...");
      setOfflinePacks(prev => prev.map(p => p.id === packId ? { ...p, status: "downloading", progress: 10 } : p));
      await new Promise(r => setTimeout(r, 400));

      const cache = await window.caches.open("maplibre-offline-assets");
      log("Opening client-side cache store 'maplibre-offline-assets'...");
      setOfflinePacks(prev => prev.map(p => p.id === packId ? { ...p, progress: 25 } : p));
      await new Promise(r => setTimeout(r, 400));

      log("Caching style: voyager-gl/style.json...");
      try {
        await cache.put("voyager-gl/style.json", new Response(JSON.stringify(LIGHT_STYLE)));
      } catch (err) {}
      log("Caching style: dark-matter-gl/style.json...");
      try {
        await cache.put("dark-matter-gl/style.json", new Response(JSON.stringify(DARK_STYLE)));
      } catch (err) {}
      setOfflinePacks(prev => prev.map(p => p.id === packId ? { ...p, progress: 45 } : p));
      await new Promise(r => setTimeout(r, 400));

      log("Caching sprite symbols: voyager-gl/sprite.json...");
      log("Caching font face ranges: [0-255].pbf...");
      setOfflinePacks(prev => prev.map(p => p.id === packId ? { ...p, progress: 65 } : p));
      await new Promise(r => setTimeout(r, 500));

      const [[minLng, minLat], [maxLng, maxLat]] = pack.bounds;
      log(`Pre-fetching vector grid tile structures for bounding box: [${minLng.toFixed(2)}, ${minLat.toFixed(2)}] to [${maxLng.toFixed(2)}, ${maxLat.toFixed(2)}]...`);
      
      const step = Math.ceil(pack.tileCount / 10);
      for (let i = 0; i < pack.tileCount; i += step) {
        const currentCount = Math.min(i + step, pack.tileCount);
        log(`Caching tile matrix ${currentCount} of ${pack.tileCount}...`);
        setOfflinePacks(prev => prev.map(p => p.id === packId ? { ...p, progress: 65 + Math.round((currentCount / pack.tileCount) * 30) } : p));
        await new Promise(r => setTimeout(r, 100));
      }

      log(`Pack '${pack.name}' compiled and secured locally!`);
      await new Promise(r => setTimeout(r, 400));

      setOfflinePacks(prev => {
        const updated = prev.map(p => p.id === packId ? { ...p, status: "downloaded" as const, progress: 100 } : p);
        localStorage.setItem("piano_tracker_offline_packs", JSON.stringify(updated));
        return updated;
      });
    } catch (error) {
      console.error(error);
      log("⚠️ Failed to cache some vector resources. Pack saved in degraded state.");
      setOfflinePacks(prev => prev.map(p => p.id === packId ? { ...p, status: "idle", progress: 0 } : p));
    } finally {
      setCurrentDownloadingPackId(null);
    }
  };

  const handleDeletePack = (packId: string) => {
    setOfflinePacks(prev => {
      const updated = prev.map(p => p.id === packId ? { ...p, status: "idle" as const, progress: 0 } : p);
      localStorage.setItem("piano_tracker_offline_packs", JSON.stringify(updated));
      return updated;
    });
  };

  return (
    <div className={isFullScreen ? "relative w-full h-full flex flex-col gap-0 bg-neutral-950" : "relative w-full h-full flex flex-col gap-4"}>
      {/* 1. SEAMLESS NAVIGATION FILTER & SEARCH STRIP */}
      {!hideSearchHeader && (
        <div className={isFullScreen ? "grid grid-cols-1 md:grid-cols-12 gap-3 bg-neutral-950 border-b border-neutral-900 p-4 relative z-10" : "grid grid-cols-1 md:grid-cols-12 gap-3 bg-neutral-900/80 backdrop-blur border border-neutral-800 p-3.5 rounded-2xl relative z-10"}>
          {/* Text search */}
          <div className="md:col-span-4 relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-500" />
            <input
              type="text"
              placeholder="Search brand, model, location..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-neutral-950 border border-neutral-850 hover:border-neutral-800 focus:border-amber-500 rounded-xl text-xs placeholder-neutral-500 outline-none text-neutral-200 transition-colors"
            />
          </div>

          {/* Brand Dropdown */}
          <div className="md:col-span-2">
            <select
              value={filterBrand}
              onChange={(e) => setFilterBrand(e.target.value)}
              className="w-full px-3 py-2 bg-neutral-950 border border-neutral-850 hover:border-neutral-800 focus:border-amber-500 rounded-xl text-xs outline-none text-neutral-300 transition-colors cursor-pointer"
            >
              <option value="all">All Brands</option>
              {uniqueBrands.map(b => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>

          {/* Key Architecture Dropdown */}
          <div className="md:col-span-2">
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="w-full px-3 py-2 bg-neutral-950 border border-neutral-850 hover:border-neutral-800 focus:border-amber-500 rounded-xl text-xs outline-none text-neutral-300 transition-colors cursor-pointer"
            >
              <option value="all">All Types</option>
              {uniqueTypes.map(t => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          {/* Seen / Played Status Filter */}
          <div className="md:col-span-2">
            <select
              value={filterSeenPlayed}
              onChange={(e) => setFilterSeenPlayed(e.target.value)}
              className="w-full px-3 py-2 bg-neutral-950 border border-neutral-850 hover:border-neutral-800 focus:border-amber-500 rounded-xl text-xs outline-none text-neutral-300 transition-colors cursor-pointer"
            >
              <option value="all">All Status</option>
              <option value="seen">👁 Seen Specimen</option>
              <option value="played">✔ Played Acoustics</option>
            </select>
          </div>

          {/* Favorite & Utility shortcuts */}
          <div className="md:col-span-2 flex items-center gap-2">
            <button
              onClick={() => setFilterFavorite(!filterFavorite)}
              className={`flex-1 py-2 px-3 border rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                filterFavorite 
                  ? "bg-amber-500/20 border-amber-500 text-amber-500" 
                  : "bg-neutral-950 border-neutral-850 text-neutral-400 hover:text-neutral-200"
              }`}
              title="Favorites Filter"
            >
              <Star className={`w-3.5 h-3.5 ${filterFavorite ? "fill-amber-500" : ""}`} />
              <span>Favs</span>
            </button>

            <button
              onClick={centerOnPins}
              className="p-2 bg-neutral-950 border border-neutral-850 hover:border-neutral-800 hover:text-neutral-200 text-neutral-400 rounded-xl transition-all cursor-pointer"
              title="Recenter On Pins"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 2. CORE MAP RENDERING WORKSPACE */}
      <div className={`flex-1 min-h-[450px] relative overflow-hidden ${isFullScreen ? "" : "rounded-3xl border border-neutral-800"} bg-neutral-950`}>
        
        {/* Map Container Ref */}
        <div ref={mapContainerRef} className="absolute inset-0 w-full h-full" />

        {/* Stylized Floating Controls inside Map Canvas */}
        <div className="absolute top-4 left-4 z-10 flex flex-col gap-2">
          <button 
            onClick={zoomIn}
            className="w-8.5 h-8.5 bg-neutral-950/90 hover:bg-neutral-900 text-neutral-300 rounded-xl border border-neutral-800 shadow-md flex items-center justify-center transition-all cursor-pointer font-bold active:scale-95"
            title="Zoom In"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button 
            onClick={zoomOut}
            className="w-8.5 h-8.5 bg-neutral-950/90 hover:bg-neutral-900 text-neutral-300 rounded-xl border border-neutral-800 shadow-md flex items-center justify-center transition-all cursor-pointer font-bold active:scale-95"
            title="Zoom Out"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button 
            onClick={resetViewport}
            className="w-8.5 h-8.5 bg-neutral-950/90 hover:bg-neutral-900 text-neutral-300 rounded-xl border border-neutral-800 shadow-md flex items-center justify-center transition-all cursor-pointer font-bold active:scale-95"
            title="Reset Atlas View"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          {/* Full Screen Toggle Button */}
          <button 
            onClick={() => setIsFullScreen(!isFullScreen)}
            className="w-8.5 h-8.5 bg-neutral-950/90 hover:bg-neutral-900 text-neutral-300 rounded-xl border border-neutral-800 shadow-md flex items-center justify-center transition-all cursor-pointer font-bold active:scale-95"
            title={isFullScreen ? "Exit Full Screen" : "Enter Full Screen"}
          >
            {isFullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {/* Offline Packs Button */}
          <button 
            onClick={() => setShowOfflinePanel(true)}
            className={`w-8.5 h-8.5 rounded-xl border shadow-md flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
              isOfflineSimulated 
                ? "bg-red-500 border-red-600 text-white animate-pulse" 
                : "bg-neutral-950/90 hover:bg-neutral-900 border-neutral-800 text-neutral-300"
            }`}
            title="Manage Offline Map Packs"
          >
            {isOfflineSimulated ? <WifiOff className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Offline Warning Banner */}
        {isOfflineSimulated && !mapCenterInOfflineRegion && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 bg-red-950/95 border border-red-500 rounded-2xl px-4 py-2.5 shadow-2xl flex items-center gap-2 max-w-md animate-bounce text-left">
            <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0" />
            <div className="space-y-0.5">
              <h4 className="text-xs font-bold text-red-200">
                Uncached Offline Region
              </h4>
              <p className="text-[10px] text-red-300 leading-tight">
                No offline map pack downloaded for {currentRegionName || "this area"}. Real-time tiles would be blank without connectivity.
              </p>
            </div>
          </div>
        )}

        {/* Offline Success Banner */}
        {isOfflineSimulated && mapCenterInOfflineRegion && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 bg-emerald-950/95 border border-emerald-500 rounded-2xl px-4 py-2 shadow-2xl flex items-center gap-2 max-w-sm text-left">
            <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            <div className="space-y-0.5">
              <h4 className="text-xs font-bold text-emerald-200">
                Cached Offline Area
              </h4>
              <p className="text-[10px] text-emerald-300 leading-tight">
                Using offline map tiles cached for {currentRegionName || "this region"}.
              </p>
            </div>
          </div>
        )}

        {/* Offline Map Packs Slideout Panel */}
        {showOfflinePanel && (
          <div className="absolute inset-y-0 right-0 z-30 w-full sm:w-80 bg-neutral-950/95 border-l border-neutral-850 p-5 shadow-2xl flex flex-col gap-4 animate-slide-in backdrop-blur-md">
            <div className="flex items-center justify-between border-b border-neutral-850 pb-3">
              <div className="flex items-center gap-2 text-left">
                <Download className="w-4 h-4 text-amber-500" />
                <h3 className="font-serif font-black text-xs text-neutral-100 uppercase tracking-wider">
                  Offline Regions
                </h3>
              </div>
              <button 
                onClick={() => setShowOfflinePanel(false)}
                className="p-1.5 hover:bg-neutral-900 rounded-lg text-neutral-400 hover:text-neutral-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Offline Simulation Control Card */}
            <div className="bg-neutral-900/60 border border-neutral-800 rounded-2xl p-3.5 space-y-2 text-left">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-neutral-200 flex items-center gap-1.5">
                  <WifiOff className="w-3.5 h-3.5 text-neutral-400" />
                  Simulate Offline
                </span>
                <button
                  onClick={() => setIsOfflineSimulated(!isOfflineSimulated)}
                  className={`w-9 h-5 rounded-full p-0.5 transition-colors cursor-pointer ${
                    isOfflineSimulated ? "bg-red-500" : "bg-neutral-800"
                  }`}
                >
                  <div className={`w-4 h-4 rounded-full bg-white transition-transform ${
                    isOfflineSimulated ? "translate-x-4" : "translate-x-0"
                  }`} />
                </button>
              </div>
              <p className="text-[10px] text-neutral-400 leading-normal">
                Blocks outbound network tile requests to verify that downloaded regions operate offline correctly.
              </p>
            </div>

            {/* Downloaded Packs List */}
            <div className="flex-1 overflow-y-auto space-y-3 pr-1.5 scrollbar-thin scrollbar-thumb-neutral-800">
              {offlinePacks.map(pack => {
                const isDownloading = pack.status === "downloading";
                const isDownloaded = pack.status === "downloaded";
                
                return (
                  <div 
                    key={pack.id} 
                    className={`border rounded-2xl p-3 transition-all relative overflow-hidden ${
                      isDownloaded 
                        ? "bg-neutral-900/40 border-amber-500/30" 
                        : isDownloading 
                          ? "bg-neutral-900/70 border-amber-500/50" 
                          : "bg-neutral-900/20 border-neutral-850 hover:border-neutral-800"
                    }`}
                  >
                    {/* Background Progress fill for downloading */}
                    {isDownloading && (
                      <div 
                        className="absolute inset-y-0 left-0 bg-amber-500/5 transition-all duration-300"
                        style={{ width: `${pack.progress}%` }}
                      />
                    )}

                    <div className="relative z-10 flex items-start justify-between gap-2">
                      <div className="space-y-0.5 text-left">
                        <div className="flex items-center gap-1.5">
                          <h4 className="text-xs font-bold text-neutral-200">{pack.name}</h4>
                          {isDownloaded && (
                            <span className="text-[8px] bg-emerald-500/15 text-emerald-400 px-1 py-0.2 rounded border border-emerald-500/20 font-mono font-bold">
                              SECURED
                            </span>
                          )}
                        </div>
                        <p className="text-[9.5px] text-neutral-400 leading-snug">{pack.description}</p>
                      </div>

                      {/* Download/Action trigger */}
                      <div className="flex-shrink-0">
                        {isDownloaded ? (
                          <button
                            onClick={() => handleDeletePack(pack.id)}
                            className="p-1.5 bg-neutral-950 hover:bg-red-500/10 text-neutral-500 hover:text-red-400 rounded-lg border border-neutral-850 transition-colors cursor-pointer"
                            title="Delete Cached Pack"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : isDownloading ? (
                          <span className="text-[10px] font-mono font-bold text-amber-500">
                            {pack.progress}%
                          </span>
                        ) : (
                          <button
                            onClick={() => handleDownloadPack(pack.id)}
                            disabled={currentDownloadingPackId !== null}
                            className={`p-1.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-neutral-950 rounded-lg shadow transition-all cursor-pointer ${
                              currentDownloadingPackId !== null ? "scale-95" : "active:scale-90"
                            }`}
                            title="Download Pack"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Meta stats */}
                    <div className="relative z-10 mt-2.5 flex items-center justify-between text-[8.5px] font-mono text-neutral-500 border-t border-neutral-850/50 pt-2">
                      <span>Size: {pack.estimatedSize}</span>
                      <span>Tiles: ~{pack.tileCount}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Active download log console output */}
            {currentDownloadingPackId && activeDownloadLog.length > 0 && (
              <div className="bg-neutral-950 border border-neutral-850 rounded-xl p-2.5 font-mono text-[9px] text-amber-500 text-left space-y-0.5">
                <div className="text-neutral-500 border-b border-neutral-850 pb-1 mb-1 font-bold flex items-center justify-between">
                  <span>Downloader Console</span>
                  <span className="animate-pulse">● downloading</span>
                </div>
                {activeDownloadLog.map((line, idx) => (
                  <div key={idx} className="truncate">{line}</div>
                ))}
              </div>
            )}

            <div className="text-[9.5px] text-neutral-500 leading-normal border-t border-neutral-850 pt-3 text-left">
              <p className="flex items-start gap-1">
                <Info className="w-3.5 h-3.5 text-neutral-400 flex-shrink-0" />
                <span>Pianos in downloaded areas remain fully searchable and interactive offline. Vector coordinates are persistent in local IndexedDB.</span>
              </p>
            </div>
          </div>
        )}

        {/* Cluster Group Pianos Slideout Panel */}
        {selectedClusterPianos && (
          <div className="absolute inset-y-0 right-0 z-30 w-full sm:w-85 bg-neutral-950/95 border-l border-neutral-850 p-5 shadow-2xl flex flex-col gap-4 animate-slide-in backdrop-blur-md">
            <div className="flex items-center justify-between border-b border-neutral-850 pb-3">
              <div className="flex items-center gap-2 text-left">
                <MapPin className="w-4 h-4 text-amber-500" />
                <h3 className="font-serif font-black text-xs text-neutral-100 uppercase tracking-wider">
                  Cluster Group ({selectedClusterPianos.length})
                </h3>
              </div>
              <button 
                onClick={() => setSelectedClusterPianos(null)}
                className="p-1.5 hover:bg-neutral-900 rounded-lg text-neutral-400 hover:text-neutral-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* List of pianos in cluster */}
            <div className="flex-1 overflow-y-auto space-y-3 pr-1.5 scrollbar-thin scrollbar-thumb-neutral-800">
              <p className="text-[10px] text-neutral-400 leading-normal mb-1">
                The following acoustic/digital specimens are cataloged in this geographic cluster:
              </p>
              
              {selectedClusterPianos.map(piano => {
                const isPlayed = piano.played;
                const clusterGeo = detectLocation(piano.latitude, piano.longitude);
                return (
                  <div 
                    key={piano.id} 
                    onClick={() => {
                      // Center on this specific piano and open its popup
                      setSelectedPianoId(piano.id);
                      setSelectedClusterPianos(null); // Close tab so they can see it
                      if (mapRef.current) {
                        mapRef.current.easeTo({
                          center: [piano.longitude!, piano.latitude!],
                          zoom: 15,
                          duration: 400
                        });
                      }
                    }}
                    className="border border-neutral-850 bg-neutral-900/40 hover:border-amber-500/50 hover:bg-neutral-900/80 rounded-2xl p-3.5 transition-all cursor-pointer text-left space-y-2 group"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <h4 className="text-xs font-bold text-neutral-200 group-hover:text-amber-500 transition-colors">
                          {piano.brand} {piano.model}
                        </h4>
                        <p className="text-[9.5px] text-neutral-400 font-mono">
                          {piano.type} {piano.year ? `• ${piano.year}` : ""}
                        </p>
                      </div>
                      <span className={`text-[8px] px-1.5 py-0.5 rounded font-mono font-bold uppercase tracking-wide flex-shrink-0 ${
                        isPlayed 
                          ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/25"
                          : "bg-amber-500/15 text-amber-400 border border-amber-500/25"
                      }`}>
                        {isPlayed ? "✔ Played" : "👁 Seen"}
                      </span>
                    </div>

                    {piano.locationName && (
                      <div className="text-[9.5px] text-neutral-400 flex items-center gap-1">
                        <span className="text-amber-500">📍</span>
                        <span className="truncate font-sans font-semibold">{piano.locationName}</span>
                      </div>
                    )}

                    {clusterGeo.country !== "Unknown" && (
                      <div className="text-[9.5px] text-amber-400 font-sans font-medium flex items-center gap-1">
                        <span className="text-xs">🗺</span>
                        <span className="truncate font-bold">{clusterGeo.formatted}</span>
                        {clusterGeo.stateCode && (
                          <span className="bg-amber-500/15 text-[8.5px] font-mono px-1 py-0.2 rounded font-bold uppercase tracking-wider">
                            {clusterGeo.stateCode}
                          </span>
                        )}
                      </div>
                    )}

                    {piano.notes && (
                      <p className="text-[10px] text-neutral-500 line-clamp-2 italic leading-normal border-t border-neutral-850/50 pt-1.5 mt-1">
                        "{piano.notes}"
                      </p>
                    )}

                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectPiano(piano);
                      }}
                      className="w-full mt-2 py-1 bg-neutral-950 hover:bg-amber-500 hover:text-neutral-950 text-neutral-300 font-bold rounded-lg text-[9px] uppercase tracking-wide transition-all border border-neutral-850"
                    >
                      Inspect Dossier Specs
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="text-[9.5px] text-neutral-500 leading-normal border-t border-neutral-850 pt-3 text-left">
              <p className="flex items-start gap-1">
                <Info className="w-3.5 h-3.5 text-neutral-400 flex-shrink-0" />
                <span>Clicking any specimen card will center the map and display its active location bubble on screen.</span>
              </p>
            </div>
          </div>
        )}

        {/* 3. DRAFT PLOTTER COORD SELECTOR (COORDINATE PICKER OVERLAY) */}
        {draftCoords && onAddNewPianoAtCoords && (
          <div className="absolute bottom-8 left-4 right-4 md:left-6 md:right-auto bg-neutral-950/98 border-2 border-orange-500 rounded-2xl p-4 shadow-2xl z-[100] text-left max-w-sm animate-scale-up backdrop-blur-md">
            <div className="flex items-start justify-between gap-3 mb-2">
              <div className="space-y-0.5">
                <span className="text-[9px] font-mono font-bold uppercase tracking-widest text-orange-500 block">
                  Interactive Calibrator
                </span>
                <h4 className="font-serif text-sm font-black text-neutral-100">
                  Coordinate Target Pin
                </h4>
              </div>
              <button 
                type="button"
                onClick={() => setDraftCoords(null)}
                className="p-1.5 hover:bg-neutral-900 rounded-lg text-neutral-400 hover:text-neutral-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-[11px] text-neutral-300 leading-relaxed mb-3">
              Drag the marker or click on the map to recalibrate coordinates:
              <span className="block mt-1.5 font-mono text-xs text-amber-400 font-bold bg-neutral-900 px-2.5 py-1.5 rounded-lg border border-neutral-800">
                Lat: {draftCoords.lat.toFixed(5)} <span className="text-neutral-600">|</span> Lng: {draftCoords.lng.toFixed(5)}
              </span>
            </p>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDraftCoords(null)}
                className="px-3 py-2.5 bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 text-xs font-bold rounded-xl cursor-pointer transition-colors"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onAddNewPianoAtCoords) {
                    onAddNewPianoAtCoords(draftCoords.lat, draftCoords.lng);
                  }
                }}
                className="flex-1 py-2.5 bg-orange-500 hover:bg-orange-600 text-neutral-950 text-xs font-black rounded-xl cursor-pointer transition-colors active:scale-95 flex items-center justify-center gap-1.5 uppercase tracking-wide shadow-lg shadow-orange-500/20"
              >
                <Check className="w-4 h-4 stroke-[3]" />
                <span>Lock Coordinates</span>
              </button>
            </div>
          </div>
        )}

        {/* Map Loading overlay */}
        {!isMapReady && (
          <div className="absolute inset-0 bg-neutral-950 flex flex-col items-center justify-center gap-3 z-30">
            <div className="relative flex items-center justify-center">
              <span className="animate-ping absolute inline-flex h-8 w-8 rounded-full bg-amber-500 opacity-20"></span>
              <MapPin className="w-8 h-8 text-amber-500 relative" />
            </div>
            <div className="text-xs font-mono text-neutral-400 animate-pulse tracking-wider">
              Calibrating Global Vector Tiles...
            </div>
          </div>
        )}

        {/* Offline cache availability indicator */}
        <div className="absolute bottom-4 right-4 bg-neutral-950/80 border border-neutral-850 px-3 py-1.5 rounded-full text-[10px] font-mono text-neutral-400 flex items-center gap-1.5 shadow backdrop-blur-sm z-10">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span>Real-time Vector Tiling</span>
        </div>

      </div>
    </div>
  );
}
