import type { ClinicStoreState as Clinic } from "./admin-types";
import type { MedicineCatalogEntry, RxLineItem } from "./admin-rx-types";

export type Variant = {
  id: string;
  medicine: string;
  sku: string;
  potency: string;
  form: string;
  maker: string;
  unit: string;
  pack: number;
  cost: number;
  price: number;
  min: number;
  target: number;
  barcode: string;
  expiry: boolean;
  active: boolean;
};
export type Lot = {
  id: string;
  sku: string;
  no: string;
  expiry: string;
  manufactured?: string;
  location: string;
  qty: number;
  cost: number;
  held: boolean;
  order: string;
};
type Movement = {
  id: string;
  at: string;
  kind: string;
  lot: string;
  sku: string;
  delta: number;
  before: number;
  after: number;
  ref: string;
  note: string;
  actor: string;
};
type Line = { sku: string; qty: number; cost: number; received: number };
export type Order = {
  id: string;
  supplier: string;
  date: string;
  invoice: string;
  expected?: string;
  terms?: string;
  discount?: number;
  tax?: number;
  fees?: number;
  note?: string;
  lines: Line[];
  closed: boolean;
  draft: boolean;
  attachment?: string;
};
type Entry = {
  id: string;
  order: string;
  at: string;
  kind: "Receipt" | "Return" | "Payment" | "Refund" | "Credit";
  amount: number;
  method: string;
  ref: string;
};
type PickLine = { lot: string; qty: number; returned: number };
export type Supply = {
  id: string;
  rx: string;
  revision: number;
  patient: string;
  item: string;
  sku: string;
  at: string;
  qty: number;
  limit: number;
  price: number;
  picks: PickLine[];
  instructions: string;
  description: string;
};
type Count = {
  id: string;
  lot: string;
  before: number;
  qty: number;
  note: string;
  version: number;
  done: boolean;
};
export type Pharmacy = {
  version: 1;
  revision: number;
  variants: Variant[];
  lots: Lot[];
  moves: Movement[];
  orders: Order[];
  entries: Entry[];
  supplies: Supply[];
  counts: Count[];
  holds: string[];
  locations: string[];
  days: number;
  location: string;
  read: string[];
  prices: { sku: string; at: string; price: number; cost: number }[];
};
export const clinicDay = (date = new Date()) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
export const money = (p: number) =>
  (p / 100).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
export const round = (q: number) => Math.round(q * 1000) / 1000;
export function check(ok: unknown, msg: string): asserts ok {
  if (!ok) throw Error(msg);
}
export function need<T>(
  list: T[],
  fn: (x: T) => boolean,
  msg = "Record no longer available",
) {
  const x = list.find(fn);
  check(x, msg);
  return x;
}
function positive(q: number) {
  check(
    Number.isFinite(q) && q > 0 && q <= 1e8 && round(q) === q,
    "Enter a positive quantity (up to three decimals)",
  );
  return q;
}
export function paise(value: string) {
  check(
    /^\d{1,9}(\.\d{1,2})?$/.test(value),
    "Enter a valid rupee amount with up to two decimals",
  );
  return Math.round(+value * 100);
}
function quantity(q: number, v: Variant) {
  positive(q);
  check(
    Number.isInteger(q) || /^(ml|g|kg|l|gram|litre)$/i.test(v.unit),
    "Use whole units for " + v.unit,
  );
  return q;
}
export const value = (qty: number, price: number) => Math.round(qty * price);
export const variant = (p: Pharmacy, sku: string) =>
  need(p.variants, (v) => v.sku === sku, "Unknown SKU");
export const batch = (p: Pharmacy, id: string) =>
  need(p.lots, (b) => b.id === id);
export function status(b: Lot, v: Variant, today: string) {
  if (!b.qty) return "Exhausted";
  if (b.expiry) {
    const expiry = /^\d{4}-\d{2}-\d{2}$/.test(b.expiry)
      ? Date.parse(b.expiry)
      : NaN;
    if (
      !Number.isFinite(expiry) ||
      new Date(expiry).toISOString().slice(0, 10) !== b.expiry
    )
      return "Review expiry";
    if (b.expiry < today) return "Expired";
  }
  if (b.held) return "Quarantined";
  if (!v.active) return "Inactive";
  if (!b.expiry && v.expiry) return "Review expiry";
  return "Available";
}
export function eligible(p: Pharmacy, v: Variant, today: string) {
  return p.lots
    .filter((b) => b.sku === v.sku && status(b, v, today) === "Available")
    .sort((a, b) => (a.expiry || "9999").localeCompare(b.expiry || "9999"));
}
export const available = (p: Pharmacy, v: Variant, today: string) =>
  round(eligible(p, v, today).reduce((a, b) => a + b.qty, 0));
export function alerts(p: Pharmacy, today: string) {
  const result: { key: string; sku: string; type: string; detail: string }[] =
    [];
  for (const v of p.variants.filter((v) => v.active)) {
    const n = available(p, v, today);
    if (n <= v.min)
      result.push({
        key: v.sku + "-" + n,
        sku: v.sku,
        type: n ? "Low stock" : "Out of stock",
        detail: n + " " + v.unit + " • target " + v.target,
      });
  }
  for (const b of p.lots.filter((b) => b.qty)) {
    const state = status(b, variant(p, b.sku), today);
    if (
      state === "Available" &&
      (!b.expiry ||
        Date.parse(b.expiry) - Date.parse(today) > p.days * 86400000)
    )
      continue;
    result.push({
      key: b.id + state,
      sku: b.sku,
      type: state === "Available" ? "Expiring soon" : state,
      detail: b.no + " • " + (b.expiry || "No expiry recorded"),
    });
  }
  return result;
}
export function matches(v: Variant, item: RxLineItem) {
  return (
    v.active &&
    !!item.medicineId &&
    v.medicine === item.medicineId &&
    v.potency === (item.strengthOrPotency || "") &&
    v.form === item.formulation &&
    (!item.quantityUnit ||
      item.quantityUnit.toLowerCase() === v.unit.toLowerCase())
  );
}
export const supplied = (s: Supply) =>
  round(s.qty - s.picks.reduce((n, a) => n + a.returned, 0));
export const totalSupplied = (p: Pharmacy, rx: string, item: string) =>
  round(
    p.supplies
      .filter((s) => s.rx === rx && s.item === item)
      .reduce((n, s) => n + supplied(s), 0),
  );
export function charges(c: Clinic, rx: string, item: string) {
  return (c.billingInvoices || [])
    .filter((i) => i.lifecycleStatus !== "Cancelled")
    .flatMap((i) =>
      i.items
        .filter(
          (x) =>
            x.prescriptionItemId === item &&
            (x.prescriptionId || i.prescriptionId) === rx,
        )
        .map((x) => ({ id: i.id, qty: x.quantity, price: x.unitPricePaise })),
    );
}
export const orderSubtotal = (o: Order) =>
  o.lines.reduce((a, l) => a + value(l.qty, l.cost), 0);
export const orderTotal = (o: Order) =>
  orderSubtotal(o) - (o.discount || 0) + (o.tax || 0) + (o.fees || 0);
// Allocate adjustments cumulatively so separate partial receipts reconcile to the paise.
function receivedValue(o: Order) {
  const base = orderSubtotal(o);
  return base
    ? Math.round(
        (o.lines.reduce((sum, l) => sum + value(l.received, l.cost), 0) /
          base) *
          orderTotal(o),
      )
    : 0;
}
export const payable = (p: Pharmacy, o: Order) =>
  p.entries
    .filter((e) => e.order === o.id)
    .reduce(
      (a, e) =>
        a +
        (e.kind === "Receipt" || e.kind === "Refund"
          ? e.amount
          : e.kind === "Return"
            ? 0
            : -e.amount),
      0,
    );
function move(
  p: Pharmacy,
  b: Lot,
  delta: number,
  kind: string,
  ref: string,
  note: string,
  at: string,
  actor: string,
) {
  const before = b.qty,
    after = round(before + delta);
  check(Number.isFinite(after) && after >= 0, "Insufficient stock");
  b.qty = after;
  p.moves.unshift({
    id: "MOV-" + (p.moves.length + 1),
    at,
    lot: b.id,
    sku: b.sku,
    delta,
    before,
    after,
    kind,
    note,
    ref,
    actor,
  });
}
export function initPharmacy(c: Clinic, fresh = false) {
  if (c.pharmacy) return c;
  const at = c.seededAt;
  const p: Pharmacy = {
    version: 1,
    revision: 0,
    variants: [],
    lots: [],
    moves: [],
    orders: [],
    entries: [],
    supplies: [],
    counts: [],
    holds: [],
    locations: ["Main pharmacy", "Cabinet A", "Doctor cabin"],
    days: 30,
    location: "Main pharmacy",
    read: [],
    prices: [],
  };
  const catalog = [...(c.medicineCatalog || [])];
  function add(
    m: MedicineCatalogEntry,
    potency: string,
    price: number,
    min: number,
    unit: string,
  ) {
    const sku = "SKU-" + String(p.variants.length + 1).padStart(4, "0");
    const v: Variant = {
      id: sku,
      sku,
      medicine: m.id,
      form: m.formulation,
      potency,
      maker: m.manufacturer || "",
      unit,
      price,
      min,
      cost: 0,
      pack: 1,
      target: min * 2,
      expiry: true,
      barcode: sku,
      active: !m.archived,
    };
    p.variants.push(v);
    return v;
  }
  for (const m of catalog)
    for (const pot of new Set(m.potencies.length ? m.potencies : [""]))
      add(m, pot, 0, 5, "Bottle");
  for (const old of c.medicines) {
    // Older demo seeds reuse prescription IDs for unrelated products.
    let m = catalog.find(
      (x) => x.name === old.name && x.formulation === old.form,
    );
    if (!m) {
      m = {
        id: catalog.some((x) => x.id === old.id) ? "LEG-" + old.id : old.id,
        name: old.name,
        category: "Homeopathy",
        formulation: old.form,
        potencies: [old.potency],
        isFavourite: false,
        archived: false,
        createdAt: at,
        updatedAt: at,
      };
      catalog.push(m);
    }
    const v =
      p.variants.find(
        (x) => x.medicine === m.id && x.potency === old.potency,
      ) ??
      add(
        m,
        old.potency,
        Math.round(old.unitPrice * 100),
        old.reorderLevel,
        old.packSize || "Pack",
      );
    const b = {
      id: "OPEN-" + old.id,
      sku: v.sku,
      no: old.batchNo,
      qty: 0,
      cost: 0,
      expiry: old.expiryDate,
      held: false,
      order: "",
      location: p.location,
    };
    p.lots.push(b);
    move(
      p,
      b,
      old.quantity,
      "Opening",
      old.id,
      "Legacy cost unknown",
      at,
      "Migration",
    );
  }
  if (fresh)
    for (const [i, v] of p.variants.entries()) {
      if (!catalog.find((m) => m.id === v.medicine)?.name.startsWith("Demo "))
        continue;
      v.cost = 2500;
      v.price = 4000;
      for (const days of [i === 0 ? -3 : 18, 365]) {
        const b = {
          id: "DEMO-" + i + "-" + days,
          sku: v.sku,
          no: "D" + (100 + i) + "-" + Math.abs(days),
          expiry: clinicDay(new Date(Date.now() + days * 86400000)),
          qty: 0,
          location: p.location,
          cost: v.cost,
          held: i === 1 && days === 18,
          order: "",
        };
        p.lots.push(b);
        move(
          p,
          b,
          days === 365 ? 18 : 3,
          "Opening",
          "Demo",
          "Fictional stock",
          c.seededAt,
          "Demo",
        );
      }
    }
  c.pharmacy = p;
  c.medicineCatalog = catalog;
  return c;
}
export type Fields = Record<string, string>;
export type Task =
  | "Medicine"
  | "Stock in"
  | "Variant"
  | "Supplier"
  | "Order"
  | "Receive"
  | "Cancel remainder"
  | "Payment"
  | "Refund"
  | "Return"
  | "Credit"
  | "Hold"
  | "Adjust"
  | "Count"
  | "Reconcile"
  | "Transfer"
  | "Supply"
  | "Reverse"
  | "Pause"
  | "Settings"
  | "Read"
  | "Archive"
  | "Favourite"
  | "Import";
export function processStock(
  c: Clinic,
  task: Task,
  f: Fields,
  now = new Date(),
  actor = c.staff[0]?.name || c.doctor.name,
) {
  const at = now.toISOString(),
    today = clinicDay(now);
  const p = c.pharmacy!;
  const catalog = c.medicineCatalog!;
  // Work on a detached store snapshot. Publish only once every validation has passed.
  const ref = "PH-" + String(++p.revision).padStart(5, "0");
  const beforeAlerts = new Set(alerts(p, today).map((a) => a.key));
  function change(b: Lot, q: number, kind: string, note = f.note || "") {
    move(p, b, q, kind, ref, note, at, actor);
  }
  function createLot(b: Omit<Lot, "id" | "qty">, qty: number, kind: string) {
    const lot = { ...b, id: "LOT-" + (p.lots.length + 1), qty: 0 };
    p.lots.push(lot);
    change(lot, qty, kind);
    return lot;
  }
  function addVariant(m: MedicineCatalogEntry, r: Fields) {
    const old = p.variants.find((v) => v.sku === r.edit);
    let nextNumber = p.variants.length + 1;
    let sku = old?.sku || r.sku;
    if (!sku)
      do {
        sku = "SKU-" + String(nextNumber++).padStart(4, "0");
      } while (p.variants.some((x) => x.sku === sku || x.barcode === sku));
    check(
      /^[a-zA-Z0-9_-]+$/.test(sku),
      "SKU must use letters, digits, hyphens or underscores",
    );
    const barcode = r.barcode || sku;
    check(/^[ -~]+$/.test(barcode), "Use a printable Code 128 reference");
    const min = +r.min || 0,
      target = +r.target || min * 2;
    const pack = positive(+(r.pack || 1)),
      price = paise(r.price || "0"),
      cost = paise(r.cost || "0");
    const potency = r.potency || "",
      form = r.form || m.formulation,
      maker = r.maker || m.manufacturer || "",
      unit = r.unit || "Bottle";
    check(min >= 0 && target >= min, "Check minimum and target");
    check(
      !p.variants.some(
        (v) =>
          v !== old &&
          ([v.sku, v.barcode].some((x) => x === sku || x === barcode) ||
            (v.medicine === m.id &&
              v.potency === potency &&
              v.form === form &&
              v.maker === maker &&
              v.unit === unit &&
              v.pack === pack)),
      ),
      "Duplicate variant, SKU or barcode",
    );
    const next = {
      id: sku,
      medicine: m.id,
      sku,
      barcode,
      form,
      maker,
      unit,
      pack,
      price,
      cost,
      min,
      target,
      potency,
      expiry: r.expiry !== "No",
      active: !m.archived,
    };
    if (old) {
      check(
        old.medicine === m.id &&
          old.unit === unit &&
          old.form === form &&
          old.potency === potency,
        "Create a new variant to change units, form or potency",
      );
      Object.assign(old, next);
    } else p.variants.push(next);
    if (potency && !m.potencies.includes(potency)) m.potencies.push(potency);
    p.prices.unshift({ sku, price, cost, at });
    if (+r.qty) {
      check(!old, "Use a stock adjustment");
      createLot(
        {
          sku,
          no: r.no || ref,
          expiry: r.date || "",
          cost,
          location: p.location,
          held: false,
          order: "",
        },
        quantity(+r.qty, next),
        "Opening",
      );
    }
  }
  function addMedicine(r: Fields) {
    check(r.name && r.form, "Name and formulation required");
    const old = catalog.find((m) => m.id === r.id);
    check(
      !catalog.some(
        (m) =>
          m !== old &&
          m.name.toLowerCase() === r.name.toLowerCase() &&
          m.formulation === r.form,
      ),
      "Medicine already exists. Add a variant instead.",
    );
    const next: MedicineCatalogEntry = {
      id: old?.id || "MED-" + ref + "-" + catalog.length,
      name: r.name,
      category: (r.category || "Other") as MedicineCatalogEntry["category"],
      formulation: r.form,
      shortName: r.short,
      manufacturer: r.maker,
      description: r.note,
      isFavourite: false,
      archived: false,
      potencies: [],
      createdAt: at,
      updatedAt: at,
    };
    if (old)
      Object.assign(old, {
        name: r.name,
        shortName: r.short,
        description: r.note,
        updatedAt: at,
      });
    else {
      catalog.push(next);
      addVariant(next, r);
    }
  }
  switch (task) {
    case "Medicine":
      addMedicine(f);
      break;
    case "Import": {
      const lines = f.csv.trim().split(/\r?\n/);
      check(
        lines.shift() === "name,form,potency,unit,cost,price,qty,no,date",
        "Use the sample CSV header",
      );
      for (const row of lines) {
        const [name, form, potency, unit, cost, price, qty, no, date] = row
          .split(",")
          .map((x) => x.trim());
        check(
          row.split(",").length === 9 &&
            (!date ||
              (/^\d{4}-\d\d-\d\d$/.test(date) &&
                Number.isFinite(Date.parse(date)))) &&
            +qty >= 0,
          "Check CSV values",
        );
        addMedicine({ name, form, potency, unit, cost, price, qty, no, date });
      }
      break;
    }
    case "Stock in": {
      const v = variant(p, f.sku);
      check(v.active, "Choose an active medicine");
      const qty = quantity(+f.qty, v);
      const no = f.no || ref;
      const existing = p.lots.find(
        (b) => b.sku === v.sku && b.no === no && b.location === p.location,
      );
      if (existing) {
        check(
          existing.expiry === (f.date || "") &&
            status({ ...existing, qty }, v, today) === "Available",
          "Check the batch expiry and hold status",
        );
        change(existing, qty, "Stock in");
      } else {
        const lot = createLot(
          {
            sku: v.sku,
            no,
            expiry: f.date || "",
            cost: v.cost,
            location: p.location,
            held: false,
            order: "",
          },
          qty,
          "Stock in",
        );
        check(
          status(lot, v, today) === "Available",
          "Use a valid, unexpired batch",
        );
      }
      break;
    }
    case "Variant":
      addVariant(
        need(catalog, (m) => m.id === f.id),
        f,
      );
      break;
    case "Archive":
    case "Favourite": {
      const m = need(catalog, (m) => m.id === f.id);
      if (task === "Favourite") m.isFavourite = !m.isFavourite;
      else {
        m.archived = !m.archived;
        for (const v of p.variants)
          if (v.medicine === m.id) v.active = !m.archived;
      }
      break;
    }
    case "Supplier": {
      const old = c.suppliers.find((s) => s.id === f.id);
      check(
        !c.suppliers.some(
          (s) => s !== old && s.name.toLowerCase() === f.name.toLowerCase(),
        ),
        "Duplicate supplier",
      );
      const s = {
        name: f.name,
        address: f.address,
        gst: f.gst,
        notes: f.note,
        phone: f.phone,
        contactPerson: f.person,
        email: f.email,
        city: f.city,
        paymentTerms: f.terms,
        status:
          f.status === "Inactive" ? ("Inactive" as const) : ("Active" as const),
      };
      if (old) Object.assign(old, s);
      else c.suppliers.push({ ...s, id: "SUP-" + ref });
      break;
    }
    case "Order": {
      need(c.suppliers, (s) => s.id === f.supplier && s.status === "Active");
      const lines = Object.keys(f)
        .filter((k) => k.startsWith("sku") && f[k])
        .map((k) => {
          const i = k.slice(3),
            v = variant(p, f[k]);
          const qty = quantity(
            positive(+f["qty" + i]) * (f["packs" + i] === "Packs" ? v.pack : 1),
            v,
          );
          const cost = paise(f["cost" + i]);
          check(Number.isSafeInteger(value(qty, cost)), "Order too large");
          return { sku: v.sku, qty, cost, received: 0 };
        });
      check(
        lines.length && new Set(lines.map((l) => l.sku)).size === lines.length,
        "Use each SKU once",
      );
      const old = p.orders.find((o) => o.id === f.id);
      check(!old || (old.draft && !old.closed), "Order already confirmed");
      check(
        !f.invoice ||
          !p.orders.some(
            (o) =>
              o !== old && o.supplier === f.supplier && o.invoice === f.invoice,
          ),
        "Supplier invoice already recorded",
      );
      const order = {
        id: old?.id || "PO-" + ref,
        supplier: f.supplier,
        date: f.dateOrdered || today,
        expected: f.expected,
        terms: f.terms,
        discount: paise(f.discount || "0"),
        tax: paise(f.tax || "0"),
        fees: paise(f.fees || "0"),
        note: f.note,
        invoice: f.invoice,
        lines,
        closed: false,
        draft: f.mode === "Draft",
        attachment: f.attachment,
      };
      check(
        order.discount <= orderSubtotal(order) &&
          Number.isSafeInteger(orderTotal(order)),
        "Check purchase discount and total",
      );
      check(
        orderSubtotal(order) > 0 || !orderTotal(order),
        "Charges require a non-zero item subtotal",
      );
      check(
        !order.expected || order.expected >= order.date,
        "Delivery cannot precede the order date",
      );
      if (old) Object.assign(old, order);
      else p.orders.unshift(order);
      if (f.mode === "Receive now") {
        check(
          lines.length === 1,
          "Use separate receipts for multi-line purchases",
        );
        processStock(
          c,
          "Receive",
          {
            id: order.id,
            sku: lines[0].sku,
            qty: String(lines[0].qty),
            no: f.no,
            date: f.date,
            location: p.location,
          },
          now,
        );
      }
      break;
    }
    case "Cancel remainder": {
      const o = need(p.orders, (o) => o.id === f.id && !o.closed);
      o.closed = true;
      break;
    }
    case "Receive":
    case "Return":
    case "Credit":
    case "Payment":
    case "Refund": {
      const b = task === "Return" ? batch(p, f.id) : undefined;
      const o = need(p.orders, (o) => o.id === (b?.order || f.id) && !o.draft);
      let amount = 0;
      if (task === "Receive") {
        const l = need(o.lines, (l) => l.sku === f.sku),
          v = variant(p, l.sku);
        const q = quantity(+f.qty, v);
        check(
          !o.closed && round(l.received + q) <= l.qty,
          "Quantity exceeds remaining order",
        );
        check(
          f.no && (!v.expiry || f.date),
          "Batch and required expiry missing",
        );
        check(
          !f.manufactured || !f.date || f.manufactured <= f.date,
          "Invalid manufacturing date",
        );
        const previous = receivedValue(o);
        l.received = round(l.received + q);
        amount = receivedValue(o) - previous;
        createLot(
          {
            sku: v.sku,
            no: f.no,
            manufactured: f.manufactured,
            expiry: f.date || "",
            cost: l.cost,
            held: f.hold === "Yes",
            location: f.location || p.location,
            order: o.id,
          },
          q,
          "Receipt",
        );
      } else if (b) {
        const q = quantity(+f.qty, variant(p, b.sku));
        amount = value(q, b.cost);
        change(b, -q, "Return");
      } else if (task === "Credit") {
        amount = need(
          p.entries,
          (e) => e.id === f.returnId && e.order === o.id && e.kind === "Return",
        ).amount;
        check(
          !p.entries.some((e) => e.kind === "Credit" && e.ref === f.returnId),
          "Already credited",
        );
      } else {
        amount = paise(f.amount);
        check(
          amount > 0 &&
            amount <= (task === "Payment" ? payable(p, o) : -payable(p, o)),
          "Exceeds outstanding or credit",
        );
        if (f.method === "Cash") {
          check(
            !c.dailyClosings?.some(
              (x) => x.date === today && x.status === "Closed",
            ),
            "Reopen the closed cash day first",
          );
          const time = new Intl.DateTimeFormat("en-GB", {
            timeZone: "Asia/Kolkata",
            hour: "2-digit",
            minute: "2-digit",
          }).format(now);
          (c.cashMovements ??= []).unshift({
            id: ref,
            date: today,
            time,
            type: task === "Payment" ? "cash_expense" : "other_cash_in",
            amountPaise: amount,
            description: "Supplier " + task + " " + o.id,
            recordedBy: actor,
            createdAt: at,
          });
        }
      }
      if (task === "Credit" && f.credit) {
        amount = paise(f.credit);
        check(amount > 0, "Enter the approved credit");
      }
      if (task === "Credit") {
        const credits = p.entries
          .filter((e) => e.order === o.id && e.kind === "Credit")
          .reduce((n, e) => n + e.amount, 0);
        check(
          credits + amount <= receivedValue(o),
          "Credit exceeds received value. Check supplier credit amount.",
        );
      }
      p.entries.unshift({
        id: ref,
        order: o.id,
        kind: task === "Receive" ? "Receipt" : task,
        at,
        amount,
        method: f.method || "",
        ref: f.returnId || f.note || "",
      });
      break;
    }
    case "Count": {
      const b = batch(p, f.id);
      check(+f.qty >= 0, "Invalid count");
      if (+f.qty) quantity(+f.qty, variant(p, b.sku));
      p.counts.unshift({
        id: ref,
        lot: b.id,
        before: b.qty,
        qty: +f.qty,
        note: f.note,
        version: p.moves.length,
        done: false,
      });
      break;
    }
    case "Reconcile": {
      const count = need(p.counts, (x) => x.id === f.id && !x.done),
        b = batch(p, count.lot);
      check(
        !p.moves
          .slice(0, p.moves.length - count.version)
          .some((x) => x.lot === b.id),
        "Stock changed. Count again.",
      );
      change(b, round(count.qty - b.qty), "Count correction", count.note);
      count.done = true;
      break;
    }
    case "Hold":
    case "Adjust":
    case "Transfer": {
      const b = batch(p, f.id);
      if (task === "Hold") {
        b.held = !b.held;
        change(b, 0, b.held ? "Quarantine" : "Release");
        break;
      }
      const q = quantity(+f.qty, variant(p, b.sku));
      check(f.note, "Enter a reason");
      if (task === "Transfer") {
        check(
          b.location !== f.location && p.locations.includes(f.location),
          "Select another location",
        );
        change(b, -q, "Transfer out");
        createLot({ ...b, location: f.location }, q, "Transfer in");
      } else change(b, f.kind === "Increase" ? q : -q, f.kind);
      break;
    }
    case "Pause":
      p.holds = p.holds.includes(f.id)
        ? p.holds.filter((x) => x !== f.id)
        : [...p.holds, f.id];
      break;
    case "Supply": {
      const rx = need(
        c.digitalPrescriptions || [],
        (r) =>
          r.id === f.id &&
          ["Finalized", "Revised"].includes(r.status) &&
          r.revision === +f.revision,
        "Review the current finalized prescription",
      );
      check(!p.holds.includes(rx.id), "Prescription on hold");
      const item = need(rx.items, (i) => i.id === f.item);
      const v = variant(p, f.sku);
      check(
        matches(v, item) &&
          catalog.some(
            (m) =>
              m.id === v.medicine &&
              !m.archived &&
              m.name === item.medicineName,
          ),
        "Review exact medicine, formulation, potency and unit",
      );
      const prior = p.supplies.find(
        (s) => s.rx === rx.id && s.item === item.id,
      );
      check(
        !prior || prior.sku === v.sku,
        "Review the previously supplied variant before switching products",
      );
      const limit = quantity(+(item.quantity || prior?.limit || f.limit), v);
      check(
        !p.lots.some(
          (b) =>
            +f[b.id] > 0 &&
            (b.sku !== v.sku || status(b, v, today) !== "Available"),
        ),
        "A selected batch is unavailable. Review again.",
      );
      const picks = eligible(p, v, today)
        .filter((b) => +f[b.id] > 0)
        .map((b) => {
          const qty = quantity(+f[b.id], v);
          check(qty <= b.qty, "Insufficient stock");
          return { lot: b.id, qty, returned: 0 };
        });
      const qty = round(picks.reduce((n, b) => n + b.qty, 0));
      check(
        qty > 0 && round(totalSupplied(p, rx.id, item.id) + qty) <= limit,
        "Check available stock and remaining prescription quantity",
      );
      for (const a of picks)
        change(batch(p, a.lot), -a.qty, "Dispensing", rx.id);
      p.supplies.unshift({
        id: ref,
        rx: rx.id,
        patient: rx.patientId,
        item: item.id,
        revision: rx.revision,
        sku: v.sku,
        qty,
        limit,
        picks,
        at,
        price: v.price,
        description: [
          item.medicineName,
          item.strengthOrPotency,
          item.formulation,
        ]
          .filter(Boolean)
          .join(" · "),
        instructions: item.customInstructions || "",
      });
      break;
    }
    case "Reverse": {
      const s = need(p.supplies, (s) => s.id === f.id),
        a = need(s.picks, (a) => a.lot === f.lot),
        b = batch(p, a.lot);
      const q = quantity(+f.qty, variant(p, s.sku));
      check(round(a.returned + q) <= a.qty, "Exceeds remaining supply");
      a.returned = round(a.returned + q);
      if (f.kind === "Before handover") change(b, q, "Reversal");
      else createLot({ ...b, held: true }, q, "Patient return");
      break;
    }
    case "Settings": {
      check(
        Number.isInteger(+f.days) && +f.days >= 0,
        "Invalid warning period",
      );
      p.days = +f.days;
      if (f.newLocation && !p.locations.includes(f.newLocation))
        p.locations.push(f.newLocation);
      p.location = f.location;
      break;
    }
    case "Read":
      p.read.push(f.id);
      break;
  }
  const current = alerts(p, today);
  p.read = p.read.filter((k) => current.some((a) => a.key === k));
  const newAlert = current.filter((a) => !beforeAlerts.has(a.key));
  if (newAlert.length)
    c.notifications.unshift({
      id: ref,
      category: "pharmacy",
      unread: true,
      title: "Stock review • " + newAlert.length,
      description: newAlert[0].sku + " · " + newAlert[0].type,
      href: "/admin/inventory/alerts",
      createdAt: at,
    });
  c.activityLogs.unshift({
    id: ref,
    actor,
    action: task,
    entityType: "Pharmacy",
    entityId: f.id || ref,
    details: [ref, f.sku, f.note].filter(Boolean).join(" · "),
    createdAt: at,
  });
  return ref;
}

// Install once so refreshing the clinic never replenishes dispensed stock.
export function addDemoMedicines(c: Clinic, now = new Date()) {
  if (c.demoMedicinesAdded) return;
  const expiry = new Date(now);
  expiry.setFullYear(expiry.getFullYear() + 2);
  const examples = [
    ["Demo Alpha", "Tablet", "A1", "Tablet", "60", "5"],
    ["Demo Beta", "Drops", "B2", "Bottle", "12", "55"],
    ["Demo Gamma", "Syrup", "C3", "Bottle", "8", "75"],
    ["Demo Delta", "Ointment", "D4", "Tube", "3", "40"],
    ["Demo Epsilon", "Capsule", "E5", "Capsule", "40", "8"],
  ];
  for (const [name, form, potency, unit, qty, price] of examples) {
    if (c.medicineCatalog?.some(m => m.name.toLowerCase() === name.toLowerCase())) continue;
    processStock(c, "Medicine", {
      name, form, potency, unit, qty, price, min: "5", cost: "0",
      no: "DEMO-" + potency, date: clinicDay(expiry),
      note: "Fictional stock for testing only",
    }, now, "Demo setup");
  }
  c.demoMedicinesAdded = true;
}

// Supply only quantities explicitly handed over during the visit, earliest expiry first.
export function supplyVisitMedicines(
  c: Clinic,
  rxId: string,
  selections: Record<string, string>,
  now = new Date(),
  actor = c.doctor.name,
) {
  const p = c.pharmacy!;
  const rx = need(
    c.digitalPrescriptions ?? [],
    (r) => r.id === rxId,
    "Prescription not found",
  );
  for (const item of rx.items) {
    const sku = selections[item.id];
    if (!sku || !item.quantity) continue;
    const v = variant(p, sku);
    let left = quantity(Number(item.quantity), v);
    const picks: Fields = {};
    for (const lot of eligible(p, v, clinicDay(now))) {
      const take = Math.min(left, lot.qty);
      picks[lot.id] = String(take);
      left = round(left - take);
      if (!left) break;
    }
    check(
      !left,
      "Insufficient stock for " + item.medicineName + ". Review Give qty.",
    );
    processStock(
      c,
      "Supply",
      {
        id: rx.id,
        item: item.id,
        revision: String(rx.revision),
        sku,
        ...picks,
      },
      now,
      actor,
    );
  }
}
