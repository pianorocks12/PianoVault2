/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";

interface AutocompleteInputProps {
  label: React.ReactNode;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  suggestions: string[];
  validationError?: string;
  id?: string;
  type?: string;
}

export default function AutocompleteInput({
  label,
  value,
  onChange,
  placeholder = "",
  required = false,
  suggestions,
  validationError,
  id,
  type = "text"
}: AutocompleteInputProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [filteredSuggestions, setFilteredSuggestions] = useState<string[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  // Filter suggestions based on typed input
  useEffect(() => {
    if (!value.trim()) {
      setFilteredSuggestions([]);
      return;
    }

    const query = value.toLowerCase();
    const filtered = suggestions
      .filter((item) => {
        const itemLower = item.toLowerCase();
        return itemLower.includes(query) && itemLower !== query;
      })
      // Unique suggestions only
      .filter((val, index, self) => self.indexOf(val) === index);

    // Sort: words that start with the query should come first
    filtered.sort((a, b) => {
      const aStarts = a.toLowerCase().startsWith(query);
      const bStarts = b.toLowerCase().startsWith(query);
      if (aStarts && !bStarts) return -1;
      if (!aStarts && bStarts) return 1;
      // Maintain alphabetical order if both or neither start with the query
      return a.localeCompare(b);
    });

    // Limit to max 8 suggestions for clean layout
    const limited = filtered.slice(0, 8);

    setFilteredSuggestions(limited);
    setActiveIndex(-1);
  }, [value, suggestions]);

  // Click outside to close
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen || filteredSuggestions.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1 >= filteredSuggestions.length ? 0 : prev + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 < 0 ? filteredSuggestions.length - 1 : prev - 1));
    } else if (e.key === "Enter") {
      if (activeIndex >= 0 && activeIndex < filteredSuggestions.length) {
        e.preventDefault();
        selectSuggestion(filteredSuggestions[activeIndex]);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setIsOpen(false);
    }
  };

  const selectSuggestion = (suggestion: string) => {
    onChange(suggestion);
    setIsOpen(false);
    setActiveIndex(-1);
  };

  return (
    <div ref={containerRef} className="space-y-1.5 relative w-full" id={id}>
      <label className="text-xs font-semibold text-neutral-300 flex items-center justify-between">
        <span>
          {label} {required && <span className="text-red-500">*</span>}
        </span>
      </label>

      <div className="relative">
        <input
          type={type}
          required={required}
          placeholder={placeholder}
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          className={`w-full px-3 py-2 bg-neutral-900 border ${
            validationError ? "border-red-600" : "border-neutral-800 focus:border-amber-600"
          } rounded-lg text-sm text-neutral-100 placeholder-neutral-500 focus:outline-none transition-colors`}
        />

        {/* Dropdown Suggestions */}
        {isOpen && filteredSuggestions.length > 0 && (
          <div className="absolute z-50 left-0 right-0 mt-1 max-h-60 overflow-y-auto bg-neutral-950 border border-neutral-800 rounded-lg shadow-2xl divide-y divide-neutral-900/50">
            {filteredSuggestions.map((suggestion, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => selectSuggestion(suggestion)}
                  onMouseEnter={() => setActiveIndex(idx)}
                  className={`w-full text-left px-3 py-2 text-xs transition-colors cursor-pointer block truncate ${
                    isActive
                      ? "bg-amber-600 text-neutral-950 font-bold"
                      : "text-neutral-300 hover:bg-neutral-900"
                  }`}
                >
                  {suggestion}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {validationError && (
        <p className="text-[11px] text-red-500">{validationError}</p>
      )}
    </div>
  );
}
