import test from "node:test";
import assert from "node:assert/strict";
import {
  initPharmacy,
  addDemoMedicines,
  processStock,
  available,
  payable,
  supplied,
  supplyVisitMedicines,
  status,
  clinicDay,
  value,
  charges,
} from "../lib/admin-pharmacy.ts";

const now = new Date("2026-12-29T12:00:00Z"),
  today = clinicDay(now);
function fixture() {
  const c = initPharmacy({
    seededAt: now.toISOString(),
    staff: [],
    doctor: { name: "Demo" },
    medicines: [],
    medicineCatalog: [],
    suppliers: [{ id: "S", status: "Active" }],
    notifications: [],
    activityLogs: [],
  });
  const p = c.pharmacy;
  const run = (task, data) => processStock(c, task, data, now);
  run("Medicine", {
    name: "Example",
    form: "Drops",
    potency: "30C",
    unit: "Bottle",
    price: "35",
    cost: "20",
    expiry: "Yes",
    qty: "100",
    date: "2030-01-01",
    no: "A",
    pack: "100",
  });
  const v = p.variants[0],
    b = p.lots[0],
    sku = v.sku;
  const rx = {
    id: "RX",
    patientId: "P",
    revision: 1,
    status: "Finalized",
    items: [
      {
        id: "I",
        medicineId: v.medicine,
        medicineName: "Example",
        formulation: v.form,
        strengthOrPotency: v.potency,
        quantity: "10",
      },
    ],
  };
  c.digitalPrescriptions = [rx];
  const order = (qty = "50", packs = "Units") =>
    run("Order", {
      sku0: sku,
      qty0: qty,
      cost0: "20",
      packs0: packs,
      supplier: "S",
      mode: "Order",
    });
  const receive = (qty = "50") =>
    run("Receive", {
      id: p.orders[0].id,
      sku,
      qty,
      no: "B",
      date: "2029-01-01",
    });
  const supply = (qty = "10", extra = {}) =>
    run("Supply", {
      id: "RX",
      revision: "1",
      item: "I",
      sku,
      [b.id]: qty,
      ...extra,
    });
  return {
    c,
    p,
    v,
    b,
    run,
    order,
    receive,
    supply,
    rx,
    stock: () => available(p, v, today),
  };
}
test("Opening stock, orders and duplicate receipts", () => {
  const { p, stock, order, receive } = fixture();
  assert.equal(stock(), 100);
  order();
  assert.equal(stock(), 100);
  receive();
  assert.equal(stock(), 150);
  assert.throws(() => receive());
  assert.equal(stock(), 150);
  assert.equal(payable(p, p.orders[0]), 100000);
});
test("Partial deliveries and pack conversion", () => {
  const { p, stock, order, receive } = fixture();
  order("100");
  receive("40");
  receive("30");
  assert.equal(stock(), 170);
  assert.equal(p.orders[0].lines[0].received, 70);
  order("2", "Packs");
  assert.equal(p.orders[0].lines[0].qty, 200);
});
test("Prescription and billing do not change stock, partial supply cannot overdraw", () => {
  const { p, c, supply, stock, b, rx } = fixture();
  c.billingInvoices = [
    {
      id: "INV",
      prescriptionId: "RX",
      items: [{ prescriptionItemId: "I", quantity: 10, unitPricePaise: 3500 }],
    },
  ];
  assert.equal(charges(c, "RX", "I").length, 1);
  assert.equal(stock(), 100);
  rx.status = "Draft";
  assert.throws(() => supply());
  rx.status = "Finalized";
  assert.throws(() => supply("11"));
  supply("6");
  supply("4");
  assert.throws(() => supply());
  assert.equal(stock(), 90);
  assert.equal(p.supplies.length, 2);
  c.billingRefunds = [{ amountPaise: 500 }];
  assert.equal(stock(), 90);
  const id = p.supplies[0].id;
  runReturn();
  function runReturn() {
    processStock(
      c,
      "Reverse",
      { id, lot: b.id, qty: "2", kind: "Patient return" },
      now,
    );
  }
  assert.equal(stock(), 90);
  assert.equal(supplied(p.supplies[0]), 2);
  assert.ok(p.lots.at(-1).held);
  assert.throws(() => supply("8"));
});
test("Expiry and quarantine block supply even if the alert is acknowledged", () => {
  const { b, v, stock, supply, run } = fixture();
  b.expiry = "2026-12-28";
  assert.equal(status(b, v, today), "Expired");
  assert.equal(stock(), 0);
  assert.throws(() => supply());
  b.expiry = "2030-01-01";
  run("Hold", { id: b.id });
  assert.equal(stock(), 0);
  assert.throws(() => supply());
  assert.equal(b.qty, 100);
});
test("No substitution and allocations across two batches", () => {
  const { v, run, order, receive, p, supply, b, stock } = fixture();
  run("Variant", {
    id: v.medicine,
    potency: "200C",
    unit: "Bottle",
    price: "12",
    qty: "25",
    date: "2030-01-01",
  });
  assert.throws(() => supply("5", { sku: p.variants[1].sku }));
  order();
  receive();
  supply("5", { [p.lots[2].id]: "5" });
  assert.equal(b.qty, 95);
  assert.equal(stock(), 140);
  assert.equal(p.lots[1].qty, 25);
});
test("Stock count draft, stale count, transfer and loss", () => {
  const { run, p, stock, b } = fixture();
  run("Count", { id: b.id, qty: "95" });
  assert.equal(stock(), 100);
  const id = p.counts[0].id;
  run("Reconcile", { id });
  assert.equal(stock(), 95);
  assert.throws(() => run("Reconcile", { id }));
  run("Count", { id: b.id, qty: "90" });
  run("Transfer", {
    id: b.id,
    qty: "30",
    location: "Cabinet A",
    note: "restock",
  });
  assert.equal(stock(), 95);
  assert.equal(b.qty, 65);
  assert.throws(() => run("Reconcile", { id: p.counts[0].id }));
  run("Adjust", { id: b.id, qty: "5", kind: "Damage", note: "damaged" });
  assert.equal(stock(), 90);
  assert.throws(() =>
    run("Adjust", { id: b.id, qty: "1000", kind: "Damage", note: "damaged" }),
  );
});
test("Returns, supplier credit, cash and duplicate credit", () => {
  const { p, c, order, receive, run, stock } = fixture();
  order("250");
  receive("250");
  const o = p.orders[0];
  assert.equal(payable(p, o), 500000);
  run("Payment", { id: o.id, amount: "2000", method: "Cash" });
  assert.equal(c.cashMovements.length, 1);
  assert.equal(payable(p, o), 300000);
  run("Return", { id: p.lots[1].id, qty: "10" });
  assert.equal(stock(), 340);
  assert.equal(payable(p, o), 300000);
  const input = { id: o.id, returnId: p.entries[0].id };
  run("Credit", input);
  assert.equal(payable(p, o), 280000);
  assert.throws(() => run("Credit", input));
});
test("Supply snapshots and cost survive catalogue changes and reload", () => {
  const { p, c, run, v, supply } = fixture();
  supply();
  run("Variant", {
    id: v.medicine,
    edit: v.sku,
    unit: v.unit,
    potency: v.potency,
    price: "120",
    cost: "22",
  });
  const restored = initPharmacy(JSON.parse(JSON.stringify(c)));
  assert.deepEqual(restored.pharmacy.supplies, p.supplies);
  assert.equal(p.supplies[0].price, 3500);
  assert.equal(p.lots[0].cost, 2000);
  assert.equal(value(10, 2000) + value(20, 2500), 70000);
});
test("Legacy ID collisions cannot supply a different prescription medicine", () => {
  const { c, v } = fixture();
  delete c.pharmacy;
  c.medicines = [
    {
      id: v.medicine,
      name: "Other",
      form: "Drops",
      potency: "30C",
      quantity: 8,
      expiryDate: "2030-01-01",
    },
  ];
  initPharmacy(c);
  initPharmacy(c);
  assert.equal(c.pharmacy.lots.length, 1);
  assert.equal(available(c.pharmacy, c.pharmacy.variants[0], today), 0);
});

test("Changing prescription state or placing a hold blocks handover", () => {
  const { run, supply, rx, stock } = fixture();
  run("Pause", { id: rx.id });
  assert.throws(() => supply());
  run("Pause", { id: rx.id });
  rx.revision++;
  assert.throws(() => supply());
  rx.revision--;
  rx.status = "Cancelled";
  assert.throws(() => supply());
  assert.equal(stock(), 100);
});

test("Explicit direct receipt, credit and supplier cash refund", () => {
  const { run, p, c, v, stock } = fixture();
  run("Order", {
    supplier: "S",
    mode: "Receive now",
    sku0: v.sku,
    qty0: "5",
    cost0: "5.05",
    no: "B2",
    date: "2031-01-01",
  });
  const o = p.orders[0];
  assert.equal(stock(), 105);
  assert.equal(payable(p, o), 2525);
  run("Payment", { id: o.id, amount: "25.25", method: "UPI" });
  run("Return", { id: p.lots.at(-1).id, qty: "2" });
  run("Credit", { id: o.id, returnId: p.entries[0].id });
  assert.equal(payable(p, o), -1010);
  run("Refund", { id: o.id, amount: "10.10", method: "Cash" });
  assert.equal(payable(p, o), 0);
  assert.equal(c.cashMovements[0].type, "other_cash_in");
  assert.equal(stock(), 103);
});

test("Closed days reject supplier cash entries", () => {
  const { c, order, receive, run, p } = fixture();
  order();
  receive();
  c.dailyClosings = [{ date: today, status: "Closed" }];
  assert.throws(() =>
    run("Payment", { id: p.orders[0].id, amount: "1", method: "Cash" }),
  );
  assert.equal(payable(p, p.orders[0]), 100000);
});

test("Expired, missing and ambiguous lot dates are excluded", () => {
  const { b, v, stock } = fixture();
  for (const date of ["", "2030-02-30", "2031-06", "unknown", "2026-12-28"]) {
    b.expiry = date;
    assert.equal(stock(), 0);
  }
  v.expiry = false;
  b.expiry = "";
  assert.equal(stock(), 100);
  assert.equal(clinicDay(new Date("2026-12-31T18:30Z")), "2027-01-01");
});

test("Retired products are excluded and prior sales can be corrected once", () => {
  const { run, b, p, v, stock, supply } = fixture();
  supply();
  run("Archive", { id: v.medicine });
  assert.equal(stock(), 0);
  run("Archive", { id: v.medicine });
  const reverse = {
    id: p.supplies[0].id,
    lot: b.id,
    qty: "10",
    kind: "Before handover",
  };
  run("Reverse", reverse);
  assert.equal(stock(), 100);
  assert.throws(() => run("Reverse", reverse));
});

test("CSV opening stock cannot be imported twice", () => {
  const { run, p } = fixture();
  const csv =
    "name,form,potency,unit,cost,price,qty,no,date\nSample,Demo,30C,Bottle,1,2,3,B,2030-01-01";
  run("Import", { csv });
  assert.throws(() => run("Import", { csv }));
  assert.equal(p.lots.length, 2);
  assert.equal(p.lots[1].qty, 3);
});

test("Two partial receipts allocate purchase charges without losing paise", () => {
  const { run, v, p, receive } = fixture();
  run("Order", {
    supplier: "S",
    sku0: v.sku,
    qty0: "3",
    cost0: "10",
    mode: "Order",
    fees: "1",
    discount: "2.50",
    tax: "0.15",
  });
  const o = p.orders[0];
  assert.equal(payable(p, o), 0);
  receive("1");
  assert.equal(payable(p, o), 955);
  receive("2");
  assert.equal(payable(p, o), 2865);
});

test("clinic stock-in and visit supply use available batches in expiry order", () => {
  const { c, p, v, rx, run, stock, b } = fixture();
  run("Stock in", { sku: v.sku, qty: "4", no: "EARLY", date: "2027-02-01" });
  run("Stock in", { sku: v.sku, qty: "2", no: "EARLY", date: "2027-02-01" });
  assert.equal(stock(), 106);
  assert.throws(() =>
    run("Stock in", { sku: v.sku, qty: "1", no: "EARLY", date: "2028-02-01" }),
  );
  assert.throws(() =>
    run("Stock in", { sku: v.sku, qty: "1", no: "OLD", date: "2021-02-01" }),
  );
  supplyVisitMedicines(c, rx.id, {}, now);
  assert.equal(stock(), 106);
  supplyVisitMedicines(c, rx.id, { I: v.sku }, now);
  assert.equal(stock(), 96);
  assert.equal(b.qty, 96);
  assert.equal(p.lots.find((row) => row.no === "EARLY").qty, 0);
  assert.throws(() => supplyVisitMedicines(c, rx.id, { I: v.sku }, now));
  assert.equal(stock(), 96);
});

test("demo medicines preserve manually entered stock and never refill on reload", () => {
  const {c,p,stock,run}=fixture();
  addDemoMedicines(c,now);
  assert.equal(stock(),100);
  const sample=c.medicineCatalog.find(m=>m.name==="Demo Alpha");
  const v=p.variants.find(v=>v.medicine===sample.id);
  const lot=p.lots.find(l=>l.sku===v.sku);
  run("Adjust",{id:lot.id,kind:"Decrease",qty:"5",note:"Test"});
  const restored=JSON.parse(JSON.stringify(c));
  addDemoMedicines(restored,now);
  assert.equal(restored.medicineCatalog.length,6);
  assert.equal(available(restored.pharmacy,v,today),55);
});
