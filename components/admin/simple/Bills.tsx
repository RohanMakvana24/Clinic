import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ClinicStoreState as Store, Patient } from "@/lib/admin-types";
import type {
  BillingInvoice,
  BillingPaymentMethod,
  BillingPayment,
} from "@/lib/admin-billing-types";
import { clinicActions } from "@/lib/admin-store";
import { clinicDay, money, paise } from "@/lib/admin-pharmacy";
import { useAdminActions } from "../actions/AdminActionsProvider";
import { Dialog, Paper } from "../pharmacy/Controls";
import { PrintableReceiptSheet } from "../billing/FinancialPrintSheets";
import { DEFAULT_BILLING_PREFERENCES } from "@/lib/admin-billing";

export function issueFee(
  patientId: string,
  amount: number,
  name: string,
  links: Partial<
    Pick<
      BillingInvoice,
      "appointmentId" | "visitId" | "caseId" | "prescriptionId"
    >
  > = {},
) {
  if (!amount || !name.trim())
    throw Error("Add a charge and an amount above zero.");
  const res = clinicActions.saveBillingInvoice({
    ...links,
    patientId,
    date: clinicDay(),
    lifecycle: "Issued",
    category: "Consultation",
    applyRoundOff: false,
    items: [
      {
        id: crypto.randomUUID(),
        sortOrder: 0,
        sourceType: "custom",
        name: name.trim(),
        category: "General Consultation",
        description: "",
        quantity: 1,
        unitPricePaise: amount,
      },
    ],
  });
  if (!res.ok) throw Error(res.error);
  return res.invoice;
}
export function NewBill({
  patients,
  initial,
  close,
}: {
  patients: Patient[];
  initial: string;
  close: () => void;
}) {
  const { notify } = useAdminActions();
  const router = useRouter();
  const [error, fail] = useState("");
  return (
    <Dialog title="Create bill" close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          try {
            const bill = issueFee(
              String(data.get("patient")),
              paise(String(data.get("fee"))),
              String(data.get("name")),
            );
            notify(bill.invoiceNumber + " saved. Collect payment in Billing.");
            close();
            router.push("/admin/billing");
          } catch (err) {
            fail((err as Error).message);
          }
        }}
      >
        <div className="ph-fields">
          <label className="col-span-full">
            Patient
            <select required name="patient" defaultValue={initial}>
              <option value="">Choose patient</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.id}
                </option>
              ))}
            </select>
          </label>
          <label>
            Charge
            <input name="name" required defaultValue="Consultation" />
          </label>
          <label>
            Amount (₹)
            <input name="fee" type="number" min="0.01" step=".01" required />
          </label>
        </div>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button className="primary">Save bill</button>
        </footer>
      </form>
    </Dialog>
  );
}
export function Bills({ state: s }: { state: Store }) {
  const [query, search] = useState(""),
    [view, set] = useState("Due"),
    [target, select] = useState<BillingInvoice>(),
    [receipt, print] = useState<BillingPayment>(),
    [error, fail] = useState("");
  const rows = (s.billingInvoices ?? []).filter(
    (i) =>
      !["Draft", "Cancelled"].includes(i.lifecycleStatus) &&
      (view === "Due"
        ? i.balanceDuePaise > 0
        : view === "Today"
          ? i.date === clinicDay()
          : true) &&
      [i.patientName, i.invoiceNumber, i.patientId]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const prefs = s.billingPreferences ?? DEFAULT_BILLING_PREFERENCES;
  return (
    <section>
      <header>
        <div className="ph-actions">
          {["Due", "Today", "All"].map((k) => (
            <button
              key={k}
              className={k === view ? "primary" : ""}
              onClick={() => set(k)}
            >
              {k}
            </button>
          ))}
        </div>
        <input
          placeholder="Patient or invoice"
          aria-label="Find bill"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </header>
      {rows.map((i) => (
        <div className="daily-row" key={i.id}>
          <div>
            <b>{i.patientName}</b>
            <small>
              {i.invoiceNumber} · {i.date} · Total{" "}
              {money(i.netInvoiceValuePaise)}
            </small>
          </div>
          <div className="ph-actions">
            {(s.billingPayments ?? [])
              .filter(
                (p) =>
                  p.status === "Successful" &&
                  p.allocations.some((a) => a.invoiceId === i.id),
              )
              .map((p) => (
                <button key={p.id} onClick={() => print(p)}>
                  Receipt · {money(p.amountPaise)}
                </button>
              ))}
            {i.balanceDuePaise > 0 ? (
              <button
                className="primary"
                onClick={() => {
                  select(i);
                  fail("");
                }}
              >
                Collect {money(i.balanceDuePaise)}
              </button>
            ) : (
              <span className="ph-badge">Paid</span>
            )}
          </div>
        </div>
      ))}
      {!rows.length && <p>No matching bills.</p>}
      {target && (
        <Dialog
          title={"Collect payment · " + target.patientName}
          close={() => select(undefined)}
        >
          <p>
            {target.invoiceNumber} · Due {money(target.balanceDuePaise)}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              const amountPaise = Math.round(Number(data.get("amount")) * 100),
                method = data.get("method") as BillingPaymentMethod;
              const result = clinicActions.recordBillingPayment({
                date: clinicDay(),
                patientId: target.patientId,
                status: "Successful",
                components: [
                  {
                    method,
                    amountPaise,
                    tenderedPaise: method === "Cash" ? amountPaise : undefined,
                  },
                ],
                allocations: [
                  {
                    invoiceId: target.id,
                    invoiceNumber: target.invoiceNumber,
                    amountPaise,
                  },
                ],
              });
              if (!result.ok) return fail(result.error);
              select(undefined);
              print(result.payment);
            }}
          >
            <div className="ph-fields">
              <label>
                Paid (₹)
                <input
                  name="amount"
                  type="number"
                  required
                  step=".01"
                  min={
                    prefs.allowPartialPayments
                      ? 0.01
                      : target.balanceDuePaise / 100
                  }
                  max={target.balanceDuePaise / 100}
                  defaultValue={target.balanceDuePaise / 100}
                />
              </label>
              <label>
                Method
                <select name="method">
                  {prefs.enabledPaymentMethods.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
            </div>
            {error && <p role="alert">{error}</p>}
            <footer>
              <button className="primary">Record payment</button>
            </footer>
          </form>
        </Dialog>
      )}
      {receipt && (
        <Paper title="Payment receipt" close={() => print(undefined)}>
          <PrintableReceiptSheet
            payment={receipt}
            paperSize="A5"
            opts={{ prefs, doctorName: s.doctor.name }}
          />
        </Paper>
      )}
    </section>
  );
}
