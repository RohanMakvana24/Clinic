"use client";

import { Check, ChevronDown, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

export type SearchableSelectOption = {
  value: string;
  label: string;
  subtitle?: string;
};

type SearchableSelectProps = {
  id?: string;
  value: string;
  options: SearchableSelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyLabel?: string;
  invalid?: boolean;
  clearable?: boolean;
  disabled?: boolean;
};

export function SearchableSelect({
  id,
  value,
  options,
  onChange,
  placeholder = "Select an option",
  searchPlaceholder = "Search…",
  emptyLabel = "No matching options",
  invalid,
  clearable = true,
  disabled,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selected = options.find((opt) => opt.value === value) ?? null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.value.toLowerCase().includes(q) ||
        (opt.subtitle?.toLowerCase().includes(q) ?? false),
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => searchInputRef.current?.focus(), 20);
    const onMouseDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
        setQuery("");
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-invalid={invalid || undefined}
        onClick={() => {
          setOpen((prev) => !prev);
          setQuery("");
        }}
        className={`admin-input flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border bg-white px-3 text-left text-[13.5px] disabled:cursor-not-allowed disabled:bg-[#f6f8fa] disabled:text-[#6d7a7d] ${
          invalid ? "border-[#b42318]" : "border-[#cfd8d5]"
        }`}
      >
        <span
          className={`truncate ${selected ? "text-[#162123]" : "text-[#8a9799]"}`}
        >
          {selected ? selected.label : placeholder}
        </span>

        <span className="flex shrink-0 items-center gap-1">
          {clearable && selected && !disabled && (
            <span
              role="button"
              tabIndex={0}
              aria-label="Clear selection"
              onClick={(event) => {
                event.stopPropagation();
                onChange("");
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.stopPropagation();
                  onChange("");
                }
              }}
              className="grid size-5 place-items-center rounded text-[#7a878a] hover:bg-[#f2f5f4] hover:text-[#162123]"
            >
              <X className="size-3.5" strokeWidth={2} aria-hidden="true" />
            </span>
          )}
          <ChevronDown
            className={`size-4 text-[#6d7a7d] transition-transform duration-150 ${
              open ? "rotate-180" : ""
            }`}
            strokeWidth={1.9}
            aria-hidden="true"
          />
        </span>
      </button>

      {open && (
        <div
          id={`${id ?? "searchable-select"}-listbox`}
          role="listbox"
          className="admin-popover absolute left-0 right-0 top-[calc(100%+6px)] z-40 overflow-hidden rounded-xl border border-[#dce3e1] bg-white shadow-[0_18px_40px_-14px_rgb(2_59_41/0.22)]"
        >
          <div className="flex items-center gap-2 border-b border-[#eef1f3] px-3 py-2">
            <Search
              className="size-3.5 shrink-0 text-[#7a878a]"
              strokeWidth={1.9}
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={searchPlaceholder}
              className="min-w-0 flex-1 bg-transparent text-[13px] text-[#162123] placeholder:text-[#8a9799] focus:outline-none"
            />
          </div>

          <div className="admin-sidebar-scroll max-h-[220px] overflow-y-auto p-1.5">
            {filtered.length === 0 ? (
              <p className="px-3 py-4 text-center text-[12.5px] text-[#6d7a7d]">
                {emptyLabel}
              </p>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                      setQuery("");
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
                      isSelected
                        ? "bg-[#edf6f2] text-[#046c4b]"
                        : "text-[#162123] hover:bg-[#f5f7f8]"
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-medium">
                        {opt.label}
                      </span>
                      {opt.subtitle && (
                        <span className="block truncate text-[11.5px] text-[#647175]">
                          {opt.subtitle}
                        </span>
                      )}
                    </span>
                    {isSelected && (
                      <Check
                        className="size-4 shrink-0 text-[#046c4b]"
                        strokeWidth={2.2}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
