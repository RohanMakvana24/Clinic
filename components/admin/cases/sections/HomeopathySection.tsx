"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { AutoTextarea } from "@/components/admin/cases/AutoTextarea";
import { Button, FormField, Input, Select } from "@/components/admin/ui";
import type {
  ChiefComplaint,
  HomeopathyHistory,
  ModalityEntry,
} from "@/lib/admin-case-types";

type SubTab = "generals" | "mental" | "modalities" | "additional" | "special";

const MODALITY_TAGS = [
  "Cold air",
  "Warmth",
  "Morning",
  "Evening",
  "Night",
  "Motion",
  "Rest",
  "Pressure",
  "Wet weather",
  "Dry weather",
  "Eating",
  "Warm drinks",
  "Cold drinks",
];

export function HomeopathySection({
  homeopathy,
  complaints,
  onChange,
}: {
  homeopathy: HomeopathyHistory;
  complaints: ChiefComplaint[];
  onChange: (next: HomeopathyHistory) => void;
}) {
  const [tab, setTab] = useState<SubTab>("generals");
  const pg = homeopathy.physicalGenerals;

  const updateModality = (id: string, patch: Partial<ModalityEntry>) => {
    onChange({
      ...homeopathy,
      modalities: homeopathy.modalities.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5 border-b border-[#eef1f3] pb-2.5">
        {(
          [
            ["generals", "Physical Generals"],
            ["mental", "Mental & Emotional"],
            ["modalities", `Modalities (${homeopathy.modalities.length})`],
            ["additional", "Additional Docs"],
            ["special", "Special Histories"],
          ] as Array<[SubTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors ${
              tab === id
                ? "bg-[#edf6f2] text-[#046c4b]"
                : "text-[#5c696d] hover:bg-[#f4f7f6]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "generals" && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <FormField label="Appetite" htmlFor="hm-app">
            <Input
              id="hm-app"
              value={pg.appetite?.status ?? ""}
              onChange={(e) =>
                onChange({
                  ...homeopathy,
                  physicalGenerals: {
                    ...pg,
                    appetite: { ...pg.appetite, status: e.target.value },
                  },
                })
              }
            />
          </FormField>
          <FormField label="Thirst" htmlFor="hm-thirst">
            <Input
              id="hm-thirst"
              value={pg.thirst?.pattern ?? ""}
              onChange={(e) =>
                onChange({
                  ...homeopathy,
                  physicalGenerals: {
                    ...pg,
                    thirst: { ...pg.thirst, pattern: e.target.value },
                  },
                })
              }
            />
          </FormField>
          <FormField label="Food Desires / Cravings" htmlFor="hm-des">
            <Input
              id="hm-des"
              value={pg.foodDesires?.preferences ?? ""}
              onChange={(e) =>
                onChange({
                  ...homeopathy,
                  physicalGenerals: {
                    ...pg,
                    foodDesires: { ...pg.foodDesires, tags: pg.foodDesires?.tags ?? [], preferences: e.target.value },
                  },
                })
              }
            />
          </FormField>
          <FormField label="Food Aversions" htmlFor="hm-av">
            <Input
              id="hm-av"
              value={pg.foodAversions?.avoided ?? ""}
              onChange={(e) =>
                onChange({
                  ...homeopathy,
                  physicalGenerals: {
                    ...pg,
                    foodAversions: { ...pg.foodAversions, tags: pg.foodAversions?.tags ?? [], avoided: e.target.value },
                  },
                })
              }
            />
          </FormField>
          <FormField label="Perspiration" htmlFor="hm-persp">
            <Input
              id="hm-persp"
              value={pg.perspiration?.amount ?? ""}
              onChange={(e) =>
                onChange({
                  ...homeopathy,
                  physicalGenerals: {
                    ...pg,
                    perspiration: { ...pg.perspiration, amount: e.target.value },
                  },
                })
              }
            />
          </FormField>
          <FormField label="Thermal Preference" htmlFor="hm-therm">
            <Input
              id="hm-therm"
              value={pg.thermalPreference?.weatherPreference ?? ""}
              onChange={(e) =>
                onChange({
                  ...homeopathy,
                  physicalGenerals: {
                    ...pg,
                    thermalPreference: {
                      ...pg.thermalPreference,
                      weatherPreference: e.target.value,
                    },
                  },
                })
              }
              placeholder="Chilly / hot / weather preference"
            />
          </FormField>
          <FormField label="Sleep & Position" htmlFor="hm-sleep">
            <Input
              id="hm-sleep"
              value={pg.sleep?.quality ?? ""}
              onChange={(e) =>
                onChange({
                  ...homeopathy,
                  physicalGenerals: {
                    ...pg,
                    sleep: { ...pg.sleep, quality: e.target.value },
                  },
                })
              }
            />
          </FormField>
          <FormField label="Dreams" htmlFor="hm-dreams">
            <Input
              id="hm-dreams"
              value={pg.dreams?.description ?? ""}
              onChange={(e) =>
                onChange({
                  ...homeopathy,
                  physicalGenerals: {
                    ...pg,
                    dreams: { ...pg.dreams, description: e.target.value },
                  },
                })
              }
            />
          </FormField>
          <FormField label="Stool & Urine Observations" htmlFor="hm-stool">
            <Input
              id="hm-stool"
              value={pg.stool?.notes ?? ""}
              onChange={(e) =>
                onChange({
                  ...homeopathy,
                  physicalGenerals: {
                    ...pg,
                    stool: { ...pg.stool, notes: e.target.value },
                  },
                })
              }
            />
          </FormField>
        </div>
      )}

      {tab === "mental" && (
        <div className="space-y-3">
          <div className="rounded-lg border border-[#e5e9ec] bg-[#fafbfb] px-3 py-2 text-[12px] text-[#526063]">
            Sensitive history is optional and <strong>excluded from patient-facing printouts by default</strong>.
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Temperament / Disposition" htmlFor="hm-temp">
              <AutoTextarea
                id="hm-temp"
                value={homeopathy.mentalEmotional.temperament ?? ""}
                onChange={(e) =>
                  onChange({
                    ...homeopathy,
                    mentalEmotional: {
                      ...homeopathy.mentalEmotional,
                      temperament: e.target.value,
                    },
                  })
                }
                minRows={2}
              />
            </FormField>
            <FormField label="Emotional / Stress History" htmlFor="hm-stress">
              <AutoTextarea
                id="hm-stress"
                value={homeopathy.mentalEmotional.stressHistory ?? ""}
                onChange={(e) =>
                  onChange({
                    ...homeopathy,
                    mentalEmotional: {
                      ...homeopathy.mentalEmotional,
                      stressHistory: e.target.value,
                    },
                  })
                }
                minRows={2}
              />
            </FormField>
            <FormField label="Fears / Anxieties" htmlFor="hm-fears">
              <AutoTextarea
                id="hm-fears"
                value={homeopathy.mentalEmotional.fears ?? ""}
                onChange={(e) =>
                  onChange({
                    ...homeopathy,
                    mentalEmotional: {
                      ...homeopathy.mentalEmotional,
                      fears: e.target.value,
                    },
                  })
                }
                minRows={2}
              />
            </FormField>
            <FormField label="Doctor Observations" htmlFor="hm-mobs">
              <AutoTextarea
                id="hm-mobs"
                value={homeopathy.mentalEmotional.doctorObservations ?? ""}
                onChange={(e) =>
                  onChange({
                    ...homeopathy,
                    mentalEmotional: {
                      ...homeopathy.mentalEmotional,
                      doctorObservations: e.target.value,
                    },
                  })
                }
                minRows={2}
              />
            </FormField>
          </div>
        </div>
      )}

      {tab === "modalities" && (
        <div className="space-y-3">
          {homeopathy.modalities.map((m) => (
            <div
              key={m.id}
              className="space-y-2.5 rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  <Select
                    value={m.type}
                    onChange={(e) =>
                      updateModality(m.id, {
                        type: e.target.value as "Aggravating" | "Relieving",
                      })
                    }
                    options={[
                      { value: "Aggravating", label: "Aggravating (<)" },
                      { value: "Relieving", label: "Relieving (>)" },
                    ]}
                    className="h-8 w-[160px]"
                  />
                  <Select
                    value={m.linkedComplaintId ?? ""}
                    onChange={(e) =>
                      updateModality(m.id, {
                        linkedComplaintId: e.target.value || undefined,
                      })
                    }
                    options={[
                      { value: "", label: "General (All complaints)" },
                      ...complaints
                        .filter((c) => c.complaint.trim())
                        .map((c) => ({ value: c.id, label: c.complaint })),
                    ]}
                    className="h-8 w-[200px]"
                  />
                </div>
                <button
                  type="button"
                  aria-label="Remove modality"
                  onClick={() =>
                    onChange({
                      ...homeopathy,
                      modalities: homeopathy.modalities.filter((x) => x.id !== m.id),
                    })
                  }
                  className="grid size-8 cursor-pointer place-items-center rounded-lg border border-[#fecdca] bg-white text-[#b42318]"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {MODALITY_TAGS.map((tag) => {
                  const active = m.tags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() =>
                        updateModality(m.id, {
                          tags: active
                            ? m.tags.filter((t) => t !== tag)
                            : [...m.tags, tag],
                        })
                      }
                      className={`cursor-pointer rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                        active
                          ? "border-[#046c4b] bg-[#edf6f2] text-[#046c4b]"
                          : "border-[#d5dcdf] bg-white text-[#5c696d]"
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
              <Input
                value={m.notes ?? ""}
                onChange={(e) => updateModality(m.id, { notes: e.target.value })}
                placeholder="Additional modality notes..."
              />
            </div>
          ))}
          <Button
            variant="outline"
            size="sm"
            icon={Plus}
            onClick={() =>
              onChange({
                ...homeopathy,
                modalities: [
                  ...homeopathy.modalities,
                  { id: `mod-${Date.now()}`, type: "Aggravating", tags: [] },
                ],
              })
            }
          >
            Add Modality
          </Button>
        </div>
      )}

      {tab === "additional" && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Constitutional Observations" htmlFor="hm-const">
            <AutoTextarea
              id="hm-const"
              value={homeopathy.additionalDocs.constitutionalObservations ?? ""}
              onChange={(e) =>
                onChange({
                  ...homeopathy,
                  additionalDocs: {
                    ...homeopathy.additionalDocs,
                    constitutionalObservations: e.target.value,
                  },
                })
              }
              minRows={2}
            />
          </FormField>
          <FormField label="Characteristic / Concomitant Symptoms" htmlFor="hm-char">
            <AutoTextarea
              id="hm-char"
              value={homeopathy.additionalDocs.characteristicSymptoms ?? ""}
              onChange={(e) =>
                onChange({
                  ...homeopathy,
                  additionalDocs: {
                    ...homeopathy.additionalDocs,
                    characteristicSymptoms: e.target.value,
                  },
                })
              }
              minRows={2}
            />
          </FormField>
          <FormField label="Repertorization Notes (Manual Only)" htmlFor="hm-rep">
            <AutoTextarea
              id="hm-rep"
              value={homeopathy.additionalDocs.repertorizationNotes ?? ""}
              onChange={(e) =>
                onChange({
                  ...homeopathy,
                  additionalDocs: {
                    ...homeopathy.additionalDocs,
                    repertorizationNotes: e.target.value,
                  },
                })
              }
              minRows={2}
            />
          </FormField>
          <FormField label="Remedy Consideration Notes (Manual Only)" htmlFor="hm-rem">
            <AutoTextarea
              id="hm-rem"
              value={homeopathy.additionalDocs.remedyConsiderationNotes ?? ""}
              onChange={(e) =>
                onChange({
                  ...homeopathy,
                  additionalDocs: {
                    ...homeopathy.additionalDocs,
                    remedyConsiderationNotes: e.target.value,
                  },
                })
              }
              minRows={2}
            />
          </FormField>
        </div>
      )}

      {tab === "special" && (
        <div className="space-y-3">
          {(
            [
              ["menstrualObstetric", "Menstrual & Obstetric History", "menstrualHistory"],
              ["pediatric", "Pediatric History (Birth / Milestones)", "birthHistory"],
              ["geriatric", "Geriatric History (Mobility / Cognition)", "mobility"],
            ] as const
          ).map(([key, title, field]) => {
            const section = homeopathy.specialHistory[key];
            return (
              <div
                key={key}
                className="space-y-2.5 rounded-xl border border-[#e5e9ec] bg-[#fafbfb] p-3.5"
              >
                <label className="flex cursor-pointer items-center gap-2 text-[13px] font-semibold text-[#162123]">
                  <input
                    type="checkbox"
                    checked={section.enabled}
                    onChange={(e) =>
                      onChange({
                        ...homeopathy,
                        specialHistory: {
                          ...homeopathy.specialHistory,
                          [key]: { ...section, enabled: e.target.checked },
                        },
                      })
                    }
                    className="admin-checkbox"
                  />
                  {title}
                </label>
                {section.enabled && (
                  <AutoTextarea
                    value={(section as Record<string, string | boolean | undefined>)[field] as string ?? ""}
                    onChange={(e) =>
                      onChange({
                        ...homeopathy,
                        specialHistory: {
                          ...homeopathy.specialHistory,
                          [key]: { ...section, [field]: e.target.value },
                        },
                      })
                    }
                    minRows={2}
                    placeholder={`Enter ${title.toLowerCase()} notes...`}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
