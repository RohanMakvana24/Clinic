"use client";

import { gsap } from "gsap";
import { Flip } from "gsap/Flip";
import { useGSAP } from "@gsap/react";

let registered = false;
if (typeof window !== "undefined" && !registered) {
  gsap.registerPlugin(Flip, useGSAP);
  registered = true;
}

export { gsap, Flip, useGSAP };
