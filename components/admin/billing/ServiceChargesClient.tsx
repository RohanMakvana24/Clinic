"use client";

import {
  Archive,
  CheckCircle2,
  Edit3,
  Plus,
  RotateCcw,
  Search,
  Star,
  Tag,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useClinicStore } from "@/components/admin/ClinicStoreProvider";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import {
  Button,
  FormField,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
} from "@/components/admin/ui";
import { formatPaiseINR, paiseToRupees, rupeesToPaise } from "@/lib/admin-billing";
import type { BillingService, BillingServiceCategory } from "@/lib/admin-billing-types";

const SERVICE_CATEGORIES: BillingServiceCategory[] = [
  "New Consultation",
  "Follow-up Consultation",
  "General Consultation",
  "Homeopathy Case Taking",
  "Registration Charges",
  "Medicine Charges",
  "Dressing",
  "Procedure Charges",
  "Investigation Charges",
  "Medical Certificate",
  "Other Services",
];

export function ServiceChargesClient() {
  const { ready, state, actions } = useClinicStore();
  const { notify } = useAdminActions();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [statusFilter, setStatusFilter] = useState<"Active" | "Archived" | "All">("Active");
  const [editing, setEditing] = useState<BillingService | "new" | null>(null);

  const [name, setName] = useState("");
  const [category, setCategory] = useState<BillingServiceCategory>("New Consultation");
  const [shortCode, setShortCode] = useState("");
  const [description, setDescription] = useState("");
  const [priceRupees, setPriceRupees] = useState("500");
  const [frequentlyUsed, setFrequentlyUsed] = useState(false);
  const [taxApplicable, setTaxApplicable] = useState(false);

  const openEditor = (svc: BillingService | "new") => {
    setEditing(svc);
    if (svc === "new") {
      setName("");
      setCategory("Other Services");
      setShortCode("");
      setDescription("");
      setPriceRupees("300");
      setFrequentlyUsed(false);
      setTaxApplicable(false);
    } else {
      setName(svc.name);
      setCategory(svc.category);
      setShortCode(svc.shortCode);
      setDescription(svc.description);
      setPriceRupees(String(paiseToRupees(svc.defaultChargePaise)));
      setFrequentlyUsed(Boolean(svc.frequentlyUsed));
      setTaxApplicable(svc.taxApplicable);
    }
  };

  const services = useMemo(() => {
    const list = state?.billingServices ?? [];
    const q = search.trim().toLowerCase();
    return list.filter((s) => {
      if (statusFilter !== "All" && s.status !== statusFilter) return false;
      if (categoryFilter !== "All" && s.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.shortCode.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });
  }, [state, search, categoryFilter, statusFilter]);

  const handleSave = () => {
    if (!name.trim()) {
      notify("Enter a service name.", "error");
      return;
    }
    const paise = rupeesToPaise(priceRupees);
    if (paise < 0) {
      notify("Charge must be ₹0 or greater.", "error");
      return;
    }
    actions.saveBillingService({
      id: editing && editing !== "new" ? editing.id : undefined,
      name: name.trim(),
      category,
      shortCode: (shortCode.trim() || name.trim().slice(0, 6)).toUpperCase(),
      description: description.trim() || "Editable demo clinic charge.",
      defaultChargePaise: paise,
      taxApplicable,
      frequentlyUsed,
      status: editing && editing !== "new" ? editing.status : "Active",
      isDefaultNewConsultation: editing && editing !== "new" ? editing.isDefaultNewConsultation : undefined,
      isDefaultFollowUp: editing && editing !== "new" ? editing.isDefaultFollowUp : undefined,
      isDefaultCaseTaking: editing && editing !== "new" ? editing.isDefaultCaseTaking : undefined,
      isDefaultRegistration: editing && editing !== "new" ? editing.isDefaultRegistration : undefined,
    });
    notify(
      editing === "new"
        ? "Service charge added."
        : "Service rate updated. Existing issued invoices keep their original snapshot prices.",
      "success",
    );
    setEditing(null);
  };

  if (!ready || !state) {
    return <div className="p-8 text-[13px] text-[#647175]">Loading service charges…</div>;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        icon={Tag}
        title="Service Charges"
        description="Manage editable demonstration fees. Changing a rate never alters already-issued invoices."
        actions={
          <>
            <Link href="/admin/billing">
              <Button variant="outline" size="sm">
                Back to Billing
              </Button>
            </Link>
            <Button size="sm" icon={Plus} onClick={() => openEditor("new")}>
              Add Service
            </Button>
          </>
        }
      />

      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-[12px] text-amber-900">
        All listed charges are fictional, editable demonstration rates — not confirmed clinic pricing.
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-[14px] border border-[#e5e9ec] bg-white p-3.5">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7a878a]" aria-hidden="true" />
          <Input
            placeholder="Search service name or code…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="w-[210px]"
          options={[
            { value: "All", label: "All Categories" },
            ...SERVICE_CATEGORIES.map((c) => ({ value: c, label: c })),
          ]}
        />
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "Active" | "Archived" | "All")}
          className="w-[140px]"
          options={[
            { value: "Active", label: "Active" },
            { value: "Archived", label: "Archived" },
            { value: "All", label: "All Status" },
          ]}
        />
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-[14px] border border-[#e5e9ec] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-[13px]">
            <thead className="border-b border-[#eef1f3] bg-[#fafbfb] text-[11.5px] font-semibold text-[#647175]">
              <tr>
                <th className="px-4 py-3">Service</th>
                <th className="px-3 py-3">Code</th>
                <th className="px-3 py-3">Category</th>
                <th className="px-3 py-3 text-right">Demo Rate</th>
                <th className="px-3 py-3">Defaults</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0f3f4]">
              {services.map((svc) => (
                <tr key={svc.id} className="hover:bg-[#f7faf9]">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#162123]">{svc.name}</p>
                    <p className="text-[11.5px] text-[#647175]">{svc.description}</p>
                  </td>
                  <td className="px-3 py-3 font-mono text-[11.5px] text-[#475458]">
                    {svc.shortCode}
                  </td>
                  <td className="px-3 py-3 text-[#475458]">{svc.category}</td>
                  <td className="px-3 py-3 text-right font-semibold tabular-nums text-[#046c4b]">
                    {formatPaiseINR(svc.defaultChargePaise)}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-1">
                      {svc.isDefaultNewConsultation && (
                        <span className="rounded bg-[#edf6f2] px-1.5 py-0.5 text-[10px] font-semibold text-[#046c4b]">
                          Default New Consult
                        </span>
                      )}
                      {svc.isDefaultFollowUp && (
                        <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                          Default Follow-up
                        </span>
                      )}
                      {svc.frequentlyUsed && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                          <Star className="size-2.5" aria-hidden="true" />
                          Quick
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge status={svc.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        icon={Edit3}
                        onClick={() => openEditor(svc)}
                      >
                        Edit
                      </Button>
                      {svc.status === "Active" && !svc.isDefaultNewConsultation && (
                        <button
                          type="button"
                          onClick={() => {
                            actions.setDefaultServiceFee(svc.id, "new_consultation");
                            notify(`${svc.name} set as default New Consultation fee.`, "success");
                          }}
                          className="cursor-pointer rounded-lg border border-[#dce3e1] px-2 py-1 text-[11px] font-medium text-[#475458] hover:bg-[#edf6f2] hover:text-[#046c4b]"
                          title="Set as Default Consultation Fee"
                        >
                          Default Consult
                        </button>
                      )}
                      {svc.status === "Active" && !svc.isDefaultFollowUp && (
                        <button
                          type="button"
                          onClick={() => {
                            actions.setDefaultServiceFee(svc.id, "follow_up");
                            notify(`${svc.name} set as default Follow-up fee.`, "success");
                          }}
                          className="cursor-pointer rounded-lg border border-[#dce3e1] px-2 py-1 text-[11px] font-medium text-[#475458] hover:bg-blue-50 hover:text-blue-700"
                          title="Set as Default Follow-up Fee"
                        >
                          Default FU
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          actions.archiveBillingService(svc.id, svc.status === "Active");
                          notify(
                            svc.status === "Active" ? "Service archived." : "Service restored.",
                            "info",
                          );
                        }}
                        aria-label={svc.status === "Active" ? "Archive service" : "Restore service"}
                        className="grid size-8 cursor-pointer place-items-center rounded-lg border border-[#dce3e1] text-[#475458] hover:bg-[#f1f5f4]"
                      >
                        {svc.status === "Active" ? (
                          <Archive className="size-3.5" aria-hidden="true" />
                        ) : (
                          <RotateCcw className="size-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "Add Service Charge" : "Edit Service Charge"}
        size="md"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button size="sm" icon={CheckCircle2} onClick={handleSave}>
              Save Service
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <FormField label="Service Name" htmlFor="svc-name" required>
            <Input
              id="svc-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Constitutional Review"
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Category" htmlFor="svc-cat">
              <Select
                id="svc-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as BillingServiceCategory)}
                options={SERVICE_CATEGORIES.map((c) => ({ value: c, label: c }))}
              />
            </FormField>
            <FormField label="Short Code" htmlFor="svc-code">
              <Input
                id="svc-code"
                value={shortCode}
                onChange={(e) => setShortCode(e.target.value)}
                placeholder="e.g. CONST-REV"
              />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Default Demo Charge (₹)" htmlFor="svc-price" required>
              <Input
                id="svc-price"
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                value={priceRupees}
                onChange={(e) => setPriceRupees(e.target.value)}
              />
            </FormField>
            <div className="flex flex-col justify-end gap-2 pb-1 text-[12.5px]">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={frequentlyUsed}
                  onChange={(e) => setFrequentlyUsed(e.target.checked)}
                  className="size-4 accent-[#046c4b]"
                />
                <span>Show in Quick Select</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={taxApplicable}
                  onChange={(e) => setTaxApplicable(e.target.checked)}
                  className="size-4 accent-[#046c4b]"
                />
                <span>Tax Applicable (when enabled)</span>
              </label>
            </div>
          </div>
          <FormField label="Description" htmlFor="svc-desc">
            <Textarea
              id="svc-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description shown on invoice master."
            />
          </FormField>
        </div>
      </Modal>
    </div>
  );
}
