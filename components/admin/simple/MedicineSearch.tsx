import { useState, useId } from "react";
import type { ClinicStoreState as Store } from "@/lib/admin-types";
import type { RxLineItem } from "@/lib/admin-rx-types";
import { money } from "@/lib/admin-pharmacy";
import type { medicineList } from "./Medicines";

type Option = ReturnType<typeof medicineList>[number];
export function MedicineSearch({
  s,
  options,
  item,
  index,
  choose,
  edit,
}: {
  s: Store;
  options: Option[];
  item: RxLineItem;
  index: number;
  choose: (o: Option) => void;
  edit: (name: string) => void;
}) {
  const [open, show] = useState(false);
  const [cursor, move] = useState(-1);
  const id = useId();
  const query = item.medicineName.toLowerCase().trim();
  const results = options
    .filter((o) => query.split(/\s+/).every((word) => o.search.includes(word)))
    .slice(0, 12);
  const names = new Set<string>();
  if (open && query && results.length < 12) {
    const add = (name: string) => {
      if (
        name.toLowerCase().includes(query) &&
        !options.some((o) => o.m.name.toLowerCase() === name.toLowerCase())
      )
        names.add(name);
    };
    for (const saved of s.savedMedicineEntries ?? [])
      add(saved.itemTemplate.medicineName);
    for (const rx of s.digitalPrescriptions ?? []) {
      if (names.size >= 8) break;
      for (const line of rx.items) if (!line.medicineId) add(line.medicineName);
    }
  }
  const choices = [
    ...results.map((o) => ({
      key: o.v?.sku ?? o.m.id,
      text: [o.m.name, o.v?.potency, o.m.formulation, o.v?.maker]
        .filter(Boolean)
        .join(" · "),
      stock: o.v
        ? o.qty + " " + o.v.unit + " · " + money(o.v.price)
        : "Catalog",
      select: () => choose(o),
    })),
    ...Array.from(names)
      .slice(0, 8)
      .map((name) => ({
        key: "name-" + name,
        text: name,
        stock: "Previous entry",
        select: () => edit(name),
      })),
  ];
  function select(n: number) {
    choices[n]?.select();
    show(false);
    move(-1);
  }
  return (
    <div className="visit-search">
      <label htmlFor={id}>Medicine {index + 1}</label>
      <input
        role="combobox"
        aria-expanded={open && !!choices.length}
        aria-autocomplete="list"
        aria-controls={id + "-list"}
        aria-activedescendant={
          open && choices[cursor] ? id + "-" + cursor : undefined
        }
        id={id}
        placeholder="Search medicine"
        autoComplete="off"
        value={item.medicineName}
        onFocus={() => {
          show(true);
          move(-1);
        }}
        onClick={() => show(true)}
        onBlur={() => show(false)}
        onChange={(e) => {
          edit(e.target.value);
          show(true);
          move(-1);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            show(false);
            return;
          }
          if (e.key === "Enter") {
            e.preventDefault();
            if (open && choices[cursor]) select(cursor);
            else show(false);
            return;
          }
          if (
            (e.key === "ArrowDown" || e.key === "ArrowUp") &&
            choices.length
          ) {
            e.preventDefault();
            show(true);
            const next =
              e.key === "ArrowDown"
                ? (cursor + 1) % choices.length
                : cursor <= 0
                  ? choices.length - 1
                  : cursor - 1;
            move(next);
            document
              .getElementById(id + "-" + next)
              ?.scrollIntoView({ block: "nearest" });
          }
        }}
      />
      {open && !!choices.length && (
        <div role="listbox" id={id + "-list"} aria-label="Matching medicines">
          {choices.map((o, n) => (
            <div
              role="option"
              aria-selected={cursor === n}
              key={o.key}
              id={id + "-" + n}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => select(n)}
            >
              <b>{o.text}</b>
              <small>{o.stock}</small>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
