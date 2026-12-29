"use client";

import Link from "next/link";
import { useState } from "react";
import { Copy, LayoutTemplate, PencilRuler, Plus, Settings2 } from "lucide-react";
import { useAdminActions } from "@/components/admin/actions/AdminActionsProvider";
import { Button } from "@/components/admin/ui";
import { createDefaultLetterhead, TYPOGRAPHY_PRESETS } from "@/lib/admin-documents";
import type { CustomPrintTemplate } from "@/lib/admin-documents-types";
import {
  saveCustomPrintTemplates,
  useCustomPrintTemplates,
} from "@/lib/admin-print-assets";
import { LetterheadDesignerDrawer } from "./LetterheadDesignerDrawer";

export function CustomLetterheadsSection() {
  const templates = useCustomPrintTemplates();
  const { notify } = useAdminActions();
  const [editing, setEditing] = useState<CustomPrintTemplate | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [idSeq, setIdSeq] = useState(1);

  const nextId = (prefix: string) => {
    const id = `${prefix}-${templates.length + idSeq}`;
    setIdSeq((n) => n + 1);
    return id;
  };

  const handleCreateBlank = () => {
    const fresh: CustomPrintTemplate = {
      id: nextId("ctpl-custom"),
      name: "New Custom Letterhead",
      category: "certificates",
      docTypeKey: "general_medical_certificate",
      description: "Custom letterhead layout configured in designer.",
      paperSize: "A4",
      orientation: "portrait",
      margins: { top: 12, right: 14, bottom: 12, left: 14 },
      letterhead: createDefaultLetterhead(),
      typography: { ...TYPOGRAPHY_PRESETS.standard },
      sections: [
        { id: "letterhead", label: "Letterhead Header", visible: true, order: 1 },
        { id: "doc_meta", label: "Document Title & No.", visible: true, order: 2 },
        { id: "patient_info", label: "Patient Info Band", visible: true, order: 3 },
        { id: "body", label: "Document Body", visible: true, order: 4 },
        { id: "signature", label: "Signature & QR/Barcode", visible: true, order: 5 },
        { id: "footer", label: "Footer", visible: true, order: 6 },
      ],
      language: "en",
      isDefault: false,
      isSystem: false,
      archived: false,
      version: 1,
      updatedAt: new Date().toISOString(),
    };
    setEditing(fresh);
    setDrawerOpen(true);
  };

  const handleDuplicate = (tpl: CustomPrintTemplate) => {
    const copy: CustomPrintTemplate = {
      ...tpl,
      id: nextId("ctpl-copy"),
      name: `${tpl.name} (Copy)`,
      isDefault: false,
      isSystem: false,
      version: 1,
      updatedAt: new Date().toISOString(),
    };
    saveCustomPrintTemplates([copy, ...templates]);
    notify(`Duplicated "${tpl.name}".`, "success");
  };

  return (
    <section className="mb-8 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#112420]">
            <LayoutTemplate className="size-5 text-[#046c4b]" />
            Custom Letterheads & Document Layouts
          </h2>
          <p className="text-xs text-[#5a696c]">
            Configure custom logos (IndexedDB), EN/GU/HI Unicode typography, mm paper dimensions, and pre-printed stationery offsets.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin/print-settings">
            <Button variant="secondary" size="sm" icon={Settings2}>
              Global Print Settings
            </Button>
          </Link>
          <Button size="sm" icon={Plus} onClick={handleCreateBlank}>
            New Custom Letterhead
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {templates.map((tpl) => (
          <div
            key={tpl.id}
            className="flex flex-col justify-between rounded-xl border border-[#e5e9ec] bg-white p-4 transition hover:border-[#046c4b]/50"
          >
            <div>
              <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase">
                <span className="rounded bg-[#eef7f3] px-2 py-0.5 text-[#046c4b]">
                  {tpl.category} · {tpl.paperSize}
                </span>
                <span className="text-slate-500">v{tpl.version} · {tpl.language}</span>
              </div>
              <h3 className="mt-2 font-semibold text-[#112420]">{tpl.name}</h3>
              <p className="mt-1 text-xs text-[#5a696c]">{tpl.description}</p>
              <p className="mt-2 text-[11px] text-[#6b7a7d]">
                Layout: <strong className="text-[#324642]">{tpl.letterhead.layoutMode.replace("_", " ")}</strong> · Mode:{" "}
                <strong className="text-[#324642]">{tpl.typography.colorMode}</strong>
              </p>
            </div>
            <div className="mt-4 flex items-center gap-2 border-t border-[#eef2f3] pt-3">
              <Button
                size="sm"
                className="flex-1"
                icon={PencilRuler}
                onClick={() => {
                  setEditing(tpl);
                  setDrawerOpen(true);
                }}
              >
                Customize
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={Copy}
                onClick={() => handleDuplicate(tpl)}
              >
                Clone
              </Button>
            </div>
          </div>
        ))}
      </div>

      <LetterheadDesignerDrawer
        open={drawerOpen}
        template={editing}
        onClose={() => setDrawerOpen(false)}
      />
    </section>
  );
}
