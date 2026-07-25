/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { 
  BookOpen, 
  Search, 
  Hash, 
  ArrowLeft, 
  Upload, 
  Info, 
  Database, 
  Check, 
  AlertTriangle, 
  ChevronRight, 
  FileText,
  MapPin,
  Calendar,
  Layers,
  Sparkles,
  RefreshCw,
  SearchCode,
  Plus,
  Eye,
  Coins
} from "lucide-react";
import { getManufacturers, getModels, getSerialNumbers, searchReference, lookupSerialNumber, importReferenceLibrary, checkAndSeedRefDatabase, parseCSVToObjects } from "../dbRef";
import { RefManufacturer, RefModel, RefSerialNumber, PianoType } from "../dbRefTypes";
import { Piano } from "../types";
import PriceEstimate from "./PriceEstimate";

interface PianoRefDatabaseProps {
  onBack: () => void;
  activeThemeId: string;
  onAddToCatalog?: (brand: string, model: string, size: string, type: string) => void;
  pianos?: Piano[];
}

// Helper to format currency values cleanly
const formatPrice = (val: number | undefined): string => {
  if (val === undefined || val === null) return "";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(val);
};

// Helper to convert size (inches) to feet + remaining inches, with cm in parentheses
const formatDimension = (inches: number | undefined, cm: number | undefined, isUpright: boolean = false): string => {
  if (!inches && !cm) return "N/A";
  
  let displayInches = inches;
  let displayCm = cm;
  
  if (!displayInches && displayCm) {
    displayInches = displayCm / 2.54;
  } else if (displayInches && !displayCm) {
    displayCm = Math.round(displayInches * 2.54);
  }
  
  if (!displayInches) return "N/A";
  
  if (isUpright) {
    const roundedInches = Math.round(displayInches * 10) / 10;
    return `${roundedInches} in (${displayCm} cm)`;
  }
  
  const feet = Math.floor(displayInches / 12);
  const remainingInches = Math.round((displayInches % 12) * 10) / 10;
  
  const feetStr = feet > 0 ? `${feet} ft` : "";
  const inchesStr = remainingInches > 0 ? ` ${remainingInches} in` : "";
  
  let ftInText = `${feetStr}${inchesStr}`.trim();
  if (!ftInText) {
    ftInText = `${remainingInches} in`;
  }
  
  return `${ftInText} (${displayCm} cm)`;
};

// Helper to determine logical sorting size in inches (length for grand, height for others)
const getModelSizeInches = (m: any): number => {
  if (m.grandLengthInches) return m.grandLengthInches;
  if (m.grandLengthCm) return m.grandLengthCm / 2.54;
  if (m.uprightHeightInches) return m.uprightHeightInches;
  if (m.uprightHeightCm) return m.uprightHeightCm / 2.54;
  return 0;
};

// Helper to sort models longest/tallest first
const sortModelsBySizeDescending = (modelsList: any[]): any[] => {
  return [...modelsList].sort((a, b) => getModelSizeInches(b) - getModelSizeInches(a));
};

export interface RolandModelSpec {
  name: string;
  type: string;
  era: string;
  action: string;
  engine: string;
  description: string;
  prefixFormat: string;
  howItWorks: string;
  expectedPrefixes: string[];
}

export const ROLAND_MODEL_SPECS: RolandModelSpec[] = [
  {
    name: "LX-9 / LX-6 / LX-5 Series",
    type: "Flagship Luxury Upright Console Series (2024)",
    era: "2024 - Present",
    action: "Hybrid Grand Accent Keyboard with Haptic Feed (LX-9) or PHA-100 Hybrid Action (LX-6/LX-5)",
    engine: "Piano Reality Modeling Sound Engine",
    description: "Roland's state-of-the-art 2024 luxury vertical console series. Features advanced Piano Reality modeling, high-wall acoustical wood cabinetry, and tactile haptic key feedback to simulate real soundboard vibrations.",
    prefixFormat: "Two-letter code starting with 'J' (2024), 'K' (2025), etc.",
    howItWorks: "Decoded via the modern 2-letter matrix. The first letter denotes the year ('J' = 2024) and the second is the month letter (e.g., 'E' = May). Therefore, an LX-9 manufactured in May 2024 has the serial prefix 'JE'.",
    expectedPrefixes: ["JA", "JB", "JC", "JD", "JE", "JF", "JG", "JH", "JI", "JJ", "JK", "JL", "KA"]
  },
  {
    name: "LX708 / LX706 / LX705 Series",
    type: "Luxury Vertical Console Digital Piano",
    era: "2018 - 2023",
    action: "Hybrid Grand Keyboard (LX708/LX706) or PHA-50 (LX705)",
    engine: "PureAcoustic Piano Modeling with dual sound engines",
    description: "Roland's landmark luxury upright console series, featuring high-walled wooden cabinetry, multi-channel acoustic projection systems, and raw physical modeling instead of samples.",
    prefixFormat: "Two-letter code starting with 'D' (2018), 'E' (2019), 'F' (2020), 'G' (2021), 'H' (2022), 'I' (2023).",
    howItWorks: "The serial number begins with a two-letter date code. The first letter denotes the year (e.g., 'D' = 2018) and the second letter represents the month (e.g., 'C' = March). An LX708 built in April 2019 would begin with 'ED'.",
    expectedPrefixes: ["DL", "EA", "FA", "GA", "HA", "IA"]
  },
  {
    name: "HP704 / HP702 Series",
    type: "Premium Home Console Digital Piano",
    era: "2019 - Present",
    action: "PHA-50 wood-molded hybrid (HP704) or PHA-4 Standard (HP702)",
    engine: "SuperNATURAL Piano Modeling",
    description: "Roland's primary high-performance home cabinet pianos, delivering sophisticated traditional aesthetics coupled with elite sound projection and response.",
    prefixFormat: "Two-letter code starting with 'E' (2019), 'F' (2020), 'G' (2021), 'H' (2022), 'I' (2023), 'J' (2024), 'K' (2025).",
    howItWorks: "Decoded via the two-letter prefix. The first letter maps to the release year starting in 2019 ('E') and subsequent production years. The second letter defines the calendar month (A=Jan, B=Feb, ..., L=Dec).",
    expectedPrefixes: ["EA", "FA", "GA", "HA", "IA", "JA", "KA"]
  },
  {
    name: "GP-9 / GP-6 / GP-3 Series",
    type: "Flagship Grand Digital Piano",
    era: "2023 - Present",
    action: "Piano Reality Hybrid Premium Action with Escapement",
    engine: "Piano Reality Modeling Sound Engine",
    description: "Elegant polished ebony digital mini-grand and full grand models, featuring moving keys, haptic key vibration, and sophisticated sound modeling.",
    prefixFormat: "Two-letter code starting with 'I' (2023), 'J' (2024), 'K' (2025).",
    howItWorks: "The modern GP series began production in early 2023. Thus, legitimate serial prefixes must start with 'I' (2023), 'J' (2024), or 'K' (2025). The second letter (A-L) reveals the exact month of assembly in Japan.",
    expectedPrefixes: ["IA", "JA", "KA"]
  },
  {
    name: "KF-10 Kiyola Series",
    type: "Artisan Handcrafted Solid Wood Console",
    era: "2015 - Present",
    action: "PHA-50 hybrid wood/plastic keyboard action",
    engine: "SuperNATURAL Piano Modeling",
    description: "An elegant, bespoke collaboration with Karimoku, Japan's premier handcrafted wooden furniture designer. Boasts solid wood cabinets in natural finishes (Oak, Walnut, Pure White) and organic sound design.",
    prefixFormat: "Two-letter code starting with 'A' (2015) up to 'K' (2025).",
    howItWorks: "Decoded with standard post-1989 date codes. 'A' denotes its initial 2015 introduction, continuing sequentially. Second letter represents month of artisan assembly in Karimoku, Japan.",
    expectedPrefixes: ["AA", "BA", "CA", "DA", "EA", "FA", "GA", "HA", "IA", "JA", "KA"]
  },
  {
    name: "RP701 / RP107 / F701 / F107 Series",
    type: "Family & Minimalist Lifestyle Consoles",
    era: "2020 - Present",
    action: "PHA-4 Standard Keyboard with escapement and Ivory Feel",
    engine: "SuperNATURAL Piano Sound",
    description: "Sleek contemporary (F701/107) and standard home (RP701/107) console lines. Melds award-winning compact layouts with immersive Bluetooth features, standard PHA-4 keys, and organic SuperNATURAL synthesis.",
    prefixFormat: "Two-letter code starting with 'F' (2020), 'G' (2021), 'H' (2022), 'I' (2023), 'J' (2024), 'K' (2025).",
    howItWorks: "Utilizes the post-1989 2-letter serial code system. First character maps to the year ('F'=2020, 'G'=2021, 'H'=2022, etc.) and second character represents the month of production.",
    expectedPrefixes: ["FA", "GA", "HA", "IA", "JA", "KA"]
  },
  {
    name: "FP-90X / FP-60X / FP-30X Series",
    type: "Premium Portable Stage Piano",
    era: "2021 - Present",
    action: "PHA-50 Wood Hybrid (FP-90X) or PHA-4 Standard (FP-60X/30X)",
    engine: "PureAcoustic Modeling (FP-90X) or SuperNATURAL Modeling",
    description: "Roland's world-standard portable slabs, bridging portable gigs with uncompromising soundboard emulation, bluetooth audio, and high-fidelity key touch.",
    prefixFormat: "Two-letter code starting with 'G' (2021), 'H' (2022), 'I' (2023), 'J' (2024), 'K' (2025).",
    howItWorks: "These models are decoded with the post-1989 letter-date matrix. A serial number starting with 'H' represents 2022, and 'K' represents November. A serial code starting with 'HK' indicates a November 2022 manufacture date.",
    expectedPrefixes: ["GA", "HA", "IA", "JA", "KA"]
  },
  {
    name: "FP-10 Series",
    type: "Ultra-Compact Entry-Level Portable Slab",
    era: "2019 - Present",
    action: "PHA-4 Standard Keyboard with escapement and Ivory Feel",
    engine: "SuperNATURAL Piano Sound",
    description: "The gold standard for ultra-portable, budget-conscious weighted keyboards. Boasts the same authentic PHA-4 hammer action found in higher-tier models in an extremely small, highly transportable format.",
    prefixFormat: "Two-letter code starting with 'E' (2019), 'F' (2020), 'G' (2021), 'H' (2022), 'I' (2023), 'J' (2024), 'K' (2025).",
    howItWorks: "First letter of prefix denotes manufacturing year starting with 'E' for 2019. Second letter maps to month (A=Jan, B=Feb, ..., L=Dec).",
    expectedPrefixes: ["EA", "FA", "GA", "HA", "IA", "JA", "KA"]
  },
  {
    name: "DP603 Series",
    type: "Slim Contemporary Console Digital Piano",
    era: "2016 - 2022",
    action: "PHA-50 hybrid wood/plastic keyboard action",
    engine: "SuperNATURAL Piano Modeling",
    description: "Sleek, minimalist console cabinet with a lid that folds flat, making it perfect for contemporary living spaces and urban apartments.",
    prefixFormat: "Two-letter code starting with 'B' (2016), 'C' (2017), 'D' (2018), 'E' (2019), 'F' (2020), 'G' (2021), 'H' (2022).",
    howItWorks: "Decoded using the standard letters where 'B' represents the 2016 release year, scaling up through 'H' (2022) when the model was succeeded.",
    expectedPrefixes: ["BA", "CA", "DA", "EA", "FA", "GA", "HA"]
  },
  {
    name: "Legacy Digital Pianos (Pre-2000)",
    type: "Vintage Console & Stage Digital Instruments",
    era: "1972 - 1999",
    action: "Early weighted keyboard actions (e.g. Roland AP-7, early hammer actions)",
    engine: "Structured Adaptive (SA) Synthesis or early PCM/PCM-hybrid",
    description: "Vintage instruments such as the HP-1000, HP-3000, RD-500, EP-9, and early HP series digital pianos from the 1980s and 90s.",
    prefixFormat: "Sequential 6-digit numeric serial number (Pre-1989) or early two-letter prefix (1989-1999) from A-K.",
    howItWorks: "Instruments made before 1989 use a sequential 6-digit numeric code. Post-1989 models use the two-letter code starting with 'A' (1989) to 'K' (1999).",
    expectedPrefixes: ["100000-999999", "AA-KL"]
  },
  {
    name: "LX-17 / LX-7 Series",
    type: "Premium High-Back Console Pianos",
    era: "2015 - 2018",
    action: "PHA-50 Wood/Molded Hybrid Action",
    engine: "SuperNATURAL Piano Modeling",
    description: "The predecessors to the LX700 series. These were the first Roland pianos to feature the PHA-50 keyboard and fully modeled (not sampled) piano sounds in a high-walled upright cabinet.",
    prefixFormat: "Two-letter code starting with 'A' (2015), 'B' (2016), 'C' (2017), 'D' (2018).",
    howItWorks: "Decoded via the modern 2-letter matrix. The first letter denotes the year ('A' = 2015) and the second is the month letter. This series was largely replaced by the LX700 series in late 2018.",
    expectedPrefixes: ["AA", "BA", "CA", "DA"]
  },
  {
    name: "HP605 / HP603 / HP601 Series",
    type: "Premium Home Console Series",
    era: "2015 - 2019",
    action: "PHA-50 Wood/Molded Hybrid Action",
    engine: "SuperNATURAL Piano Modeling",
    description: "Roland's flagship home consoles of the mid-2010s. They introduced the modern modeling engine and Bluetooth MIDI connectivity to the standard HP line.",
    prefixFormat: "Two-letter code starting with 'A' (2015) through 'E' (2019).",
    howItWorks: "Uses the standard two-letter prefix. A serial starting with 'B' indicates a 2016 manufacture date, while 'E' indicates the final production run in 2019.",
    expectedPrefixes: ["AA", "BA", "CA", "DA", "EA"]
  },
  {
    name: "FP-90 / FP-60 / FP-30 Series",
    type: "Advanced Portable Stage Pianos",
    era: "2016 - 2020",
    action: "PHA-50 (FP-90) or PHA-4 Standard (FP-60/30)",
    engine: "SuperNATURAL Piano Modeling (FP-90) / Sampling (FP-60/30)",
    description: "The 'Pre-X' generation of the FP series. These models established the FP series as the market leader for portable weighted-action pianos.",
    prefixFormat: "Two-letter code starting with 'B' (2016) through 'F' (2020).",
    howItWorks: "Decoded via the two-letter prefix. These models were succeeded by the 'X' series (FP-30X, etc.) in early 2021 (Year Letter 'G').",
    expectedPrefixes: ["BA", "CA", "DA", "EA", "FA"]
  },
  {
    name: "RD-2000 / RD-88 / RD-08",
    type: "Professional Stage Pianos",
    era: "2017 - Present",
    action: "PHA-50 (RD-2000) or PHA-4 Standard (RD-88/08)",
    engine: "V-Piano Technology & SuperNATURAL",
    description: "The current standard for professional touring keyboardists. The RD-2000 uses dual sound engines for maximum realism, while the RD-88 offers a lightweight, compact alternative.",
    prefixFormat: "Two-letter code starting with 'C' (2017) to 'K' (2025).",
    howItWorks: "Standard alphanumeric date coding. Note that RD-2000s are still in production, so prefixes can span from 'C' all the way to 'K'.",
    expectedPrefixes: ["CA", "DA", "EA", "FA", "GA", "HA", "IA", "JA", "KA"]
  },
  {
    name: "GP609 / GP607 Series",
    type: "Digital Grand Piano Series",
    era: "2017 - 2022",
    action: "PHA-50 Wood/Molded Hybrid Action",
    engine: "SuperNATURAL Piano Modeling",
    description: "The previous generation of Roland's digital grands. Features a multi-channel speaker system housed in a high-gloss mini-grand (GP607) or full-grand (GP609) cabinet.",
    prefixFormat: "Two-letter code starting with 'C' (2017) through 'H' (2022).",
    howItWorks: "Mapped to the 2015-base cycle. An 'F' prefix indicates a 2020 build. These were replaced by the GP-9 and GP-6 in 2023.",
    expectedPrefixes: ["CA", "DA", "EA", "FA", "GA", "HA"]
  },
  {
    name: "HP508 / HP506 / HP504 Series",
    type: "Mid-Era Home Console Series",
    era: "2014 - 2015",
    action: "PHA-4 Concert Action with Escapement",
    engine: "SuperNATURAL Piano (Sampling + Modeling Hybrid)",
    description: "The last of the HP series to use the PHA-4 Concert action before the switch to the PHA-50. Highly regarded for their acoustic-style key feel and 'Dynamic Harmonic' tonal features.",
    prefixFormat: "Two-letter code starting with 'Z' (2014) or 'A' (2015).",
    howItWorks: "These models straddle the 2014/2015 transition. 'Z' represents the final months of the previous letter cycle (2014), while 'A' represents 2015.",
    expectedPrefixes: ["ZA", "ZL", "AA", "AL"]
  },
  {
    name: "RP501R / RP401R / F-140R / F-130R",
    type: "Compact & Contemporary Home Series",
    era: "2014 - 2020",
    action: "PHA-4 Standard Keyboard",
    engine: "SuperNATURAL Piano Sound",
    description: "Popular mid-range consoles for students and small apartments. These were the first entry-level Roland consoles to feature Bluetooth and the PHA-4 action.",
    prefixFormat: "Two-letter code starting with 'Z' (2014) through 'F' (2020).",
    howItWorks: "Standard date code matrix. These models were very long-lived, so prefixes vary widely from 'Z' through 'F'.",
    expectedPrefixes: ["ZA", "AA", "BA", "CA", "DA", "EA", "FA"]
  },
  {
    name: "V-Piano / V-Piano Grand",
    type: "Flagship Physical Modeling Piano",
    era: "2009 - 2015",
    action: "PHA-III Ivory Feel with Escapement",
    engine: "V-Piano Component-Based Modeling",
    description: "A revolutionary instrument that abandoned sampling entirely in favor of digital component modeling. The V-Piano allowed users to 'tweak' virtual strings and hammers.",
    prefixFormat: "Two-letter code starting with 'U' (2009) through 'A' (2015).",
    howItWorks: "Uses the earlier part of the modern letter cycle. 'U' (2009), 'V' (2010), 'W' (2011), 'X' (2012), 'Y' (2013), 'Z' (2014), 'A' (2015).",
    expectedPrefixes: ["UA", "VA", "WA", "XA", "YA", "ZA", "AA"]
  },
  {
    name: "DP90 / DP90S / DP90e",
    type: "Designer Slimline Series",
    era: "2012 - 2016",
    action: "PHA-III (DP90) or PHA-4 (DP90e)",
    engine: "SuperNATURAL Piano",
    description: "The predecessors to the DP603. Known for their flat-top lid design and high-quality internal speaker systems relative to their slim depth.",
    prefixFormat: "Two-letter code starting with 'X' (2012) through 'B' (2016).",
    howItWorks: "Decoded via the letter matrix. 'X'=2012, 'Y'=2013, 'Z'=2014, 'A'=2015, 'B'=2016.",
    expectedPrefixes: ["XA", "YA", "ZA", "AA", "BA"]
  }
];

type RefSubTab = "home" | "brands" | "models" | "serials" | "valuation" | "search" | "import" | "about";

export default function PianoRefDatabase({ onBack, activeThemeId, onAddToCatalog, pianos = [] }: PianoRefDatabaseProps) {
  const [subTab, setSubTab] = useState<RefSubTab>("home");
  
  // Helper to get seen and played counts of a reference model from logged user pianos
  const getCountsForModel = (modelBrand: string, modelName: string) => {
    const normBrand = modelBrand.trim().toLowerCase();
    const normModel = modelName.trim().toLowerCase();
    
    const matches = pianos.filter(p => {
      const pBrand = p.brand ? p.brand.trim().toLowerCase() : "";
      const pModel = p.model ? p.model.trim().toLowerCase() : "";
      return pBrand === normBrand && pModel === normModel;
    });
    
    const seenCount = matches.filter(p => p.seen).length;
    const playedCount = matches.filter(p => p.played).length;
    
    return { seenCount, playedCount };
  };
  
  // Database states
  const [manufacturers, setManufacturers] = useState<RefManufacturer[]>([]);
  const [models, setModels] = useState<RefModel[]>([]);
  const [serialNumbers, setSerialNumbers] = useState<RefSerialNumber[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Search screen states
  const [searchQuery, setSearchQuery] = useState("");
  const [searchTypeFilter, setSearchTypeFilter] = useState<string>("");
  const [searchResults, setSearchResults] = useState<{
    manufacturers: RefManufacturer[];
    models: RefModel[];
  }>({ manufacturers: [], models: [] });

  // Serial lookup states
  const [lookupBrand, setLookupBrand] = useState("");
  const [lookupSerial, setLookupSerial] = useState("");
  const [lookupResult, setLookupResult] = useState<any | null>(null);
  const [selectedRolandModel, setSelectedRolandModel] = useState<string>("");

  // Brand browser selection
  const [selectedBrand, setSelectedBrand] = useState<string | null>(null);

  // Reseed states
  const [showReseedConfirm, setShowReseedConfirm] = useState(false);
  const [reseedSuccessMessage, setReseedSuccessMessage] = useState<string | null>(null);

  // Import states
  const [importTargetStore, setImportTargetStore] = useState<"manufacturers" | "models" | "serials">("models");
  const [importText, setImportText] = useState("");
  const [importFormat, setImportFormat] = useState<"json" | "csv">("json");
  const [importStatus, setImportStatus] = useState<{
    success?: boolean;
    message?: string;
    insertedM?: number;
    insertedMod?: number;
    insertedS?: number;
    warnings?: string[];
    errors?: string[];
  } | null>(null);

  // Load baseline data on boot
  const reloadData = async (force = false) => {
    setIsLoading(true);
    try {
      await checkAndSeedRefDatabase(force);
      const m = await getManufacturers();
      const mod = await getModels();
      const s = await getSerialNumbers();
      setManufacturers(m);
      setModels(mod);
      setSerialNumbers(s);
      
      if (m.length > 0 && (!lookupBrand || force)) {
        setLookupBrand(m[0].brand);
      }
    } catch (e) {
      console.error("Error loading reference database state:", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    reloadData();
  }, []);

  // Update live search results
  useEffect(() => {
    const fetchSearch = async () => {
      const results = await searchReference(searchQuery, searchTypeFilter);
      setSearchResults(results);
    };
    fetchSearch();
  }, [searchQuery, searchTypeFilter, manufacturers, models]);

  // Execute Serial Lookup
  const handleSerialLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupBrand || !lookupSerial.trim()) return;
    const res = await lookupSerialNumber(lookupBrand, lookupSerial, lookupBrand === "Roland" ? selectedRolandModel : undefined);
    setLookupResult(res);
  };

  // Execute Import
  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportStatus(null);
    if (!importText.trim()) {
      setImportStatus({ success: false, errors: ["Please enter or drop data to import."] });
      return;
    }

    try {
      let mRaw: any[] = [];
      let modRaw: any[] = [];
      let serRaw: any[] = [];

      let parsedObjects: any[] = [];

      if (importFormat === "json") {
        try {
          const parsed = JSON.parse(importText);
          parsedObjects = Array.isArray(parsed) ? parsed : [parsed];
        } catch (je) {
          throw new Error("Invalid JSON syntax. Please verify commas and matching brackets.");
        }
      } else {
        parsedObjects = parseCSVToObjects(importText);
        if (parsedObjects.length === 0) {
          throw new Error("CSV parsing yielded empty rows. Verify header line exists.");
        }
      }

      // Map raw data based on selected target store
      if (importTargetStore === "manufacturers") {
        mRaw = parsedObjects;
      } else if (importTargetStore === "models") {
        modRaw = parsedObjects;
      } else {
        serRaw = parsedObjects;
      }

      const res = await importReferenceLibrary(mRaw, modRaw, serRaw);
      setImportStatus({
        success: res.success,
        message: res.success ? "Import batch processed successfully!" : "Import processed with critical abort issues.",
        insertedM: res.insertedManufacturers,
        insertedMod: res.insertedModels,
        insertedS: res.insertedSerialNumbers,
        warnings: res.warnings,
        errors: res.errors
      });

      // Reload dataset to sync state
      await reloadData();
    } catch (err: any) {
      setImportStatus({
        success: false,
        errors: [err.message || "An unknown parsing error occurred during import."]
      });
    }
  };

  // Seeding/Reset helper
  const handleForceReseed = () => {
    setShowReseedConfirm(true);
  };

  const executeReseed = async () => {
    setShowReseedConfirm(false);
    await reloadData(true);
    setReseedSuccessMessage("Database reseeded successfully with the fully expanded reference library (including Yamaha, Steinway, Kawai, Bösendorfer, Baldwin, C. Bechstein, Pearl River, Essex, Schimmel, Young Chang, Haddorff, and more)!");
    setTimeout(() => {
      setReseedSuccessMessage(null);
    }, 5000);
  };

  return (
    <div className="space-y-6 text-neutral-200">
      
      {/* Custom Reseed Confirmation Modal */}
      {showReseedConfirm && (
        <div className="fixed inset-0 bg-neutral-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl text-left">
            <div className="flex items-start gap-3">
              <div className="p-3 bg-amber-500/10 text-amber-500 rounded-xl shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="space-y-1.5 text-left">
                <h3 className="text-base font-serif font-bold text-neutral-100">Force Database Reseed?</h3>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  This will reset your local Reference Database and load the fully expanded, verified catalog containing <strong>23 manufacturer brands</strong> and over <strong>340 iconic models</strong> (including Yamaha, Steinway, Kawai, Bösendorfer, Baldwin, C. Bechstein, Pearl River, Essex, Schimmel, Young Chang, Haddorff, and more).
                </p>
                <p className="text-[11px] text-neutral-500 italic">
                  * Any custom models you manually imported with identical IDs will be overwritten during re-initialization.
                </p>
              </div>
            </div>
            
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                onClick={() => setShowReseedConfirm(false)}
                className="px-4 py-2 bg-neutral-950 hover:bg-neutral-850 text-neutral-400 hover:text-neutral-200 border border-neutral-800 rounded-xl text-xs font-mono transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={executeReseed}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-neutral-950 font-bold rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-lg shadow-amber-500/10"
              >
                <RefreshCw className="w-3.5 h-3.5 animate-spin-slow" />
                <span>Yes, Reseed Now</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Success Toast */}
      {reseedSuccessMessage && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 max-w-md w-full px-4">
          <div className="bg-neutral-900 border border-neutral-800 border-l-4 border-l-emerald-500 text-neutral-200 p-4 rounded-xl shadow-xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 bg-emerald-500/10 text-emerald-500 rounded-lg shrink-0">
                <Check className="w-4 h-4" />
              </div>
              <p className="text-xs font-semibold text-neutral-100">{reseedSuccessMessage}</p>
            </div>
            <button 
              onClick={() => setReseedSuccessMessage(null)}
              className="text-neutral-500 hover:text-neutral-300 text-xs font-mono cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
      
      {/* Back Button and Section Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-neutral-900 pb-5">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-2 bg-neutral-900 hover:bg-neutral-850 border border-neutral-800 rounded-xl text-neutral-400 hover:text-amber-500 transition-colors cursor-pointer"
            title="Return to Curator Dashboard"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="text-left">
            <h2 className="text-2xl font-serif font-bold text-neutral-100 tracking-wide flex items-center gap-2">
              <Database className="w-6 h-6 text-amber-500" />
              <span>Offline Reference Database</span>
            </h2>
            <p className="text-xs text-neutral-500">Fast indexed model lookup & serial diagnostics (100% Client-Side SQLite Paradigm)</p>
          </div>
        </div>

        {/* Database Status Pill */}
        <div className="flex items-center gap-2">
          <div className="px-3 py-1 bg-neutral-950 border border-neutral-800 rounded-full text-[10px] font-mono text-neutral-400 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
            <span>Offline Indexer Active</span>
          </div>
          <button 
            onClick={handleForceReseed}
            className="px-3 py-1 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 rounded-full text-[10px] font-mono text-amber-400 hover:text-amber-300 transition-all flex items-center gap-1 cursor-pointer"
            title="Force Reseed / Sync Latest Models"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Force Reseed</span>
          </button>
        </div>
      </div>

      {/* Internal Navigation Sub-tabs */}
      <div className="flex flex-wrap gap-2 border-b border-neutral-900/60 pb-3">
        {[
          { id: "home", label: "Library Home", icon: BookOpen },
          { id: "brands", label: "Brand Browser", icon: Layers },
          { id: "models", label: "Model Catalog", icon: Sparkles },
          { id: "serials", label: "Serial Lookup", icon: Hash },
          { id: "valuation", label: "Price Estimate", icon: Coins },
          { id: "search", label: "Full-Text Search", icon: Search },
          { id: "import", label: "Data Importer", icon: Upload },
          { id: "about", label: "Architecture (ERD)", icon: Info },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = subTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setSubTab(tab.id as RefSubTab);
                setImportStatus(null);
                setLookupResult(null);
              }}
              className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
                isActive 
                  ? "bg-amber-500 text-neutral-950 shadow-md shadow-amber-500/10" 
                  : "bg-neutral-900 hover:bg-neutral-850 text-neutral-400 hover:text-neutral-200 border border-neutral-800/60"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <div className="py-20 text-center space-y-3">
          <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <span className="text-xs font-mono text-neutral-500 block">Initializing offline query indexers...</span>
        </div>
      ) : (
        <div className="animate-page-enter">
          
          {/* ======================================= */}
          {/* SUB-TAB 1: REFERENCE DATABASE HOME      */}
          {/* ======================================= */}
          {subTab === "home" && (
            <div className="space-y-6 text-left">
              {/* Database Updates Callout Banner */}
              <div className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border border-amber-500/30 p-5 rounded-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shadow-lg shadow-amber-500/2">
                <div className="space-y-1">
                  <h4 className="text-sm font-bold text-amber-400 flex items-center gap-1.5">
                    <Database className="w-4 h-4 text-amber-500" />
                    <span>Reference Catalog Updates Loaded</span>
                  </h4>
                  <p className="text-xs text-neutral-400 max-w-2xl leading-relaxed">
                    We recently expanded our offline catalog with <strong>6 vintage Sohmer models</strong> and <strong>6 global Pearl River models</strong>. If you are using an existing session, please click the button to re-seed and synchronize your local IndexedDB database.
                  </p>
                </div>
                <button
                  onClick={handleForceReseed}
                  className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 active:scale-95 text-neutral-950 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shadow-md shadow-amber-500/10 shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Force Reseed Database</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Stat 1: Brands count */}
                <div 
                  onClick={() => setSubTab("brands")}
                  className="premium-card bg-neutral-900 border border-neutral-800/80 p-5 rounded-2xl hover:border-amber-500/30 cursor-pointer flex justify-between items-center group"
                >
                  <div>
                    <span className="text-[10px] font-mono text-neutral-500 uppercase tracking-widest block">Tracked Builders</span>
                    <span className="text-3xl font-serif font-black text-neutral-100 group-hover:text-amber-500 transition-colors mt-1 block">
                      {manufacturers.length}
                    </span>
                    <span className="text-xs text-neutral-400 mt-1 block">Verified manufacturers</span>
                  </div>
                  <div className="p-3 bg-neutral-950 border border-neutral-800 rounded-xl text-amber-500">
                    <Layers className="w-6 h-6" />
                  </div>
                </div>

                {/* Stat 2: Models count */}
                <div 
                  onClick={() => setSubTab("models")}
                  className="premium-card bg-neutral-900 border border-neutral-800/80 p-5 rounded-2xl hover:border-amber-500/30 cursor-pointer flex justify-between items-center group"
                >
                  <div>
                    <span className="text-[10px] font-mono text-neutral-500 uppercase tracking-widest block">Structural Models</span>
                    <span className="text-3xl font-serif font-black text-neutral-100 group-hover:text-amber-500 transition-colors mt-1 block">
                      {models.length}
                    </span>
                    <span className="text-xs text-neutral-400 mt-1 block">Grands, uprights & consoles</span>
                  </div>
                  <div className="p-3 bg-neutral-950 border border-neutral-800 rounded-xl text-amber-500">
                    <Sparkles className="w-6 h-6" />
                  </div>
                </div>

                {/* Stat 3: Serial ledger span */}
                <div 
                  onClick={() => setSubTab("serials")}
                  className="premium-card bg-neutral-900 border border-neutral-800/80 p-5 rounded-2xl hover:border-amber-500/30 cursor-pointer flex justify-between items-center group"
                >
                  <div>
                    <span className="text-[10px] font-mono text-neutral-500 uppercase tracking-widest block">Serial Ledger Sheets</span>
                    <span className="text-3xl font-serif font-black text-neutral-100 group-hover:text-amber-500 transition-colors mt-1 block">
                      {serialNumbers.length}
                    </span>
                    <span className="text-xs text-neutral-400 mt-1 block">Annual production markers</span>
                  </div>
                  <div className="p-3 bg-neutral-950 border border-neutral-800 rounded-xl text-amber-500">
                    <Hash className="w-6 h-6" />
                  </div>
                </div>
              </div>

              {/* Quick Serial Lookup Hero block */}
              <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="space-y-2 max-w-xl">
                  <h3 className="text-lg font-serif font-bold text-neutral-200">Instant Serial Diagnostic Tool</h3>
                  <p className="text-xs text-neutral-400 leading-relaxed">
                    Have a serial number stamped on a soundboard or iron plate? Select a manufacturer and type the number below. Our database index will cross-reference historical sheets to fetch the year of craft.
                  </p>
                </div>
                <button
                  onClick={() => setSubTab("serials")}
                  className="px-5 py-3 bg-amber-500 hover:bg-amber-600 text-neutral-950 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
                >
                  <span>Open Lookup Tool</span>
                  <ChevronRight className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>

              {/* Data Import Prompt */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-neutral-800 bg-neutral-900/40 p-5 rounded-2xl text-left space-y-3">
                  <h4 className="text-sm font-serif font-bold text-neutral-300">How data imports work</h4>
                  <p className="text-xs text-neutral-500 leading-relaxed">
                    This offline engine handles bulk CSV and JSON structures directly. Go to the <strong>Data Importer</strong> tab, select your target database sheet (Manufacturers, Models, or Serials), paste or write your records, and trigger the parser. The indexer will instantly compute integrity checks and discard duplicates.
                  </p>
                  <button
                    onClick={() => setSubTab("import")}
                    className="text-xs font-bold text-amber-500 hover:text-amber-400 inline-flex items-center gap-1"
                  >
                    <span>Import Custom Excel or JSON Sheets</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="border border-neutral-800 bg-neutral-900/40 p-5 rounded-2xl text-left space-y-3">
                  <h4 className="text-sm font-serif font-bold text-neutral-300">Future-Proof Dynamic Fields</h4>
                  <p className="text-xs text-neutral-500 leading-relaxed">
                    Our database design uses a flexible <code>attributes</code> block on model specifications. You can import fields like soundboard woods, damper styles, or actions. They are saved offline dynamically without needing schema migration rewrites.
                  </p>
                  <button
                    onClick={() => setSubTab("about")}
                    className="text-xs font-bold text-amber-500 hover:text-amber-400 inline-flex items-center gap-1"
                  >
                    <span>Inspect ERD Architecture</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ======================================= */}
          {/* SUB-TAB 2: BRAND BROWSER                */}
          {/* ======================================= */}
          {subTab === "brands" && (
            <div className="space-y-6 text-left">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                
                {/* Brand List Panel */}
                <div className="md:col-span-5 bg-neutral-950 border border-neutral-900 rounded-2xl p-4 space-y-3">
                  <h3 className="text-sm font-mono text-neutral-400 uppercase tracking-widest border-b border-neutral-900 pb-2">Manufacturers</h3>
                  
                  {manufacturers.length === 0 ? (
                    <div className="p-4 text-center text-xs text-neutral-600">No brands loaded in index.</div>
                  ) : (
                    <div className="space-y-1.5 max-h-[350px] overflow-y-auto pr-1">
                      {manufacturers.map((m) => {
                        const countOfModels = models.filter(item => item.brand.toLowerCase() === m.brand.toLowerCase()).length;
                        const isSelected = selectedBrand === m.brand;
                        return (
                          <button
                            key={m.brand}
                            onClick={() => setSelectedBrand(m.brand)}
                            className={`w-full p-3 rounded-xl border text-left transition-all flex items-center justify-between cursor-pointer ${
                              isSelected 
                                ? "bg-amber-500/10 border-amber-500/40 text-amber-500" 
                                : "bg-neutral-900 hover:bg-neutral-850 border-neutral-800/80 text-neutral-200"
                            }`}
                          >
                            <div>
                              <div className="font-serif font-bold text-sm leading-tight">{m.brand}</div>
                              <div className="text-[10px] text-neutral-500 font-mono mt-0.5">{m.country || "Unknown Origin"}</div>
                            </div>
                            <div className="px-2 py-0.5 bg-neutral-950 border border-neutral-800 rounded-md text-[10px] font-mono text-neutral-400">
                              {countOfModels} Models
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Brand Detail Panel */}
                <div className="md:col-span-7 bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-5">
                  {selectedBrand ? (
                    (() => {
                      const brandRecord = manufacturers.find(m => m.brand === selectedBrand);
                      const brandModels = sortModelsBySizeDescending(
                        models.filter(m => m.brand.toLowerCase() === selectedBrand.toLowerCase())
                      );
                      const brandSerials = serialNumbers.filter(s => s.brand.toLowerCase() === selectedBrand.toLowerCase());
                      
                      return (
                        <div className="space-y-5 animate-fade-in">
                          <div className="border-b border-neutral-800 pb-3">
                            <h3 className="text-xl font-serif font-bold text-amber-500 leading-tight">{selectedBrand}</h3>
                            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs font-mono text-neutral-400">
                              {brandRecord?.country && <span>Origin: {brandRecord.country}</span>}
                              {brandRecord?.foundedYear && <span>Founded: {brandRecord.foundedYear}</span>}
                            </div>
                          </div>

                          {brandRecord?.notes && (
                            <p className="text-xs text-neutral-300 leading-relaxed bg-neutral-950 p-3 rounded-xl border border-neutral-900">
                              {brandRecord.notes}
                            </p>
                          )}

                          {/* Models belonging to brand */}
                          <div className="space-y-2">
                            <h4 className="text-xs font-mono text-neutral-400 uppercase tracking-widest">Cataloged Specifications ({brandModels.length})</h4>
                            {brandModels.length === 0 ? (
                              <div className="p-3 bg-neutral-950/40 rounded-xl text-xs text-neutral-600">No model specifications saved yet.</div>
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[160px] overflow-y-auto">
                                {brandModels.map(m => (
                                  <div key={m.id} className="p-2.5 bg-neutral-950 border border-neutral-900 rounded-xl space-y-1 flex flex-col justify-between">
                                    <div>
                                      <div className="text-xs font-serif font-bold text-neutral-200">{m.modelName}</div>
                                      <div className="flex justify-between items-center text-[10px] font-mono text-neutral-500">
                                        <span>{m.pianoType}</span>
                                        <span>
                                          {(m.grandLengthInches || m.grandLengthCm)
                                            ? formatDimension(m.grandLengthInches, m.grandLengthCm)
                                            : formatDimension(m.uprightHeightInches, m.uprightHeightCm, true)
                                          }
                                        </span>
                                      </div>
                                      {m.estimatedPriceMin !== undefined && m.estimatedPriceMax !== undefined && (
                                        <div className="text-[10px] font-mono text-emerald-400/90 pt-1 border-t border-neutral-900/60 flex justify-between">
                                          <span>Est. Value:</span>
                                          <span className="font-bold text-emerald-400">
                                            {formatPrice(m.estimatedPriceMin)} - {formatPrice(m.estimatedPriceMax)} {m.priceYear ? `(${m.priceYear})` : ""}
                                          </span>
                                        </div>
                                      )}
                                    </div>
                                    {onAddToCatalog && (
                                      <button
                                        onClick={() => {
                                          const mSize = (m.grandLengthInches || m.grandLengthCm)
                                            ? formatDimension(m.grandLengthInches, m.grandLengthCm)
                                            : formatDimension(m.uprightHeightInches, m.uprightHeightCm, true);
                                          onAddToCatalog(
                                            m.brand,
                                            m.modelName,
                                            mSize === "N/A" ? "" : mSize,
                                            m.pianoType
                                          );
                                        }}
                                        className="w-full mt-2 py-1 bg-amber-500 hover:bg-amber-600 text-neutral-950 font-bold rounded-lg text-[10px] flex items-center justify-center gap-1 transition-colors cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3 stroke-[3]" />
                                        <span>Add to Catalog</span>
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Serial sheets belonging to brand */}
                          <div className="space-y-2">
                            <h4 className="text-xs font-mono text-neutral-400 uppercase tracking-widest">Yearly Serial Ledger Numbers ({brandSerials.length})</h4>
                            {brandSerials.length === 0 ? (
                              <div className="p-3 bg-neutral-950/40 rounded-xl text-xs text-neutral-600">No serial sheets cataloged.</div>
                            ) : (
                              <div className="flex flex-wrap gap-1.5 max-h-[100px] overflow-y-auto p-1 bg-neutral-950 rounded-xl border border-neutral-900">
                                {brandSerials.map(s => (
                                  <div key={s.id} className="px-2.5 py-1 bg-neutral-900 border border-neutral-850 rounded-lg text-[10px] font-mono text-neutral-400 flex items-center gap-1.5">
                                    <span className="text-amber-500/80 font-bold">{s.year}:</span>
                                    <span>#{s.startingSerial}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })()
                  ) : (
                    <div className="py-20 text-center text-xs text-neutral-500 flex flex-col items-center justify-center gap-2">
                      <Layers className="w-8 h-8 text-neutral-700" />
                      <span>Select a brand from the directory to browse model sheets and serial registers.</span>
                    </div>
                  )}
                </div>

              </div>
            </div>
          )}

          {/* ======================================= */}
          {/* SUB-TAB 3: MODEL CATALOG                */}
          {/* ======================================= */}
          {subTab === "models" && (
            <div className="space-y-6 text-left">
              <div className="flex flex-col sm:flex-row gap-3 justify-between items-start sm:items-center">
                <h3 className="text-sm font-mono text-neutral-400 uppercase tracking-widest">Model Specifications Sheets</h3>
                
                {/* Brand Selector filter */}
                <div className="flex gap-2 w-full sm:w-auto">
                  <select
                    value={selectedBrand || ""}
                    onChange={(e) => setSelectedBrand(e.target.value || null)}
                    className="flex-1 sm:flex-none px-3 py-1.5 bg-neutral-900 border border-neutral-800 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-amber-500/40"
                  >
                    <option value="">All Brands</option>
                    {manufacturers.map(m => (
                      <option key={m.brand} value={m.brand}>{m.brand}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Models Grid */}
              {(() => {
                const filtered = sortModelsBySizeDescending(
                  selectedBrand 
                    ? models.filter(m => m.brand.toLowerCase() === selectedBrand.toLowerCase())
                    : models
                );

                if (filtered.length === 0) {
                  return (
                    <div className="py-20 text-center bg-neutral-950/20 border border-neutral-900 rounded-2xl">
                      <Sparkles className="w-8 h-8 text-neutral-700 mx-auto mb-2" />
                      <span className="text-xs text-neutral-500">No models found in database for selected filter.</span>
                    </div>
                  );
                }

                return (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filtered.map((m) => {
                      const { seenCount, playedCount } = getCountsForModel(m.brand, m.modelName);
                      return (
                        <div key={m.id} className="p-4 bg-neutral-900 border border-neutral-800/80 hover:border-neutral-700 rounded-2xl flex flex-col justify-between space-y-3 shadow-sm transition-all">
                          <div className="space-y-3">
                            <div className="space-y-1">
                              <div className="flex justify-between items-start">
                                <span className="text-[10px] font-mono text-amber-500 font-bold uppercase tracking-wider">{m.brand}</span>
                                <div className="flex flex-col items-end gap-1 shrink-0">
                                  <span className="px-2 py-0.5 bg-neutral-950 border border-neutral-800 rounded-md text-[9px] font-mono text-neutral-400">
                                    {m.pianoType}
                                  </span>
                                  <div className="flex items-center gap-2 text-[10px] font-mono text-neutral-450 bg-neutral-950/80 px-1.5 py-0.5 rounded border border-neutral-850">
                                    <div className="flex items-center gap-0.5 text-blue-400" title="Seen">
                                      <Eye className="w-3 h-3" />
                                      <span>{seenCount}</span>
                                    </div>
                                    <div className="flex items-center gap-0.5 text-emerald-400" title="Played">
                                      <Check className="w-3 h-3" />
                                      <span>{playedCount}</span>
                                    </div>
                                  </div>
                                </div>
                              </div>
                              <h4 className="text-base font-serif font-bold text-neutral-100">{m.modelName}</h4>
                            </div>

                          {/* Specifications & Price Panel */}
                          <div className="grid grid-cols-2 gap-2">
                            <div className="bg-neutral-950 p-2.5 rounded-xl border border-neutral-900 text-xs">
                              <div className="text-[9px] font-mono text-neutral-500 uppercase">
                                {(m.grandLengthInches || m.grandLengthCm) ? "Length" : "Dimensions / Height"}
                              </div>
                              <div className="font-bold text-amber-500 mt-0.5">
                                {(m.grandLengthInches || m.grandLengthCm)
                                  ? formatDimension(m.grandLengthInches, m.grandLengthCm)
                                  : formatDimension(m.uprightHeightInches, m.uprightHeightCm, true)
                                }
                              </div>
                            </div>

                            <div className="bg-neutral-950 p-2.5 rounded-xl border border-neutral-900 text-xs flex flex-col justify-between">
                              <div className="text-[9px] font-mono text-neutral-500 uppercase">
                                Est. Value
                              </div>
                              <div className="font-bold text-emerald-400 mt-0.5 leading-tight">
                                {m.estimatedPriceMin !== undefined && m.estimatedPriceMax !== undefined ? (
                                  <>
                                    <span className="block">{formatPrice(m.estimatedPriceMin)} -</span>
                                    <span className="block">{formatPrice(m.estimatedPriceMax)} <span className="text-[8px] font-mono text-neutral-500">({m.priceYear || 2026})</span></span>
                                  </>
                                ) : (
                                  <span className="text-neutral-600 font-normal text-[10px]">Quote Required</span>
                                )}
                              </div>
                            </div>
                          </div>

                          {m.notes && (
                            <p className="text-xs text-neutral-400 line-clamp-2 leading-relaxed italic">
                              "{m.notes}"
                            </p>
                          )}
                        </div>

                        {onAddToCatalog && (
                          <button
                            onClick={() => {
                              const mSize = (m.grandLengthInches || m.grandLengthCm)
                                ? formatDimension(m.grandLengthInches, m.grandLengthCm)
                                : formatDimension(m.uprightHeightInches, m.uprightHeightCm, true);
                              onAddToCatalog(
                                m.brand,
                                m.modelName,
                                mSize === "N/A" ? "" : mSize,
                                m.pianoType
                              );
                            }}
                            className="w-full py-2 bg-amber-500 hover:bg-amber-600 text-neutral-950 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5 stroke-[3]" />
                            <span>Add to Catalog</span>
                          </button>
                        )}
                      </div>
                    )})}
                  </div>
                );
              })()}
            </div>
          )}

          {/* ======================================= */}
          {/* SUB-TAB 4: SERIAL LOOKUP CONSOLE        */}
          {/* ======================================= */}
          {subTab === "serials" && (
            <div className="space-y-6 text-left">
              <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
                
                {/* Diagnostic panel input form */}
                <form onSubmit={handleSerialLookup} className="md:col-span-2 bg-neutral-900 border border-neutral-800 p-5 rounded-2xl space-y-4 h-fit">
                  <h3 className="text-sm font-mono text-neutral-400 uppercase tracking-widest border-b border-neutral-850 pb-2">Serial Decoder</h3>
                  
                  <div className="space-y-1.5">
                    <label className="text-xs text-neutral-400 block font-semibold">Select Manufacturer</label>
                    <select
                      value={lookupBrand}
                      onChange={(e) => {
                        setLookupBrand(e.target.value);
                        if (e.target.value !== "Roland") {
                          setSelectedRolandModel("");
                        }
                      }}
                      className="w-full px-3 py-2 bg-neutral-950 border border-neutral-850 hover:border-neutral-700 rounded-xl text-xs focus:outline-none text-neutral-200"
                      required
                    >
                      <option value="" disabled>-- Select Builder --</option>
                      {manufacturers.map(m => (
                        <option key={m.brand} value={m.brand}>{m.brand}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs text-neutral-400 block font-semibold">Enter Serial Number</label>
                    <input
                      type="text"
                      value={lookupSerial}
                      onChange={(e) => setLookupSerial(e.target.value)}
                      placeholder={lookupBrand === "Roland" ? "e.g. AL12345 or 556000" : "e.g. 556000 or 124500"}
                      className="w-full px-3 py-2 bg-neutral-950 border border-neutral-850 hover:border-neutral-700 rounded-xl text-xs text-neutral-200 focus:outline-none"
                      required
                    />
                  </div>

                  {lookupBrand === "Roland" && (
                    <div className="space-y-1.5 animate-slide-down">
                      <label className="text-xs text-neutral-400 block font-semibold">Select Roland Model / Series</label>
                      <select
                        value={selectedRolandModel}
                        onChange={(e) => setSelectedRolandModel(e.target.value)}
                        className="w-full px-3 py-2 bg-neutral-950 border border-neutral-850 hover:border-neutral-700 rounded-xl text-xs focus:outline-none text-neutral-200"
                      >
                        <option value="">-- Select Roland Series --</option>
                        {ROLAND_MODEL_SPECS.map(spec => (
                          <option key={spec.name} value={spec.name}>{spec.name}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {lookupBrand === "Roland" && selectedRolandModel && (() => {
                    const spec = ROLAND_MODEL_SPECS.find(s => s.name === selectedRolandModel);
                    if (!spec) return null;
                    return (
                      <div className="bg-neutral-950/65 border border-neutral-850 p-4 rounded-xl space-y-2.5 text-xs text-neutral-300 mt-2 animate-fade-in">
                        <div className="flex justify-between items-start border-b border-neutral-850/60 pb-2">
                          <div>
                            <span className="text-[10px] text-amber-500 font-mono block uppercase font-bold">Model Specs</span>
                            <span className="font-serif font-bold text-neutral-100">{spec.name}</span>
                          </div>
                          <span className="text-[10px] font-mono text-neutral-400 bg-neutral-900 border border-neutral-800 px-2 py-0.5 rounded">
                            {spec.era}
                          </span>
                        </div>
                        <div className="space-y-1.5 text-[11px] leading-normal">
                          <div>
                            <span className="text-neutral-500 font-medium">Type: </span>
                            <span className="text-neutral-300">{spec.type}</span>
                          </div>
                          <div>
                            <span className="text-neutral-500 font-medium">Key Action: </span>
                            <span className="text-neutral-300">{spec.action}</span>
                          </div>
                          <div>
                            <span className="text-neutral-500 font-medium">Sound Engine: </span>
                            <span className="text-neutral-300">{spec.engine}</span>
                          </div>
                          <p className="text-neutral-400 mt-1 italic leading-relaxed">
                            "{spec.description}"
                          </p>
                        </div>
                        <div className="border-t border-neutral-850 pt-2 space-y-1.5">
                          <span className="text-[10px] text-amber-500 font-mono block uppercase font-bold">Decoding Chart & Logic</span>
                          <p className="text-[11px] text-neutral-300 leading-relaxed">
                            {spec.howItWorks}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            <span className="text-[10px] text-neutral-500 font-mono">Prefixes:</span>
                            {spec.expectedPrefixes.map(p => (
                              <span key={p} className="text-[10px] font-mono font-bold text-amber-500 bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.25 rounded">
                                {p}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-neutral-950 text-xs font-bold rounded-xl transition-all cursor-pointer shadow-md"
                  >
                    Analyze Serial Key
                  </button>
                </form>

                {/* Diagnostic output screen */}
                <div className="md:col-span-3 bg-neutral-950 border border-neutral-900 rounded-2xl p-5 flex flex-col justify-between min-h-[250px]">
                  {lookupResult ? (
                    <div className="space-y-4 animate-fade-in">
                      <div>
                        <div className="text-[10px] font-mono text-neutral-500 uppercase tracking-wider">Analysis Result</div>
                        <h4 className="text-xl font-serif font-bold text-neutral-100 mt-1">{lookupResult.matchedBrand}</h4>
                      </div>

                      <div className="bg-neutral-900 border border-neutral-850 p-4 rounded-xl space-y-3">
                        <div className="flex justify-between items-center text-xs border-b border-neutral-850 pb-2">
                          <span className="text-neutral-500">Searched Serial</span>
                          <span className="font-mono font-bold text-neutral-200">#{lookupResult.searchedSerial || lookupResult.serialValue}</span>
                        </div>

                        {lookupResult.exactMatch ? (
                          <div className="space-y-2">
                            <div className="flex items-center gap-1.5 text-emerald-500 font-bold text-sm">
                              <Check className="w-4 h-4 stroke-[3]" />
                              <span>Exact Production Year Located</span>
                            </div>
                            <div className="text-2xl font-serif font-black text-amber-500">
                              {lookupResult.exactMatch.year}
                            </div>
                            <p className="text-[11px] text-neutral-400">
                              Production starting serial for {lookupResult.exactMatch.year} was #{lookupResult.exactMatch.startingSerial}.
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <div className="flex items-center gap-1.5 text-amber-500 font-bold text-xs">
                              <AlertTriangle className="w-4 h-4" />
                              <span>Estimated Interpolation Range</span>
                            </div>
                            <div className="text-lg font-serif font-bold text-neutral-200 leading-tight">
                              {lookupResult.possibleYearRange}
                            </div>
                            <p className="text-[11px] text-neutral-400">
                              Our database sits between distinct chronological production sheet records.
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Reference guidelines */}
                      <p className="text-[10px] text-neutral-500 leading-relaxed italic">
                        Note: Serial number logs vary between separate factories (e.g. Steinway Hamburg vs. New York, or Yamaha domestic vs. US import prefixes). Use this estimate as an auxiliary baseline.
                      </p>
                    </div>
                  ) : (
                    <div className="my-auto text-center py-10 space-y-2">
                      <Hash className="w-10 h-10 text-neutral-800 mx-auto animate-pulse" />
                      <div className="text-xs font-mono text-neutral-500">Awaiting Serial Diagnostic Query...</div>
                      <p className="text-[10px] text-neutral-600 max-w-xs mx-auto">Input a manufacturer and stamp register code on the left console panel to inspect chronological sheet metrics.</p>
                    </div>
                  )}
                </div>

              </div>
            </div>
          )}

          {/* ======================================= */}
          {/* SUB-TAB 5: SEARCH SYSTEM                */}
          {/* ======================================= */}
          {subTab === "search" && (
            <div className="space-y-6 text-left">
              <div className="flex flex-col sm:flex-row gap-3">
                {/* Search query input */}
                <div className="flex-1 relative">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search manufacturers, model designations, descriptions, notes..."
                    className="w-full pl-10 pr-4 py-2.5 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-neutral-200 focus:outline-none focus:ring-1 focus:ring-amber-500/30 placeholder-neutral-500"
                  />
                </div>

                {/* Sub-type filter */}
                <select
                  value={searchTypeFilter}
                  onChange={(e) => setSearchTypeFilter(e.target.value)}
                  className="px-4 py-2.5 bg-neutral-900 border border-neutral-800 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-amber-500/30 text-neutral-200"
                >
                  <option value="">All Types</option>
                  <option value="Grand">Grand Only</option>
                  <option value="Upright">Upright Only</option>
                  <option value="Console">Console Only</option>
                  <option value="Spinet">Spinet Only</option>
                  <option value="Digital Piano">Digital Piano Only</option>
                </select>
              </div>

              {/* Search results catalog */}
              <div className="space-y-6">
                
                {/* Brands found */}
                {searchResults.manufacturers.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-mono text-neutral-400 uppercase tracking-widest">Matched Manufacturers ({searchResults.manufacturers.length})</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {searchResults.manufacturers.map(m => (
                        <div key={m.brand} className="p-3 bg-neutral-900 border border-neutral-850 rounded-xl space-y-1">
                          <div className="font-serif font-bold text-sm text-amber-500">{m.brand}</div>
                          <div className="text-[10px] text-neutral-500 font-mono">{m.country || "Origin not configured"}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Models found */}
                {searchResults.models.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-mono text-neutral-400 uppercase tracking-widest">Matched Model Specs ({searchResults.models.length})</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {sortModelsBySizeDescending(searchResults.models).map(m => {
                        const mSize = (m.grandLengthInches || m.grandLengthCm)
                          ? formatDimension(m.grandLengthInches, m.grandLengthCm)
                          : formatDimension(m.uprightHeightInches, m.uprightHeightCm, true);
                        const { seenCount, playedCount } = getCountsForModel(m.brand, m.modelName);
                        return (
                          <div key={m.id} className="p-3 bg-neutral-900 border border-neutral-850 rounded-xl flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-[10px] text-neutral-500 font-mono">
                                <span>{m.brand} • {m.pianoType}</span>
                                <div className="flex items-center gap-1.5 text-[9px] text-neutral-400 bg-neutral-950/50 px-1 py-0.5 rounded border border-neutral-900/50 ml-1">
                                  <div className="flex items-center gap-0.5 text-blue-400" title="Seen">
                                    <Eye className="w-2.5 h-2.5" />
                                    <span>{seenCount}</span>
                                  </div>
                                  <div className="flex items-center gap-0.5 text-emerald-400" title="Played">
                                    <Check className="w-2.5 h-2.5" />
                                    <span>{playedCount}</span>
                                  </div>
                                </div>
                              </div>
                              <div className="font-serif font-bold text-sm text-neutral-200 mt-0.5">{m.modelName}</div>
                              {m.notes && <p className="text-xs text-neutral-400 mt-1 line-clamp-1">{m.notes}</p>}
                              {m.estimatedPriceMin !== undefined && m.estimatedPriceMax !== undefined && (
                                <div className="text-[10px] font-mono text-emerald-400 font-semibold mt-1 bg-neutral-950/30 px-2 py-0.5 rounded border border-neutral-900/60 w-fit">
                                  Est. Value: {formatPrice(m.estimatedPriceMin)} - {formatPrice(m.estimatedPriceMax)} ({m.priceYear || 2026})
                                </div>
                              )}
                            </div>
                            <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 shrink-0">
                              <span className="px-2 py-1 bg-neutral-950 border border-neutral-800 rounded-md text-[10px] font-mono text-amber-500 font-bold block">
                                {mSize}
                              </span>
                              {onAddToCatalog && (
                                <button
                                  onClick={() => {
                                    onAddToCatalog(
                                      m.brand,
                                      m.modelName,
                                      mSize === "N/A" ? "" : mSize,
                                      m.pianoType
                                    );
                                  }}
                                  className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-neutral-950 font-bold rounded-lg text-[10px] flex items-center justify-center gap-1 transition-colors cursor-pointer"
                                >
                                  <Plus className="w-3 h-3 stroke-[3]" />
                                  <span>Add to Catalog</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {searchResults.manufacturers.length === 0 && searchResults.models.length === 0 && (
                  <div className="py-20 text-center bg-neutral-950/20 border border-neutral-900 rounded-2xl">
                    <SearchCode className="w-10 h-10 text-neutral-800 mx-auto mb-2" />
                    <span className="text-xs text-neutral-500">No matching brands or model sheets found in offline index.</span>
                  </div>
                )}

              </div>
            </div>
          )}

          {/* ======================================= */}
          {/* SUB-TAB 6: DATA IMPORT CONSOLE          */}
          {/* ======================================= */}
          {subTab === "import" && (
            <div className="space-y-6 text-left">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                
                {/* Importer configuration and past fields */}
                <form onSubmit={handleImportSubmit} className="md:col-span-8 space-y-4">
                  <div className="flex flex-col sm:flex-row gap-3 justify-between items-start sm:items-center">
                    <h3 className="text-sm font-mono text-neutral-400 uppercase tracking-widest">Import specifications</h3>
                    
                    {/* Choose format */}
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setImportFormat("json")}
                        className={`px-3 py-1 text-[10px] font-mono font-bold rounded-lg border ${
                          importFormat === "json" 
                            ? "bg-amber-500/10 border-amber-500/40 text-amber-500" 
                            : "bg-neutral-900 border-neutral-850 text-neutral-400"
                        }`}
                      >
                        JSON Syntax
                      </button>
                      <button
                        type="button"
                        onClick={() => setImportFormat("csv")}
                        className={`px-3 py-1 text-[10px] font-mono font-bold rounded-lg border ${
                          importFormat === "csv" 
                            ? "bg-amber-500/10 border-amber-500/40 text-amber-500" 
                            : "bg-neutral-900 border-neutral-850 text-neutral-400"
                        }`}
                      >
                        CSV / TSV
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Destination store */}
                    <div className="space-y-1.5">
                      <label className="text-xs text-neutral-400 block font-semibold">Select Destination Sheet</label>
                      <select
                        value={importTargetStore}
                        onChange={(e) => setImportTargetStore(e.target.value as any)}
                        className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-neutral-200 focus:outline-none"
                      >
                        <option value="models">Models Catalog Store</option>
                        <option value="manufacturers">Manufacturers Directory Store</option>
                        <option value="serials">Annual Serial Numbers Ledger</option>
                      </select>
                    </div>

                    {/* Example placeholder guidelines */}
                    <div className="bg-neutral-950 p-3 rounded-xl border border-neutral-900 text-[10px] font-mono text-neutral-400 space-y-1">
                      <div className="text-neutral-500 font-bold">SAMPLE HEADERS / FORMATS:</div>
                      {importTargetStore === "models" && (
                        <div>
                          CSV: <code className="text-amber-500">brand,modelName,pianoType,notes</code><br/>
                          JSON: <code className="text-emerald-500">{"[ { \"brand\": \"...\", \"modelName\": \"...\" } ]"}</code>
                        </div>
                      )}
                      {importTargetStore === "manufacturers" && (
                        <div>
                          CSV: <code className="text-amber-500">brand,country,foundedYear,notes</code><br/>
                          JSON: <code className="text-emerald-500">{"[ { \"brand\": \"...\", \"country\": \"...\" } ]"}</code>
                        </div>
                      )}
                      {importTargetStore === "serials" && (
                        <div>
                          CSV: <code className="text-amber-500">brand,year,startingSerial,endingSerial</code><br/>
                          JSON: <code className="text-emerald-500">{"[ { \"brand\": \"...\", \"year\": 1950 } ]"}</code>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Code editor / textarea */}
                  <div className="space-y-1.5">
                    <label className="text-xs text-neutral-400 block font-semibold">Paste raw database contents</label>
                    <textarea
                      rows={12}
                      value={importText}
                      onChange={(e) => setImportText(e.target.value)}
                      placeholder={
                        importFormat === "json" 
                          ? `[\n  {\n    "brand": "Steinway & Sons",\n    "modelName": "Model S-155",\n    "pianoType": "Grand",\n    "grandLengthInches": 61,\n    "notes": "Introduced in 1935"\n  }\n]` 
                          : `brand,modelName,pianoType,notes\nSteinway & Sons,Model S-155,Grand,Smallest Steinway baby grand.`
                      }
                      className="w-full p-4 bg-neutral-950 border border-neutral-850 rounded-xl text-xs text-neutral-300 font-mono focus:outline-none focus:ring-1 focus:ring-amber-500/30 placeholder-neutral-700 leading-relaxed"
                    />
                  </div>

                  <button
                    type="submit"
                    className="px-6 py-3 bg-amber-500 hover:bg-amber-600 text-neutral-950 text-xs font-bold rounded-xl transition-all cursor-pointer shadow-md flex items-center justify-center gap-1.5"
                  >
                    <Upload className="w-4 h-4 stroke-[2.5]" />
                    <span>Run Import Diagnostics & Load Database</span>
                  </button>
                </form>

                {/* Import Diagnostic logs */}
                <div className="md:col-span-4 bg-neutral-950 border border-neutral-900 rounded-2xl p-4 space-y-4 max-h-[500px] overflow-y-auto">
                  <h3 className="text-sm font-mono text-neutral-400 uppercase tracking-widest border-b border-neutral-900 pb-2">Diagnostic Output</h3>
                  
                  {importStatus ? (
                    <div className="space-y-4 animate-fade-in text-xs">
                      
                      {/* Success / Failure status pill */}
                      <div className={`p-3 rounded-xl border flex items-center gap-2 ${
                        importStatus.success 
                          ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" 
                          : "bg-red-500/10 border-red-500/20 text-red-400"
                      }`}>
                        {importStatus.success ? (
                          <>
                            <Check className="w-5 h-5 stroke-[2.5]" />
                            <div>
                              <div className="font-bold">Success</div>
                              <div className="text-[10px] opacity-80">{importStatus.message}</div>
                            </div>
                          </>
                        ) : (
                          <>
                            <AlertTriangle className="w-5 h-5" />
                            <div>
                              <div className="font-bold">Parsing Error</div>
                              <div className="text-[10px] opacity-80">Import rejected.</div>
                            </div>
                          </>
                        )}
                      </div>

                      {/* Counts Added */}
                      {importStatus.success && (
                        <div className="bg-neutral-900 border border-neutral-850 p-3 rounded-xl space-y-1.5">
                          <div className="text-[10px] text-neutral-500 font-mono uppercase tracking-wider">Entries inserted</div>
                          <div className="grid grid-cols-3 gap-2 text-center mt-1">
                            <div className="p-2 bg-neutral-950 border border-neutral-900 rounded-lg">
                              <div className="font-bold text-neutral-200">{importStatus.insertedM}</div>
                              <div className="text-[9px] text-neutral-500 mt-0.5">Brands</div>
                            </div>
                            <div className="p-2 bg-neutral-950 border border-neutral-900 rounded-lg">
                              <div className="font-bold text-neutral-200">{importStatus.insertedMod}</div>
                              <div className="text-[9px] text-neutral-500 mt-0.5">Models</div>
                            </div>
                            <div className="p-2 bg-neutral-950 border border-neutral-900 rounded-lg">
                              <div className="font-bold text-neutral-200">{importStatus.insertedS}</div>
                              <div className="text-[9px] text-neutral-500 mt-0.5 font-sans">Serials</div>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Warnings Logs */}
                      {importStatus.warnings && importStatus.warnings.length > 0 && (
                        <div className="space-y-1.5 text-[11px]">
                          <div className="text-[10px] text-neutral-500 font-mono uppercase tracking-wider">Validation Warnings ({importStatus.warnings.length})</div>
                          <div className="bg-amber-500/5 border border-amber-500/10 p-2.5 rounded-xl text-amber-500 max-h-[140px] overflow-y-auto space-y-1">
                            {importStatus.warnings.map((w, idx) => (
                              <div key={idx} className="flex gap-1.5">
                                <span className="opacity-60">•</span>
                                <span>{w}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Critical Errors */}
                      {importStatus.errors && importStatus.errors.length > 0 && (
                        <div className="space-y-1.5 text-[11px]">
                          <div className="text-[10px] text-neutral-500 font-mono uppercase tracking-wider">Abort Errors ({importStatus.errors.length})</div>
                          <div className="bg-red-500/5 border border-red-500/10 p-2.5 rounded-xl text-red-500 max-h-[140px] overflow-y-auto space-y-1">
                            {importStatus.errors.map((e, idx) => (
                              <div key={idx} className="flex gap-1.5">
                                <span className="font-bold">•</span>
                                <span>{e}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                    </div>
                  ) : (
                    <div className="text-center py-20 space-y-2">
                      <FileText className="w-10 h-10 text-neutral-800 mx-auto" />
                      <div className="text-xs text-neutral-500">Pending Parser Diagnostics</div>
                      <p className="text-[10px] text-neutral-600">Compile and insert records on the main workspace. Logs will report any validation warnings or primary key duplicates.</p>
                    </div>
                  )}
                </div>

              </div>
            </div>
          )}

          {/* ======================================= */}
          {/* SUB-TAB: ESTIMATE & VALUE CALCULATOR     */}
          {/* ======================================= */}
          {subTab === "valuation" && (
            <PriceEstimate pianos={pianos} activeThemeId={activeThemeId} />
          )}

          {/* ======================================= */}
          {/* SUB-TAB 7: ABOUT & ERD SPECIFICATION    */}
          {/* ======================================= */}
          {subTab === "about" && (
            <div className="space-y-6 text-left max-w-3xl">
              <div className="space-y-3">
                <h3 className="text-lg font-serif font-bold text-neutral-200">Database Schema & Architecture Spec</h3>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  The Offline Piano Reference Database is designed under a relational SQLite paradigm, utilizing browser-native IndexedDB for high-speed local indices and complete offline capabilities in PWA scopes.
                </p>
              </div>

              {/* Graphical Schema representation (ERD in pure, clean text grid) */}
              <div className="p-5 bg-neutral-950 border border-neutral-900 rounded-2xl font-mono text-xs text-neutral-400 space-y-4">
                <div className="text-[10px] text-amber-500 font-bold uppercase tracking-wider">Entity Relationship Diagram (ERD)</div>
                <pre className="overflow-x-auto text-stone-300 leading-relaxed font-mono">
{`+--------------------------+
|     RefManufacturer      |
+--------------------------+
| brand (PK, text, unique) | <-------+
| country (text, optional) |         |
| foundedYear (int)        |         | (Brand relationship)
| notes (text)             |         |
+--------------------------+         |
                                     |
+--------------------------+         |
|         RefModel         |         |
+--------------------------+         |
| id (PK, text, uuid)      |         |
| brand (FK, text) --------+---------+
| modelName (text)         |         |
| pianoType (text)         |         |
| grandLengthInches (float)|         |
| grandLengthCm (float)    |         |
| uprightHeightIn"> (float)|         |
| uprightHeightCm (float)  |         |
| notes (text)             |         |
| attributes (json/object) | (Dynamic specification expansion)
+--------------------------+
                                     |
+--------------------------+         |
|     RefSerialNumber      |         |
+--------------------------+         |
| id (PK, text, uuid)      |         |
| brand (FK, text) --------+---------+
| year (int, indexing)     |
| startingSerial (int)     |
| endingSerial (int, null) |
+--------------------------+`}
                </pre>
              </div>

              {/* Design details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="border border-neutral-800 bg-neutral-900/40 p-4 rounded-xl text-left space-y-2">
                  <h4 className="text-xs font-mono text-amber-500 uppercase font-bold">Fast Indexed Searching</h4>
                  <p className="text-[11px] text-neutral-400 leading-relaxed">
                    Composite compound indexes are established on <code>[brand, modelName]</code> and <code>[brand, year]</code> to prevent duplicate entries and secure 1ms lookups, ensuring frictionless scrolling on mobile devices under massive reference catalogs.
                  </p>
                </div>

                <div className="border border-neutral-800 bg-neutral-900/40 p-4 rounded-xl text-left space-y-2">
                  <h4 className="text-xs font-mono text-amber-500 uppercase font-bold">Dynamic Future-Proofing</h4>
                  <p className="text-[11px] text-neutral-400 leading-relaxed">
                    By storing metadata inside a dynamic <code>attributes</code> object schema, we can add supplementary values (e.g. key actions, pinblock laminations, soundboard area) without ever needing complex SQL migrations.
                  </p>
                </div>
              </div>
            </div>
          )}

        </div>
      )}

    </div>
  );
}
