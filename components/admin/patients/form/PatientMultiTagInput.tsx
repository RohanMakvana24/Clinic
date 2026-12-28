"use client";

import { Plus, Search, X } from "lucide-react";
import { useMemo, useState } from "react";

type PatientMultiTagInputProps = {
  id?: string;
  label: string;
  placeholder: string;
  presets: string[];
  value: string[];
  onChange: (next: string[]) => void;
  tone?: "emerald" | "amber";
  hint?: string;
};

export function PatientMultiTagInput({
  id,
  label,
  placeholder,
  presets,
  value,
  onChange,
  tone = "emerald",
  hint,
}: PatientMultiTagInputProps) {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);

  const selectedLower = useMemo(
    () => new Set(value.map((item) => item.trim().toLowerCase())),
    [value],
  );

  const filteredPresets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return presets.filter(
      (preset) =>
        !selectedLower.has(preset.toLowerCase()) &&
        (!q || preset.toLowerCase().includes(q)),
    );
  }, [presets, query, selectedLower]);

  const addTag = (raw: string) => {
    const cleaned = raw.trim();
    if (!cleaned) return;
    if (selectedLower.has(cleaned.toLowerCase())) {
      setQuery("");
      return;
    }
    onChange([...value, cleaned]);
    setQuery("");
  };

  const removeTag = (tag: string) => {
    onChange(value.filter((item) => item !== tag));
  };

  const chipTone =
    tone === "amber"
      ? "border-[#f5d08a] bg-[#fffbeb] text-[#92400e]"
      : "border-[#cde3d9] bg-[#edf6f2] text-[#046c4b]";

  const canAddCustom =
    query.trim().length > 0 && !selectedLower.has(query.trim().toLowerCase());

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="text-[13px] font-medium text-[#162123]"
        >
          {label}
        </label>
        {value.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="cursor-pointer text-[11.5px] font-medium text-[#647175] hover:text-[#b42318]"
          >
            Clear all
          </button>
        )}
      </div>

      {/* Selected tags */}
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((tag) => (
            <span
              key={tag}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[12px] font-medium ${chipTone}`}
            >
              <span>{tag}</span>
              <button
                type="button"
                aria-label={`Remove ${tag}`}
                onClick={() => removeTag(tag)}
                className="cursor-pointer opacity-70 transition-opacity hover:opacity-100"
              >
                <X className="size-3" strokeWidth={2.2} aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Search + custom entry input */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-[#7a878a]"
            strokeWidth={1.9}
            aria-hidden="true"
          />
          <input
            id={id}
            type="text"
            value={query}
            onFocus={() => setFocused(true)}
            onBlur={() => window.setTimeout(() => setFocused(false), 120)}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (canAddCustom) addTag(query);
              }
            }}
            placeholder={placeholder}
            className="admin-input h-9 w-full rounded-lg border border-[#cfd8d5] bg-white pl-8 pr-3 text-[13px] text-[#162123] placeholder:text-[#8a9799]"
          />
        </div>
        <button
          type="button"
          disabled={!canAddCustom}
          onClick={() => addTag(query)}
          className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#d5dcdf] bg-white px-3 text-[12.5px] font-medium text-[#2c383b] transition-colors hover:border-[#046c4b]/50 hover:bg-[#edf6f2] hover:text-[#046c4b] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Plus className="size-3.5" strokeWidth={2} aria-hidden="true" />
          <span>Add</span>
        </button>
      </div>

      {/* Quick suggestions */}
      {(focused || filteredPresets.length > 0) && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {filteredPresets.slice(0, 10).map((preset) => (
            <button
              key={preset}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => addTag(preset)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#e3e8e6] bg-[#fafbfb] px-2 py-0.5 text-[11.5px] font-medium text-[#475458] transition-colors hover:border-[#046c4b]/40 hover:bg-[#edf6f2] hover:text-[#046c4b]"
            >
              <Plus className="size-3 opacity-70" strokeWidth={2} aria-hidden="true" />
              <span>{preset}</span>
            </button>
          ))}
        </div>
      )}

      {hint && <p className="text-[11.5px] text-[#6d7a7d]">{hint}</p>}
    </div>
  );
}
