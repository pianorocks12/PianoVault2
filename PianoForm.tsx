/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from "react";
import { createPortal } from "react-dom";
import { Piano, getFormCustomization, AppSettings, TuningEntry } from "../types";
import AutocompleteInput from "./AutocompleteInput";
import PianoDiscoveryMap from "./PianoDiscoveryMap";
import { lookupSerialNumber, parseAlphanumericSerial, getManufacturers, getModels } from "../dbRef";
import { detectLocation } from "../utils/geoLookup";
import { RefManufacturer, RefModel } from "../dbRefTypes";
import { 
  Camera, 
  Trash2, 
  Save, 
  X, 
  Sparkles, 
  AlertCircle, 
  Plus, 
  FolderSync, 
  CheckCircle,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Cpu,
  Keyboard as KeyboardIcon,
  Wifi,
  Sliders,
  MapPin,
  Compass,
  Wrench
} from "lucide-react";

interface PianoFormProps {
  settings?: AppSettings;
  pianoToEdit?: Piano | null;
  onSave: (piano: Piano) => Promise<void>;
  onCancel: () => void;
  pianos: Piano[];
  prefilledCoords?: { lat: number; lng: number } | null;
  prefilledData?: {
    brand?: string;
    model?: string;
    size?: string;
    type?: string;
  } | null;
}

const PIANO_TYPES = ["Grand", "Upright", "Console", "Spinet", "Digital Piano", "Player", "Hybrid", "Clavichord", "Harpsichord", "Other"];
const CONDITIONS = ["New", "Mint", "Excellent", "Good", "Fair", "Poor", "Needs Restoration"];

const INITIAL_FORM_STATE: Omit<Piano, "id" | "createdAt"> = {
  brand: "",
  model: "",
  type: "Grand",
  size: "",
  serialNumber: "",
  year: "",
  finishColor: "",
  keys: 88,
  pedals: 3,
  location: "",
  dateSeen: new Date().toISOString().split("T")[0],
  datePlayed: new Date().toISOString().split("T")[0],
  seen: true,
  played: false,
  rating: 5,
  condition: "Excellent",
  notes: "",
  tags: [],
  favorite: false,
  photos: [],
  
  // Digital piano default properties
  series: "",
  keyAction: "Weighted",
  keyMaterial: "",
  escapementSimulation: false,
  hasSpeakers: true,

  // Connectivity default properties
  midi: false,
  usbMidi: false,
  usbAudio: false,
  bluetoothMidi: false,
  bluetoothAudio: false,
  wifi: false,
  lineOut: false,
  lineIn: false,
  headphoneJacks: false,
  microphoneInput: false,
  sustainPedalInput: false,
  triplePedalSupport: false,

  // Features default properties
  touchScreen: false,
  lcdDisplay: false,
  recordingFunction: false,
  metronome: false,
  rhythmStyles: false,
  autoAccompaniment: false,
  splitMode: false,
  dualVoice: false,
  layerMode: false,
  lessonMode: false,
  transpose: false,
  tuningAdjustment: false,

  // Cabinet default properties
  cabinetStyle: "",

  // Tuning default properties
  tuned: false,
  tuningLogs: []
};

export default function PianoForm({ settings, pianoToEdit, onSave, onCancel, pianos, prefilledCoords, prefilledData }: PianoFormProps) {
  const customFields = useMemo(() => getFormCustomization(settings), [settings]);
  const [formState, setFormState] = useState<Omit<Piano, "id" | "createdAt">>(INITIAL_FORM_STATE);
  const [isMapModalOpen, setIsMapModalOpen] = useState(false);

  const detectedGeo = useMemo(() => {
    return detectLocation(formState.latitude, formState.longitude);
  }, [formState.latitude, formState.longitude]);

  // Collapsible section state for digital features
  const [keyboardExpanded, setKeyboardExpanded] = useState(true);
  const [connectivityExpanded, setConnectivityExpanded] = useState(true);
  const [featuresExpanded, setFeaturesExpanded] = useState(true);

  // Load Manufacturers and Models from the reference database
  const [refManufacturers, setRefManufacturers] = useState<RefManufacturer[]>([]);
  const [refModels, setRefModels] = useState<RefModel[]>([]);

  useEffect(() => {
    const fetchRefData = async () => {
      try {
        const mans = await getManufacturers();
        const mods = await getModels();
        setRefManufacturers(mans);
        setRefModels(mods);
      } catch (err) {
        console.error("Failed to load reference manufacturers/models in form:", err);
      }
    };
    fetchRefData();
  }, []);

  // Format reference dimensions to size string
  const formatRefDimension = (inches?: number, cm?: number, isUpright: boolean = false): string => {
    if (!inches && !cm) return "";
    let displayInches = inches;
    let displayCm = cm;
    
    if (!displayInches && displayCm) {
      displayInches = displayCm / 2.54;
    } else if (displayInches && !displayCm) {
      displayCm = Math.round(displayInches * 2.54);
    }
    
    if (!displayInches) return "";
    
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

  // Extract unique suggestions from reference database & existing user records
  const brandSuggestions = useMemo(() => {
    if (refManufacturers.length > 0) {
      const uniqueBrands = Array.from(new Set(refManufacturers.map(m => m.brand))).filter(Boolean);
      return uniqueBrands;
    }
    return Array.from(new Set(pianos.map((p) => p.brand))).filter(Boolean);
  }, [pianos, refManufacturers]);

  const modelSuggestions = useMemo(() => {
    const activeBrand = formState.brand.trim().toLowerCase();
    if (activeBrand && refModels.length > 0) {
      // Only show models belonging to the selected brand from the reference database!
      const filteredModels = refModels
        .filter(m => m.brand.trim().toLowerCase() === activeBrand)
        .map(m => m.modelName);
      return Array.from(new Set(filteredModels)).filter(Boolean);
    }
    return Array.from(new Set(pianos.map((p) => p.model))).filter(Boolean);
  }, [pianos, refModels, formState.brand]);

  // Automatically auto-fill size (and type) from reference database when brand and model match
  useEffect(() => {
    if (!formState.brand || !formState.model || refModels.length === 0) return;
    
    const activeBrand = formState.brand.trim().toLowerCase();
    const activeModel = formState.model.trim().toLowerCase();
    
    const match = refModels.find(
      m => m.brand.trim().toLowerCase() === activeBrand &&
           m.modelName.trim().toLowerCase() === activeModel
    );
    
    if (match) {
      const isUpright = match.pianoType !== "Grand";
      const inches = match.pianoType === "Grand" ? match.grandLengthInches : match.uprightHeightInches;
      const cm = match.pianoType === "Grand" ? match.grandLengthCm : match.uprightHeightCm;
      
      const formattedSize = formatRefDimension(inches, cm, isUpright);
      
      if (formattedSize) {
        setFormState(prev => {
          // Only update if size is different
          if (prev.size !== formattedSize) {
            let mappedType = prev.type;
            if (match.pianoType) {
              mappedType = match.pianoType;
            }
            
            return {
              ...prev,
              size: formattedSize,
              type: mappedType
            };
          }
          return prev;
        });
      }
    }
  }, [formState.brand, formState.model, refModels]);

  const finishSuggestions = useMemo(() => pianos.map((p) => p.finishColor).filter(Boolean), [pianos]);
  const locationSuggestions = useMemo(() => pianos.map((p) => p.location).filter(Boolean), [pianos]);
  const uniqueTagSuggestions = useMemo(() => Array.from(new Set(pianos.flatMap((p) => p.tags || []).filter(Boolean))), [pianos]);
  
  const [tagInput, setTagInput] = useState("");
  const [isTagDropdownOpen, setIsTagDropdownOpen] = useState(false);
  const [activeTagIndex, setActiveTagIndex] = useState(-1);
  const [filteredTagSuggestions, setFilteredTagSuggestions] = useState<string[]>([]);
  const tagContainerRef = useRef<HTMLDivElement>(null);

  const [compressing, setCompressing] = useState(false);
  const [showDuplicateWarning, setShowDuplicateWarning] = useState(false);
  const [restoredFromDraft, setRestoredFromDraft] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dropZoneRef = useRef<HTMLDivElement>(null);

  // Automatic Autofill states and refs
  const [autofillInfo, setAutofillInfo] = useState<{ brand: string; model: string; size: string } | null>(null);
  const isAutofilling = useRef(false);
  const hasManuallyEditedSize = useRef(false);
  const hasManuallyEditedYear = useRef(false);
  const prevAutofilledYear = useRef<string | null>(null);

  // Load Initial state or Edit piano
  useEffect(() => {
    hasManuallyEditedSize.current = false;
    hasManuallyEditedYear.current = false;
    isAutofilling.current = false;
    prevAutofilledYear.current = null;
    setAutofillInfo(null);
    if (pianoToEdit) {
      const { id, createdAt, ...editableState } = pianoToEdit;
      setFormState(editableState);
      setRestoredFromDraft(false);
    } else if (prefilledData) {
      setFormState({
        ...INITIAL_FORM_STATE,
        brand: prefilledData.brand || "",
        model: prefilledData.model || "",
        size: prefilledData.size || "",
        type: prefilledData.type || "Grand",
      });
      setRestoredFromDraft(false);
    } else {
      // Check for prefilled coordinates first
      if (prefilledCoords) {
        setFormState({
          ...INITIAL_FORM_STATE,
          latitude: prefilledCoords.lat,
          longitude: prefilledCoords.lng,
          locationName: "Custom Location Pin",
          location: "Mapped coordinates point"
        });
        setRestoredFromDraft(false);
      } else {
        // Check for auto-saved draft in localStorage for adding new pianos
        const savedDraft = localStorage.getItem("piano_form_draft_v1");
        if (savedDraft) {
          try {
            const parsedDraft = JSON.parse(savedDraft);
            setFormState(parsedDraft);
            setRestoredFromDraft(true);
          } catch (e) {
            console.error("Failed to restore draft", e);
          }
        } else {
          setFormState(INITIAL_FORM_STATE);
          setRestoredFromDraft(false);
        }
      }
    }
  }, [pianoToEdit, prefilledCoords, prefilledData]);

  // Auto-Save Draft
  useEffect(() => {
    // Only auto-save draft if we are ADDING a new piano, not editing an existing one
    if (!pianoToEdit) {
      const isFormEmpty = 
        !formState.brand && 
        !formState.model && 
        !formState.serialNumber && 
        formState.photos.length === 0 &&
        !formState.notes;
      
      if (!isFormEmpty) {
        localStorage.setItem("piano_form_draft_v1", JSON.stringify(formState));
      } else {
        localStorage.removeItem("piano_form_draft_v1");
      }
    }
  }, [formState, pianoToEdit]);

  // Duplicate Check
  useEffect(() => {
    if (!formState.brand || !formState.model || !formState.serialNumber) {
      setShowDuplicateWarning(false);
      return;
    }

    const isDuplicate = pianos.some((p) => {
      // If editing, skip comparing with self
      if (pianoToEdit && p.id === pianoToEdit.id) return false;

      return (
        p.brand.trim().toLowerCase() === formState.brand.trim().toLowerCase() &&
        p.model.trim().toLowerCase() === formState.model.trim().toLowerCase() &&
        p.serialNumber.trim().toLowerCase() === formState.serialNumber.trim().toLowerCase()
      );
    });

    setShowDuplicateWarning(isDuplicate);
  }, [formState.brand, formState.model, formState.serialNumber, pianos, pianoToEdit]);

  // Automatically lookup and autofill specs from previous logs of same Brand & Model
  useEffect(() => {
    const brandTrimmed = formState.brand.trim().toLowerCase();
    const modelTrimmed = formState.model.trim().toLowerCase();

    if (!brandTrimmed || !modelTrimmed) {
      setAutofillInfo(null);
      return;
    }

    const previousMatch = pianos.find((p) => {
      if (pianoToEdit && p.id === pianoToEdit.id) return false;
      return (
        p.brand.trim().toLowerCase() === brandTrimmed &&
        p.model.trim().toLowerCase() === modelTrimmed &&
        p.size && p.size.trim() !== ""
      );
    });

    if (previousMatch) {
      const matchSize = previousMatch.size;
      // If the size is different and we haven't manually edited the size in this session/for this brand-model
      if (formState.size !== matchSize && !hasManuallyEditedSize.current) {
        isAutofilling.current = true;
        setFormState((prev) => ({
          ...prev,
          size: matchSize,
          // Autofill other standard specifications if they are at their default values
          type: prev.type === "Grand" && previousMatch.type ? previousMatch.type : prev.type,
          finishColor: !prev.finishColor && previousMatch.finishColor ? previousMatch.finishColor : prev.finishColor,
          keys: prev.keys === 88 && previousMatch.keys ? previousMatch.keys : prev.keys,
          pedals: prev.pedals === 3 && previousMatch.pedals !== undefined ? previousMatch.pedals : prev.pedals,
        }));
        
        // Defer resetting to allow setFormState to process
        setTimeout(() => {
          isAutofilling.current = false;
        }, 0);

        setAutofillInfo({
          brand: previousMatch.brand,
          model: previousMatch.model,
          size: matchSize,
        });
      } else if (formState.size === matchSize) {
        setAutofillInfo({
          brand: previousMatch.brand,
          model: previousMatch.model,
          size: matchSize,
        });
      } else {
        setAutofillInfo(null);
      }
    } else {
      setAutofillInfo(null);
    }
  }, [formState.brand, formState.model, pianos, pianoToEdit]);

  // Automatically lookup and autofill year based on serial number and recognized brand
  useEffect(() => {
    const brand = formState.brand.trim();
    const serial = formState.serialNumber.trim();
    
    // Ignore empty inputs or 'N/A' serials
    if (!brand || !serial || ["n/a", "na", "none", "unknown"].includes(serial.toLowerCase())) {
      // If we previously autofilled the year and now the serial is cleared/invalidated, should we clear it?
      // Only if the user didn't edit it manually
      if (prevAutofilledYear.current && formState.year === prevAutofilledYear.current) {
        isAutofilling.current = true;
        setFormState((prev) => ({ ...prev, year: "" }));
        prevAutofilledYear.current = null;
        setTimeout(() => {
          isAutofilling.current = false;
        }, 0);
      }
      return;
    }

    const serialNum = parseInt(serial.replace(/\D/g, ""), 10);
    if (isNaN(serialNum)) return;

    let active = true;

    async function triggerYearLookup() {
      try {
        const result = await lookupSerialNumber(brand, serial);
        if (!active) return;
        
        // If brand is recognized (i.e. has serial number records)
        if (result && result.allSerialsForBrand && result.allSerialsForBrand.length > 0) {
          const serials = result.allSerialsForBrand;
          const sorted = [...serials].sort((a, b) => {
            const pA = parseAlphanumericSerial(a.startingSerial);
            const pB = parseAlphanumericSerial(b.startingSerial);
            return (pA?.numericValue || 0) - (pB?.numericValue || 0);
          });
          const lastEntry = sorted[sorted.length - 1];
          
          // Check if "the year is after the last number input"
          // In other words, is the input serial number higher than the ending or starting serial of the last entry?
          const pLastStart = parseAlphanumericSerial(lastEntry.startingSerial);
          const pLastEnd = lastEntry.endingSerial ? parseAlphanumericSerial(lastEntry.endingSerial) : null;
          const maxTrackedSerialValue = pLastEnd ? pLastEnd.numericValue : (pLastStart ? pLastStart.numericValue : 0);
          
          const isTooNew = serialNum > maxTrackedSerialValue;

          let targetYear = "";
          if (isTooNew) {
            targetYear = "Too New";
          } else if (result.exactMatch) {
            targetYear = String(result.exactMatch.year);
          } else {
            // If serial is before the first tracked serial
            const pFirstStart = parseAlphanumericSerial(sorted[0].startingSerial);
            if (pFirstStart && serialNum < pFirstStart.numericValue) {
              targetYear = String(sorted[0].year);
            } else {
              // Find the closest year it is larger than
              for (let i = 0; i < sorted.length - 1; i++) {
                const current = sorted[i];
                const next = sorted[i + 1];
                const pCurrent = parseAlphanumericSerial(current.startingSerial);
                const pNext = parseAlphanumericSerial(next.startingSerial);
                if (pCurrent && pNext && serialNum >= pCurrent.numericValue && serialNum < pNext.numericValue) {
                  targetYear = String(current.year);
                  break;
                }
              }
            }
          }

          if (targetYear) {
            const isYearEmptyOrAutofilled = !formState.year || formState.year === prevAutofilledYear.current || !hasManuallyEditedYear.current;
            if (isYearEmptyOrAutofilled && formState.year !== targetYear) {
              isAutofilling.current = true;
              setFormState((prev) => ({ ...prev, year: targetYear }));
              prevAutofilledYear.current = targetYear;
              setTimeout(() => {
                isAutofilling.current = false;
              }, 0);
            }
          }
        }
      } catch (err) {
        console.error("Error looking up year for autofill:", err);
      }
    }

    triggerYearLookup();

    return () => {
      active = false;
    };
  }, [formState.brand, formState.serialNumber, pianos, pianoToEdit]);

  // Filter tag suggestions as user types
  useEffect(() => {
    if (!tagInput.trim()) {
      setFilteredTagSuggestions([]);
      return;
    }

    const query = tagInput.toLowerCase();
    const filtered = uniqueTagSuggestions
      .filter((tag) => {
        const tagLower = tag.toLowerCase();
        // Match user's typed queries, but make sure the tag isn't already applied
        return tagLower.includes(query) && !formState.tags.includes(tagLower);
      })
      .slice(0, 8);

    setFilteredTagSuggestions(filtered);
    setActiveTagIndex(-1);
  }, [tagInput, uniqueTagSuggestions, formState.tags]);

  // Handle outside click to close tag suggestion dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (tagContainerRef.current && !tagContainerRef.current.contains(event.target as Node)) {
        setIsTagDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Handle Field Updates
  const updateField = (field: keyof typeof formState, value: any) => {
    if (field === "size") {
      if (!isAutofilling.current) {
        hasManuallyEditedSize.current = true;
      }
    }
    if (field === "year") {
      if (!isAutofilling.current) {
        hasManuallyEditedYear.current = true;
      }
    }
    if (field === "brand" || field === "model") {
      hasManuallyEditedSize.current = false;
      hasManuallyEditedYear.current = false;
    }

    setFormState((prev) => ({ ...prev, [field]: value }));
    // Clear validation error if any
    if (validationErrors[field]) {
      setValidationErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  // Compress and Add Image
  const compressImage = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve(img.src); // Fallback to raw data url on error
            return;
          }

          // Max dimension is 1024px for great quality with tiny size
          const MAX_DIM = 1024;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > MAX_DIM) {
              height *= MAX_DIM / width;
              width = MAX_DIM;
            }
          } else {
            if (height > MAX_DIM) {
              width *= MAX_DIM / height;
              height = MAX_DIM;
            }
          }

          canvas.width = width;
          canvas.height = height;
          ctx.drawImage(img, 0, 0, width, height);

          // Compress as JPEG at 0.75 quality
          const compressedDataUrl = canvas.toDataURL("image/jpeg", 0.75);
          resolve(compressedDataUrl);
        };
        img.onerror = (err) => reject(err);
      };
      reader.onerror = (err) => reject(err);
    });
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;
    await processFiles(Array.from(files));
  };

  const processFiles = async (fileList: File[]) => {
    setCompressing(true);
    const compressedList: string[] = [];

    for (const file of fileList) {
      if (!file.type.startsWith("image/")) continue;
      try {
        const compressed = await compressImage(file);
        compressedList.push(compressed);
      } catch (err) {
        console.error("Failed to compress image file", file.name, err);
      }
    }

    if (compressedList.length > 0) {
      setFormState((prev) => ({
        ...prev,
        photos: [...prev.photos, ...compressedList]
      }));
    }
    setCompressing(false);
  };

  // Drag and Drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (dropZoneRef.current) {
      dropZoneRef.current.classList.add("border-amber-500", "bg-amber-600/5");
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    if (dropZoneRef.current) {
      dropZoneRef.current.classList.remove("border-amber-500", "bg-amber-600/5");
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    if (dropZoneRef.current) {
      dropZoneRef.current.classList.remove("border-amber-500", "bg-amber-600/5");
    }
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      await processFiles(Array.from(files));
    }
  };

  // Photo Deletion
  const deletePhoto = (indexToDelete: number) => {
    setFormState((prev) => ({
      ...prev,
      photos: prev.photos.filter((_, idx) => idx !== indexToDelete)
    }));
  };

  // Tag list modifications
  const addTag = () => {
    const trimmed = tagInput.trim().toLowerCase();
    if (!trimmed) return;
    if (!formState.tags.includes(trimmed)) {
      updateField("tags", [...formState.tags, trimmed]);
    }
    setTagInput("");
    setIsTagDropdownOpen(false);
    setActiveTagIndex(-1);
  };

  const selectTagSuggestion = (tag: string) => {
    const trimmed = tag.trim().toLowerCase();
    if (trimmed && !formState.tags.includes(trimmed)) {
      updateField("tags", [...formState.tags, trimmed]);
    }
    setTagInput("");
    setIsTagDropdownOpen(false);
    setActiveTagIndex(-1);
  };

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (isTagDropdownOpen && activeTagIndex >= 0 && activeTagIndex < filteredTagSuggestions.length) {
        selectTagSuggestion(filteredTagSuggestions[activeTagIndex]);
      } else {
        addTag();
      }
    } else if (e.key === "ArrowDown") {
      if (filteredTagSuggestions.length > 0) {
        e.preventDefault();
        setIsTagDropdownOpen(true);
        setActiveTagIndex((prev) => (prev + 1 >= filteredTagSuggestions.length ? 0 : prev + 1));
      }
    } else if (e.key === "ArrowUp") {
      if (filteredTagSuggestions.length > 0) {
        e.preventDefault();
        setIsTagDropdownOpen(true);
        setActiveTagIndex((prev) => (prev - 1 < 0 ? filteredTagSuggestions.length - 1 : prev - 1));
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setIsTagDropdownOpen(false);
    }
  };

  const removeTag = (tagToRemove: string) => {
    updateField(
      "tags",
      formState.tags.filter((t) => t !== tagToRemove)
    );
  };

  // Clear Draft Completely
  const discardDraft = () => {
    localStorage.removeItem("piano_form_draft_v1");
    setFormState(INITIAL_FORM_STATE);
    setRestoredFromDraft(false);
  };

  // Validate form
  const validateForm = () => {
    const errors: Record<string, string> = {};
    if (!formState.brand.trim()) errors.brand = "Brand is required";
    if (!formState.model.trim()) errors.model = "Model is required";
    
    if (formState.seen && !formState.dateSeen) {
      errors.dateSeen = "Please enter the date you saw this piano";
    }
    if (formState.played && !formState.datePlayed) {
      errors.datePlayed = "Please enter the date you played this piano";
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Form Submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) {
      // Scroll to the first error
      const firstErrorKey = Object.keys(validationErrors)[0];
      const errEl = document.getElementById(`field-${firstErrorKey}`);
      if (errEl) errEl.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    const payload: Piano = {
      ...formState,
      // Retain or create ID and dates
      id: pianoToEdit?.id,
      createdAt: pianoToEdit?.createdAt || new Date().toISOString()
    };

    await onSave(payload);
    // Discard saved draft upon successful record entry
    localStorage.removeItem("piano_form_draft_v1");
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8 max-w-4xl mx-auto" id="piano-form">
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-neutral-800 pb-4">
        <div>
          <h2 className="text-2xl font-serif text-neutral-100">
            {pianoToEdit ? `Edit Piano Catalog Entry` : "Register Piano Encounter"}
          </h2>
          <p className="text-sm text-neutral-400">
            {pianoToEdit ? "Modify and correct the exhibition record." : "Add a newly discovered instrument to your local index."}
          </p>
        </div>

        {restoredFromDraft && !pianoToEdit && (
          <div className="flex items-center gap-2 self-start bg-amber-600/10 border border-amber-600/30 px-3 py-1.5 rounded-lg">
            <span className="text-[11px] text-amber-500 font-medium">Restored draft state</span>
            <button
              type="button"
              onClick={discardDraft}
              className="text-[10px] text-neutral-400 hover:text-red-400 transition-colors underline font-semibold cursor-pointer"
            >
              Discard Draft
            </button>
          </div>
        )}
      </div>

      {showDuplicateWarning && (
        <div className="bg-amber-950/20 border border-amber-600/30 p-4 rounded-xl flex items-start gap-3 text-amber-200">
          <AlertCircle className="w-5 h-5 flex-shrink-0 text-amber-500 mt-0.5" />
          <div className="space-y-1 text-sm">
            <div className="font-semibold">Duplicate Record Detected</div>
            <p className="text-xs text-neutral-300 leading-relaxed">
              A piano with the Brand <span className="font-bold">"{formState.brand}"</span>, Model <span className="font-bold">"{formState.model}"</span>, and Serial Number <span className="font-bold">"{formState.serialNumber}"</span> is already registered. If this is indeed a separate instrument, you may proceed, otherwise you may wish to update the existing record.
            </p>
          </div>
        </div>
      )}

      {/* Main Grid Layout */}
      <div className={`grid grid-cols-1 ${customFields.showPhotos ? "md:grid-cols-3" : ""} gap-8`}>
        
        {/* LEFT COLUMN: Gallery Upload Zone */}
        {customFields.showPhotos && (
          <div className="md:col-span-1 space-y-6">
            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-neutral-400">Exhibition Photos</label>
              
              {/* Drag Zone */}
              <div
                ref={dropZoneRef}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-neutral-800 hover:border-amber-600/50 bg-neutral-900/30 hover:bg-neutral-900/50 rounded-xl p-6 text-center cursor-pointer transition-all flex flex-col items-center justify-center min-h-[160px]"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <Camera className="w-8 h-8 text-neutral-500 mb-2" />
                <div className="text-xs font-medium text-neutral-200">
                  {compressing ? "Compressing Images..." : "Upload or Drop Images"}
                </div>
                <p className="text-[10px] text-neutral-500 mt-1">Multi-selection supported</p>
              </div>
            </div>

            {/* Photo gallery selection preview */}
            {formState.photos.length > 0 && (
              <div className="space-y-3">
                <span className="text-xs font-semibold text-neutral-400">Uploaded Photos ({formState.photos.length})</span>
                <div className="grid grid-cols-3 gap-2">
                  {formState.photos.map((photo, index) => (
                    <div key={index} className="relative aspect-square bg-neutral-900 rounded-lg overflow-hidden border border-neutral-800 group">
                      <img
                        src={photo}
                        alt="Piano preview"
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                      <button
                        type="button"
                        onClick={() => deletePhoto(index)}
                        className="absolute top-1 right-1 bg-red-600/95 hover:bg-red-700 text-white p-1.5 rounded-full transition-all shadow-md hover:scale-110 active:scale-95 z-10 cursor-pointer flex items-center justify-center"
                        title="Remove Photo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* RIGHT COLUMN: Forms */}
        <div className={`${customFields.showPhotos ? "md:col-span-2" : "md:col-span-3"} space-y-6`}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            
            {/* Brand */}
            <AutocompleteInput
              label="Brand Name"
              required
              placeholder="e.g., Steinway & Sons, Yamaha"
              value={formState.brand}
              onChange={(val) => updateField("brand", val)}
              suggestions={brandSuggestions}
              validationError={validationErrors.brand}
              id="field-brand"
            />

            {/* Model */}
            <AutocompleteInput
              label="Model Name/Number"
              required
              placeholder="e.g., U3, Model D, K-500"
              value={formState.model}
              onChange={(val) => updateField("model", val)}
              suggestions={modelSuggestions}
              validationError={validationErrors.model}
              id="field-model"
            />

            {/* Series (conditional for digital) */}
            {(formState.type === "Digital" || formState.type === "Digital Piano") && (
              <div className="space-y-1.5" id="field-series">
                <label className="text-xs font-semibold text-neutral-300">Series (optional)</label>
                <input
                  type="text"
                  placeholder="e.g., Clavinova, Privia, Arius"
                  value={formState.series || ""}
                  onChange={(e) => updateField("series", e.target.value)}
                  className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-lg text-sm text-neutral-100 placeholder-neutral-500 focus:border-amber-600 focus:outline-none transition-colors"
                />
              </div>
            )}

            {/* Type */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-neutral-300">Instrument Type</label>
              <select
                value={formState.type}
                onChange={(e) => updateField("type", e.target.value)}
                className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-lg text-sm text-neutral-100 focus:border-amber-600 focus:outline-none transition-colors"
              >
                {PIANO_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            {/* Serial Number */}
            {customFields.showSerialNumber && (
              <div className="space-y-1.5" id="field-serialNumber">
                <label className="text-xs font-semibold text-neutral-300">Serial Number <span className="text-neutral-500 font-normal">(Recommended)</span></label>
                <input
                  type="text"
                  placeholder="e.g., 6431980 (leave blank if unknown)"
                  value={formState.serialNumber}
                  onChange={(e) => updateField("serialNumber", e.target.value)}
                  className={`w-full px-3 py-2 bg-neutral-900 border ${
                    validationErrors.serialNumber ? "border-red-600" : "border-neutral-800"
                  } rounded-lg text-sm text-neutral-100 placeholder-neutral-500 focus:border-amber-600 focus:outline-none transition-colors`}
                />
                {validationErrors.serialNumber && (
                  <p className="text-[11px] text-red-500">{validationErrors.serialNumber}</p>
                )}
              </div>
            )}

            {/* Size */}
            {customFields.showDimensionsSize && formState.type !== "Digital" && formState.type !== "Digital Piano" && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-neutral-300">Size (Dimensions)</label>
                  {autofillInfo && (
                    <span className="text-[10px] text-amber-500 font-medium flex items-center gap-1 animate-pulse">
                      <Sparkles className="w-3 h-3" />
                      Autofilled from history
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  placeholder="e.g., 52 in (131 cm) or 9 ft 6 in"
                  value={formState.size}
                  onChange={(e) => updateField("size", e.target.value)}
                  className={`w-full px-3 py-2 bg-neutral-900 border ${
                    autofillInfo ? "border-amber-600/50" : "border-neutral-800"
                  } rounded-lg text-sm text-neutral-100 placeholder-neutral-500 focus:border-amber-600 focus:outline-none transition-colors`}
                />
              </div>
            )}

            {/* Manufacturing Year */}
            {customFields.showYearBuilt && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-neutral-300">Year (optional)</label>
                <input
                  type="text"
                  placeholder="e.g., 2018 or 1923"
                  value={formState.year}
                  onChange={(e) => updateField("year", e.target.value)}
                  className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-lg text-sm text-neutral-100 placeholder-neutral-500 focus:border-amber-600 focus:outline-none transition-colors"
                />
              </div>
            )}

            {/* Finish/Color */}
            {customFields.showFinishColor && (
              <AutocompleteInput
                label="Finish/Color"
                placeholder="e.g., Polished Ebony, Satin Walnut"
                value={formState.finishColor}
                onChange={(val) => updateField("finishColor", val)}
                suggestions={finishSuggestions}
                id="field-finishColor"
              />
            )}

            {/* Condition */}
            {customFields.showCondition && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-neutral-300">Condition</label>
                <select
                  value={formState.condition}
                  onChange={(e) => updateField("condition", e.target.value)}
                  className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-lg text-sm text-neutral-100 focus:border-amber-600 focus:outline-none transition-colors"
                >
                  {(formState.type === "Digital" || formState.type === "Digital Piano"
                    ? ["Excellent", "Very Good", "Good", "Fair", "Needs Repair"]
                    : CONDITIONS
                  ).map((cond) => (
                    <option key={cond} value={cond}>
                      {cond}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Number of Keys */}
            {customFields.showKeysPedals && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-neutral-300">Keys Count</label>
                <input
                  type="number"
                  min={1}
                  max={150}
                  value={formState.keys}
                  onChange={(e) => updateField("keys", parseInt(e.target.value, 10) || 88)}
                  className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-lg text-sm text-neutral-100 focus:border-amber-600 focus:outline-none transition-colors"
                />
              </div>
            )}

            {/* Number of Pedals */}
            {customFields.showKeysPedals && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-neutral-300">Pedals Count</label>
                <input
                  type="number"
                  min={0}
                  max={5}
                  value={formState.pedals}
                  onChange={(e) => updateField("pedals", parseInt(e.target.value, 10) || 0)}
                  className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-lg text-sm text-neutral-100 focus:border-amber-600 focus:outline-none transition-colors"
                />
              </div>
            )}

            {/* Location */}
            <div className="sm:col-span-2">
              <AutocompleteInput
                label="Location Encountered"
                placeholder="e.g., Local Piano Store, Symphony Stage, Friend's house"
                value={formState.location}
                onChange={(val) => updateField("location", val)}
                suggestions={locationSuggestions}
                id="field-location"
              />
            </div>
          </div>

          {/* Discovery Map Coordinates & Geotagging Panel */}
          {customFields.showMapLocation && (
            <div className="border border-neutral-800 rounded-xl p-5 bg-neutral-900/15 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-800 pb-3">
                <div className="space-y-0.5 text-left">
                  <h4 className="text-sm font-serif font-bold text-neutral-200 flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-amber-500" />
                    <span>Discovery Map Geotagging</span>
                  </h4>
                  <p className="text-[11px] text-neutral-400">Plot this instrument on your offline spatial discovery index.</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsMapModalOpen(true);
                  }}
                  className={`px-4.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    !pianoToEdit
                      ? "bg-emerald-500 hover:bg-emerald-600 text-neutral-950 border border-emerald-400 font-extrabold shadow-md shadow-emerald-500/20"
                      : "bg-neutral-950 border border-neutral-850 hover:border-amber-500/40 hover:text-amber-500"
                  }`}
                >
                  <Compass className={`w-3.5 h-3.5 ${!pianoToEdit ? "text-neutral-950" : "text-amber-500"}`} />
                  <span>Locate on Visual Map</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-left">
                {/* Custom Location Name (seen alongside Pin) */}
                <div className="sm:col-span-1 space-y-1.5">
                  <label className="text-xs font-semibold text-neutral-300">Custom Pin Label (e.g., Grandma's, Hall NYC)</label>
                  <input
                    type="text"
                    placeholder="e.g., Steinway Hall NYC"
                    value={formState.locationName || ""}
                    onChange={(e) => updateField("locationName", e.target.value)}
                    className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-lg text-sm text-neutral-100 placeholder-neutral-500 focus:border-amber-600 focus:outline-none transition-colors"
                  />
                </div>

                {/* Latitude */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-neutral-300">Latitude Coordinate</label>
                  <input
                    type="number"
                    step="any"
                    placeholder="e.g., 40.7589"
                    value={formState.latitude !== undefined ? formState.latitude : ""}
                    onChange={(e) => updateField("latitude", e.target.value === "" ? undefined : parseFloat(e.target.value))}
                    className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-lg text-sm text-neutral-100 placeholder-neutral-500 focus:border-amber-600 focus:outline-none transition-colors"
                  />
                </div>

                {/* Longitude */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-neutral-300">Longitude Coordinate</label>
                  <input
                    type="number"
                    step="any"
                    placeholder="e.g., -73.9851"
                    value={formState.longitude !== undefined ? formState.longitude : ""}
                    onChange={(e) => updateField("longitude", e.target.value === "" ? undefined : parseFloat(e.target.value))}
                    className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-lg text-sm text-neutral-100 placeholder-neutral-500 focus:border-amber-600 focus:outline-none transition-colors"
                  />
                </div>
              </div>

              {formState.latitude !== undefined && formState.longitude !== undefined && (
                <div className="space-y-2">
                  <div className="text-[10px] font-mono text-emerald-400 bg-emerald-500/5 border border-emerald-500/10 p-2.5 rounded-xl flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse flex-shrink-0" />
                    <span>Geotag calibrated: ({formState.latitude}, {formState.longitude})</span>
                  </div>
                  {detectedGeo.country !== "Unknown" && (
                    <div className="text-[11px] bg-amber-500/10 border border-amber-500/20 text-amber-400 p-2.5 rounded-xl flex items-center gap-2 text-left">
                      <span className="text-sm">📍</span>
                      <div className="flex-1 leading-normal">
                        <span className="font-bold text-neutral-200">Offline Detected: </span>
                        <span className="font-sans font-medium">{detectedGeo.formatted}</span>
                        {detectedGeo.stateCode && (
                          <span className="ml-1 bg-amber-500/20 text-[9px] font-mono px-1 py-0.5 rounded font-bold uppercase tracking-wider">
                            {detectedGeo.stateCode}
                          </span>
                        )}
                      </div>
                      {(!formState.locationName || formState.locationName === "Custom Location Pin" || formState.locationName === "Mapped coordinates point") && (
                        <button
                          type="button"
                          onClick={() => updateField("locationName", detectedGeo.formatted)}
                          className="text-[9.5px] px-2 py-1 bg-amber-500 hover:bg-amber-600 text-neutral-950 font-bold rounded-lg transition-all"
                        >
                          Apply as Name
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* DIGITAL PIANO SPECIFICATIONS */}
          {(formState.type === "Digital" || formState.type === "Digital Piano") && (
            <div className="space-y-6 mt-6 p-5 border border-neutral-800 bg-neutral-900/10 rounded-xl" id="digital-piano-specs-section">
              <div className="flex items-center gap-2 border-b border-neutral-800 pb-2">
                <Cpu className="w-5 h-5 text-amber-500" />
                <h3 className="font-serif text-base font-semibold text-neutral-200">Digital Specifications</h3>
              </div>

              {/* 1. Keyboard & Cabinet */}
              <div className="border border-neutral-800 rounded-lg overflow-hidden bg-neutral-900/30">
                <button
                  type="button"
                  onClick={() => setKeyboardExpanded(!keyboardExpanded)}
                  className="w-full flex items-center justify-between px-4 py-3 bg-neutral-900/60 hover:bg-neutral-900 transition-colors text-left font-semibold text-sm text-neutral-200"
                >
                  <span className="flex items-center gap-2">
                    <KeyboardIcon className="w-4 h-4 text-amber-500" />
                    <span>Keyboard, Speakers & Cabinet</span>
                  </span>
                  {keyboardExpanded ? <ChevronUp className="w-4 h-4 text-neutral-400" /> : <ChevronDown className="w-4 h-4 text-neutral-400" />}
                </button>

                {keyboardExpanded && (
                  <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-neutral-800 animate-fadeIn">
                    {/* Key Action */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-neutral-300">Key Action</label>
                      <select
                        value={formState.keyAction || "Weighted"}
                        onChange={(e) => updateField("keyAction", e.target.value)}
                        className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-lg text-sm text-neutral-100 focus:border-amber-600 focus:outline-none transition-colors"
                      >
                        <option value="Weighted">Weighted</option>
                        <option value="Semi-Weighted">Semi-Weighted</option>
                        <option value="Synth Action">Synth Action</option>
                        <option value="Hammer Action">Hammer Action</option>
                        <option value="Graded Hammer">Graded Hammer</option>
                        <option value="Wooden Keys">Wooden Keys</option>
                      </select>
                    </div>

                    {/* Key Material */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-neutral-300">Key Material (optional)</label>
                      <input
                        type="text"
                        placeholder="e.g., Synthetic Ivory, Real Wood"
                        value={formState.keyMaterial || ""}
                        onChange={(e) => updateField("keyMaterial", e.target.value)}
                        className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-lg text-sm text-neutral-100 placeholder-neutral-500 focus:border-amber-600 focus:outline-none transition-colors"
                      />
                    </div>

                    {/* Speakers */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-neutral-300">Speaker on Piano</label>
                      <select
                        value={formState.hasSpeakers !== false ? "true" : "false"}
                        onChange={(e) => updateField("hasSpeakers", e.target.value === "true")}
                        className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-lg text-sm text-neutral-100 focus:border-amber-600 focus:outline-none transition-colors"
                      >
                        <option value="true">Yes</option>
                        <option value="false">No</option>
                      </select>
                    </div>

                    {/* Cabinet Style */}
                    <div className="sm:col-span-2 space-y-1.5">
                      <label className="text-xs font-semibold text-neutral-300">Cabinet Style</label>
                      <select
                        value={formState.cabinetStyle || ""}
                        onChange={(e) => updateField("cabinetStyle", e.target.value)}
                        className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-lg text-sm text-neutral-100 focus:border-amber-600 focus:outline-none transition-colors"
                      >
                        <option value="">Select Cabinet Style</option>
                        <option value="Portable">Portable</option>
                        <option value="Furniture Style">Furniture Style</option>
                        <option value="Stage Piano">Stage Piano</option>
                        <option value="Hybrid Digital">Hybrid Digital</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* 2. Connectivity */}
              <div className="border border-neutral-800 rounded-lg overflow-hidden bg-neutral-900/30">
                <button
                  type="button"
                  onClick={() => setConnectivityExpanded(!connectivityExpanded)}
                  className="w-full flex items-center justify-between px-4 py-3 bg-neutral-900/60 hover:bg-neutral-900 transition-colors text-left font-semibold text-sm text-neutral-200"
                >
                  <span className="flex items-center gap-2">
                    <Wifi className="w-4 h-4 text-amber-500" />
                    <span>Connectivity & Interface Ports</span>
                  </span>
                  {connectivityExpanded ? <ChevronUp className="w-4 h-4 text-neutral-400" /> : <ChevronDown className="w-4 h-4 text-neutral-400" />}
                </button>

                {connectivityExpanded && (
                  <div className="p-4 border-t border-neutral-800 animate-fadeIn">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {[
                        { key: "midi", label: "MIDI Port" },
                        { key: "usbMidi", label: "USB MIDI" },
                        { key: "usbAudio", label: "USB Audio" },
                        { key: "bluetoothMidi", label: "Bluetooth MIDI" },
                        { key: "bluetoothAudio", label: "Bluetooth Audio" },
                        { key: "wifi", label: "Wi-Fi" },
                        { key: "lineOut", label: "Line Out" },
                        { key: "lineIn", label: "Line In" },
                        { key: "headphoneJacks", label: "Headphone Jack(s)" },
                        { key: "microphoneInput", label: "Microphone Input" },
                        { key: "sustainPedalInput", label: "Sustain Pedal Input" },
                        { key: "triplePedalSupport", label: "Triple Pedal Support" }
                      ].map((item) => (
                        <label
                          key={item.key}
                          className="flex items-center gap-2 p-2 rounded bg-neutral-900/50 hover:bg-neutral-900 border border-neutral-800/40 select-none cursor-pointer transition-colors text-xs text-neutral-300"
                        >
                          <input
                            type="checkbox"
                            checked={!!(formState as any)[item.key]}
                            onChange={(e) => updateField(item.key as any, e.target.checked)}
                            className="w-3.5 h-3.5 rounded border-neutral-800 text-amber-500 bg-neutral-900 focus:ring-amber-500 focus:ring-1 focus:ring-offset-neutral-900"
                          />
                          <span>{item.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* 3. Features */}
              <div className="border border-neutral-800 rounded-lg overflow-hidden bg-neutral-900/30">
                <button
                  type="button"
                  onClick={() => setFeaturesExpanded(!featuresExpanded)}
                  className="w-full flex items-center justify-between px-4 py-3 bg-neutral-900/60 hover:bg-neutral-900 transition-colors text-left font-semibold text-sm text-neutral-200"
                >
                  <span className="flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-amber-500" />
                    <span>Advanced Features & Software</span>
                  </span>
                  {featuresExpanded ? <ChevronUp className="w-4 h-4 text-neutral-400" /> : <ChevronDown className="w-4 h-4 text-neutral-400" />}
                </button>

                {featuresExpanded && (
                  <div className="p-4 border-t border-neutral-800 animate-fadeIn">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {[
                        { key: "touchScreen", label: "Touch Screen" },
                        { key: "lcdDisplay", label: "LCD Display" },
                        { key: "recordingFunction", label: "Recording" },
                        { key: "metronome", label: "Metronome" },
                        { key: "rhythmStyles", label: "Rhythm Styles" },
                        { key: "autoAccompaniment", label: "Auto Accompaniment" },
                        { key: "splitMode", label: "Split Mode" },
                        { key: "dualVoice", label: "Dual Voice" },
                        { key: "layerMode", label: "Layer Mode" },
                        { key: "lessonMode", label: "Lesson Mode" },
                        { key: "transpose", label: "Transpose" },
                        { key: "tuningAdjustment", label: "Tuning Adjust" }
                      ].map((item) => (
                        <label
                          key={item.key}
                          className="flex items-center gap-2 p-2 rounded bg-neutral-900/50 hover:bg-neutral-900 border border-neutral-800/40 select-none cursor-pointer transition-colors text-xs text-neutral-300"
                        >
                          <input
                            type="checkbox"
                            checked={!!(formState as any)[item.key]}
                            onChange={(e) => updateField(item.key as any, e.target.checked)}
                            className="w-3.5 h-3.5 rounded border-neutral-800 text-amber-500 bg-neutral-900 focus:ring-amber-500 focus:ring-1 focus:ring-offset-neutral-900"
                          />
                          <span>{item.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          <hr className="border-neutral-800 my-4" />

          {/* CHECKBOXES & DATES SECTION */}
          {customFields.showSeenPlayedDates && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 bg-neutral-900/30 p-4 border border-neutral-900 rounded-xl">
              {/* Seen */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="checkbox-seen"
                    checked={formState.seen}
                    onChange={(e) => updateField("seen", e.target.checked)}
                    className="w-4 h-4 rounded border-neutral-800 text-amber-500 bg-neutral-900 focus:ring-amber-500 focus:ring-2 focus:ring-offset-neutral-900"
                  />
                  <label htmlFor="checkbox-seen" className="text-sm font-semibold text-neutral-200 select-none cursor-pointer">
                    I have Seen this Piano
                  </label>
                </div>

                {formState.seen && (
                  <div className="space-y-1.5 pl-6" id="field-dateSeen">
                    <label className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wide">Date Seen</label>
                    <input
                      type="date"
                      required
                      value={formState.dateSeen}
                      onChange={(e) => updateField("dateSeen", e.target.value)}
                      className={`w-full px-2 py-1.5 bg-neutral-900 border ${
                        validationErrors.dateSeen ? "border-red-600" : "border-neutral-800"
                      } rounded text-xs text-neutral-100 focus:border-amber-600 focus:outline-none transition-colors`}
                    />
                    {validationErrors.dateSeen && (
                      <p className="text-[10px] text-red-500">{validationErrors.dateSeen}</p>
                    )}
                  </div>
                )}
              </div>

              {/* Played */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="checkbox-played"
                    checked={formState.played}
                    onChange={(e) => updateField("played", e.target.checked)}
                    className="w-4 h-4 rounded border-neutral-800 text-amber-500 bg-neutral-900 focus:ring-amber-500 focus:ring-2 focus:ring-offset-neutral-900"
                  />
                  <label htmlFor="checkbox-played" className="text-sm font-semibold text-neutral-200 select-none cursor-pointer">
                    I have Played this Piano
                  </label>
                </div>

                {formState.played && (
                  <div className="space-y-1.5 pl-6" id="field-datePlayed">
                    <label className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wide">Date Played</label>
                    <input
                      type="date"
                      required
                      value={formState.datePlayed}
                      onChange={(e) => updateField("datePlayed", e.target.value)}
                      className={`w-full px-2 py-1.5 bg-neutral-900 border ${
                        validationErrors.datePlayed ? "border-red-600" : "border-neutral-800"
                      } rounded text-xs text-neutral-100 focus:border-amber-600 focus:outline-none transition-colors`}
                    />
                    {validationErrors.datePlayed && (
                      <p className="text-[10px] text-red-500">{validationErrors.datePlayed}</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TUNER LOGS SECTION */}
          {customFields.enableTunerLogs && (
            <div className="space-y-3 bg-neutral-900/40 p-4 border border-neutral-800 rounded-xl">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="checkbox-tuned"
                  checked={!!formState.tuned}
                  onChange={(e) => {
                    const isChecked = e.target.checked;
                    updateField("tuned", isChecked);
                    if (isChecked && (!formState.tuningLogs || formState.tuningLogs.length === 0)) {
                      updateField("tuningLogs", [
                        {
                          id: Date.now().toString(),
                          dateTuned: new Date().toISOString().split("T")[0],
                          notes: "",
                        }
                      ]);
                    }
                  }}
                  className="w-4 h-4 rounded border-neutral-800 text-amber-500 bg-neutral-900 focus:ring-amber-500 focus:ring-2 focus:ring-offset-neutral-900"
                />
                <label htmlFor="checkbox-tuned" className="text-sm font-semibold text-neutral-200 select-none cursor-pointer flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-amber-500" />
                  <span>I have tuned this piano</span>
                </label>
              </div>

              {formState.tuned && (
                <div className="space-y-3 pt-2 pl-6">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wide">Tuning Dates Log</label>
                    <button
                      type="button"
                      onClick={() => {
                        const logs = formState.tuningLogs || [];
                        updateField("tuningLogs", [
                          ...logs,
                          {
                            id: Date.now().toString() + Math.random().toString(36).substring(2, 5),
                            dateTuned: new Date().toISOString().split("T")[0],
                            notes: "",
                          }
                        ]);
                      }}
                      className="px-2.5 py-1 bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 border border-amber-500/20 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Tuning Date</span>
                    </button>
                  </div>

                  <div className="space-y-2">
                    {(formState.tuningLogs || []).map((log, idx) => (
                      <div key={log.id || idx} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-neutral-950 p-2.5 rounded-lg border border-neutral-800">
                        <div className="space-y-1 sm:w-44">
                          <label className="text-[10px] font-mono font-bold text-neutral-400 uppercase">Date Tuned</label>
                          <input
                            type="date"
                            value={log.dateTuned}
                            onChange={(e) => {
                              const newLogs = [...(formState.tuningLogs || [])];
                              newLogs[idx] = { ...newLogs[idx], dateTuned: e.target.value };
                              updateField("tuningLogs", newLogs);
                            }}
                            className="w-full px-2 py-1 bg-neutral-900 border border-neutral-800 rounded text-xs text-neutral-100 focus:border-amber-600 focus:outline-none transition-colors"
                          />
                        </div>

                        <div className="space-y-1 flex-1">
                          <label className="text-[10px] font-mono font-bold text-neutral-400 uppercase">Notes (Optional)</label>
                          <input
                            type="text"
                            placeholder="e.g., A440 concert pitch, pitch raise, unisons stabilized"
                            value={log.notes || ""}
                            onChange={(e) => {
                              const newLogs = [...(formState.tuningLogs || [])];
                              newLogs[idx] = { ...newLogs[idx], notes: e.target.value };
                              updateField("tuningLogs", newLogs);
                            }}
                            className="w-full px-2.5 py-1 bg-neutral-900 border border-neutral-800 rounded text-xs text-neutral-100 placeholder-neutral-500 focus:border-amber-600 focus:outline-none transition-colors"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            const newLogs = (formState.tuningLogs || []).filter((_, i) => i !== idx);
                            updateField("tuningLogs", newLogs);
                            if (newLogs.length === 0) {
                              updateField("tuned", false);
                            }
                          }}
                          className="self-end sm:self-center p-1.5 text-neutral-500 hover:text-red-400 hover:bg-red-500/10 rounded transition-colors cursor-pointer"
                          title="Remove tuning log entry"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* RATING & FAVORITE */}
          {(customFields.showRating || customFields.showFavoriteToggle) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              {/* Personal Rating */}
              {customFields.showRating && (
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-semibold text-neutral-300">Personal Rating (1-10)</label>
                    <span className="text-xs font-mono font-bold text-amber-500">{formState.rating}/10</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={formState.rating}
                    onChange={(e) => updateField("rating", parseInt(e.target.value, 10))}
                    className="w-full h-1 bg-neutral-800 rounded-lg appearance-none cursor-pointer accent-amber-600"
                  />
                </div>
              )}

              {/* Favorite Star Checkbox */}
              {customFields.showFavoriteToggle && (
                <div className="sm:pl-6 flex items-center justify-between sm:justify-start gap-4">
                  <span className="text-xs font-semibold text-neutral-300">Mark as Collection Favorite?</span>
                  <button
                    type="button"
                    onClick={() => updateField("favorite", !formState.favorite)}
                    className={`p-2 rounded-lg border transition-all ${
                      formState.favorite
                        ? "bg-amber-600/10 border-amber-600 text-amber-500"
                        : "bg-neutral-950 border-neutral-800 text-neutral-500 hover:text-neutral-400"
                    }`}
                  >
                    <span className="text-sm font-semibold flex items-center gap-1">
                      ★ {formState.favorite ? "Favorited" : "Favorite"}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* NOTES & TAGS */}
          {customFields.showNotesTags && (
            <div className="space-y-4">
              {/* Notes */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-neutral-300">Exhibition Notes & Description</label>
                <textarea
                  placeholder="Detail the timbre, acoustics, resonance, context of discovery, or repertoire played..."
                  rows={4}
                  value={formState.notes}
                  onChange={(e) => updateField("notes", e.target.value)}
                  className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-lg text-sm text-neutral-100 placeholder-neutral-500 focus:border-amber-600 focus:outline-none transition-colors resize-y min-h-[100px]"
                />
              </div>

              {/* Tags */}
              <div className="space-y-2 relative" ref={tagContainerRef}>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-neutral-300">Exhibition Tags</label>
                  {filteredTagSuggestions.length > 0 && (
                    <span className="text-[10px] text-amber-500 font-medium flex items-center gap-1 animate-pulse">
                      <Sparkles className="w-3 h-3" />
                      Suggestions available
                    </span>
                  )}
                </div>
                <div className="flex gap-2 relative">
                  <div className="flex-1 relative">
                    <input
                      type="text"
                      placeholder="e.g., concert, bright, rare, antique"
                      value={tagInput}
                      onChange={(e) => {
                        setTagInput(e.target.value);
                        setIsTagDropdownOpen(true);
                      }}
                      onFocus={() => setIsTagDropdownOpen(true)}
                      onKeyDown={handleTagKeyDown}
                      className="w-full px-3 py-2 bg-neutral-900 border border-neutral-800 rounded-lg text-sm text-neutral-100 placeholder-neutral-500 focus:border-amber-600 focus:outline-none transition-colors"
                    />

                    {/* Dropdown Suggestions */}
                    {isTagDropdownOpen && filteredTagSuggestions.length > 0 && (
                      <div className="absolute z-50 left-0 right-0 mt-1 max-h-40 overflow-y-auto bg-neutral-950 border border-neutral-800 rounded-lg shadow-2xl divide-y divide-neutral-900/50">
                        {filteredTagSuggestions.map((suggestion, idx) => {
                          const isActive = idx === activeTagIndex;
                          return (
                            <button
                              key={suggestion}
                              type="button"
                              onClick={() => selectTagSuggestion(suggestion)}
                              onMouseEnter={() => setActiveTagIndex(idx)}
                              className={`w-full text-left px-3 py-2 text-xs transition-colors cursor-pointer block truncate ${
                                isActive
                                  ? "bg-amber-600 text-neutral-950 font-bold"
                                  : "text-neutral-300 hover:bg-neutral-900"
                              }`}
                            >
                              #{suggestion}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={addTag}
                    className="px-4 py-2 bg-neutral-900 border border-neutral-800 hover:border-amber-600 text-neutral-300 hover:text-amber-500 text-xs font-semibold rounded-lg transition-all"
                  >
                    Add Tag
                  </button>
                </div>

                {formState.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {formState.tags.map((tag) => (
                      <span
                        key={tag}
                        className="bg-neutral-900 border border-neutral-800 text-neutral-300 text-[11px] font-medium pl-2.5 pr-1.5 py-1 rounded-full flex items-center gap-1 group transition-colors hover:border-red-600/30 hover:text-red-400"
                      >
                        <span>#{tag}</span>
                        <button
                          type="button"
                          onClick={() => removeTag(tag)}
                        className="text-neutral-500 hover:text-red-500 p-0.5 rounded-full"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

          <hr className="border-neutral-800 pt-2" />

          {/* Form Actions */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 bg-neutral-950 border border-neutral-800 hover:border-neutral-700 hover:text-neutral-200 text-xs font-semibold rounded-lg text-neutral-400 transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={compressing}
              className="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-neutral-950 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer shadow-md shadow-amber-600/10"
            >
              <Save className="w-4 h-4" />
              <span>{pianoToEdit ? "Update Catalog Entry" : "Save to Catalog"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Visual Map Coordinates Picker Modal */}
      {isMapModalOpen && createPortal(
        <div className="fixed inset-0 bg-neutral-950 z-[999999] flex p-0 w-screen h-screen overflow-hidden select-none">
          <div className="bg-neutral-900 flex flex-col w-full h-full rounded-none border-0 overflow-hidden relative">
            {/* Modal Map View */}
            <div className="flex-1 overflow-hidden bg-[#0a0807] p-0 relative w-full h-full">
              <PianoDiscoveryMap
                pianos={pianos}
                interactiveMode={true}
                onSelectPiano={() => {}}
                onAddNewPianoAtCoords={(lat, lng) => {
                  updateField("latitude", lat);
                  updateField("longitude", lng);
                  const geo = detectLocation(lat, lng);
                  if (!formState.locationName || formState.locationName === "Custom Location Pin" || formState.locationName === "Mapped coordinates point") {
                    updateField("locationName", geo.formatted || "Custom Location Pin");
                  }
                  setIsMapModalOpen(false);
                }}
                initialDraftCoords={
                  formState.latitude !== undefined && formState.longitude !== undefined
                    ? { lat: formState.latitude, lng: formState.longitude }
                    : null
                }
                hideSearchHeader={true}
                isFullScreen={true}
                onFullScreenChange={() => {}}
              />

              {/* High-Visibility Unmistakable Exit Button in Top Right */}
              <button
                type="button"
                onClick={() => setIsMapModalOpen(false)}
                className="absolute top-4 right-4 z-[1000000] px-4 py-2.5 bg-neutral-950/95 hover:bg-neutral-900 text-amber-400 hover:text-amber-300 border-2 border-amber-500/60 hover:border-amber-400 rounded-2xl shadow-2xl flex items-center gap-2 text-xs font-black transition-all hover:scale-105 active:scale-95 cursor-pointer uppercase tracking-wider backdrop-blur-md"
                title="Exit Coordinate Plotter"
              >
                <X className="w-5 h-5 stroke-[3]" />
                <span>Exit Plotter</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </form>
  );
}
