import {
  Activity,
  Baby,
  FlaskRound,
  Hand,
  Salad,
  ShieldCheck,
  Stethoscope,
  Thermometer,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { ViewId } from "./anatomy-camera-config";

/**
 * Single source of truth for the "Care, Inside Out" section: navigation,
 * information panel, camera view, hotspots and scene effects all read from
 * here.
 *
 * Hotspot coordinates are NOT world coordinates. They are measured against
 * the supplied model's own bounds and resolved at runtime by raycasting onto
 * the real mesh surface:
 *   h — fraction of body height from the soles (0) to the crown (1)
 *   x — fraction of the model's half-width, +1 = viewer's right
 * Reference cross-sections of the supplied mesh: crown 1.0, head 0.86–1.0,
 * shoulders ≈ 0.82, chest ≈ 0.73, waist ≈ 0.58–0.6, forearms x ≈ ±0.77 at
 * h ≈ 0.57.
 *
 * The model is a single surface mesh; its lymphatic network is painted in the
 * diffuse texture. There are no separate organ, skin or digestive meshes, so
 * every highlight here is a *general region* indicator, never an organ.
 */

export type Verification = "directory-listed" | "awaiting-confirmation";

export type Hotspot = {
  id: string;
  label: string;
  note: string;
  h: number;
  x: number;
  /** Which side of the marker the label sits on (avoids overlaps). */
  side: "left" | "right";
};

/** Visual behaviour of the anatomy material for a service. */
export type Highlight = {
  /** 0–1: brightens the whole painted lymphatic network. */
  network: number;
  /** 0–1: emphasises the outer body silhouette (fresnel edge). */
  outline: number;
  /** Optional soft region glow, same h/x convention as hotspots. */
  region?: { h: number; x: number; radius: number };
};

export type SceneEffect =
  | "pulse"
  | "slow-pulse"
  | "bottle"
  | "child"
  | "shield"
  | "family"
  | null;

export type Service = {
  id: string;
  number: string;
  title: string;
  description: string;
  icon: LucideIcon;
  view: ViewId;
  hotspots: Hotspot[];
  highlight: Highlight;
  effect: SceneEffect;
  verification: Verification;
};

const NONE: Highlight = { network: 0, outline: 0 };

export const SERVICES: readonly Service[] = [
  {
    id: "general-consultation",
    number: "01",
    title: "General Consultation",
    description: "Personal attention to your everyday health concerns.",
    icon: Stethoscope,
    view: "full",
    hotspots: [],
    highlight: { network: 0.35, outline: 0.15 },
    effect: "pulse",
    verification: "directory-listed",
  },
  {
    id: "homeopathic-consultation",
    number: "02",
    title: "Homeopathic Consultation",
    description:
      "Explore a consultation focused on your individual health concerns and preferences.",
    icon: FlaskRound,
    view: "full",
    hotspots: [],
    highlight: NONE,
    effect: "bottle",
    verification: "awaiting-confirmation",
  },
  {
    id: "fever-cold",
    number: "03",
    title: "Fever & Cold",
    description: "Consultation for common fever, cold, and related symptoms.",
    icon: Thermometer,
    view: "upper",
    hotspots: [
      {
        id: "head",
        label: "Head & throat",
        note: "General region of interest",
        h: 0.925,
        x: 0,
        side: "right",
      },
      {
        id: "chest",
        label: "Upper chest",
        note: "General region of interest",
        h: 0.745,
        x: 0,
        side: "left",
      },
    ],
    highlight: { network: 0, outline: 0, region: { h: 0.84, x: 0, radius: 0.17 } },
    effect: null,
    verification: "awaiting-confirmation",
  },
  {
    id: "chronic-care",
    number: "04",
    title: "Chronic Health Care",
    description: "Discuss ongoing health concerns and appropriate follow-up care.",
    icon: Activity,
    view: "full",
    hotspots: [],
    highlight: { network: 0.15, outline: 0 },
    effect: "slow-pulse",
    verification: "awaiting-confirmation",
  },
  {
    id: "child-health",
    number: "05",
    title: "Child Health Care",
    description: "Consultation focused on children's health and well-being.",
    icon: Baby,
    view: "full",
    hotspots: [],
    highlight: NONE,
    effect: "child",
    verification: "awaiting-confirmation",
  },
  {
    id: "preventive-care",
    number: "06",
    title: "Preventive Care",
    description: "Discuss everyday wellness and preventive healthcare needs.",
    icon: ShieldCheck,
    view: "full",
    hotspots: [],
    highlight: { network: 0, outline: 0.25 },
    effect: "shield",
    verification: "awaiting-confirmation",
  },
  {
    id: "skin-allergy",
    number: "07",
    title: "Skin & Allergy Care",
    description: "Consultation for skin-related concerns and allergy symptoms.",
    icon: Hand,
    view: "full",
    hotspots: [
      {
        id: "surface",
        label: "Body surface",
        note: "Outline of the model, not a skin layer",
        h: 0.575,
        x: 0.77,
        side: "right",
      },
    ],
    highlight: { network: 0, outline: 1 },
    effect: null,
    verification: "awaiting-confirmation",
  },
  {
    id: "digestive-health",
    number: "08",
    title: "Digestive Health",
    description: "Discuss digestive discomfort and related health concerns.",
    icon: Salad,
    view: "abdomen",
    hotspots: [
      {
        id: "abdomen",
        label: "Abdominal region",
        note: "General region, not a specific organ",
        h: 0.585,
        x: 0,
        side: "right",
      },
    ],
    highlight: { network: 0, outline: 0, region: { h: 0.58, x: 0, radius: 0.11 } },
    effect: null,
    verification: "awaiting-confirmation",
  },
  {
    id: "family-health",
    number: "09",
    title: "Family Health Care",
    description: "A personalized approach to everyday family healthcare needs.",
    icon: Users,
    view: "full",
    hotspots: [],
    highlight: { network: 0.1, outline: 0 },
    effect: "family",
    verification: "awaiting-confirmation",
  },
];

export const DEFAULT_SERVICE = 0;
