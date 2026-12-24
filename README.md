# Aastha Clinic — Phase 1

Brand loading experience + responsive navigation (Next.js 16 App Router, TypeScript, Tailwind v4, GSAP + Flip).

```bash
npm run dev      # http://localhost:3000
npm run build && npm start
npm run lint
```

Replay the first-visit intro: open a new tab/window, or run `sessionStorage.removeItem("aastha:intro-seen")` and reload.

## How it fits together

- **One logo instance.** `BrandLogo` lives in the navbar slot. On a first visit it's fitted over the centred
  `data-loader-slot` (`Flip.fit`), animated in place, then released home with `Flip.from`. The loading logo is
  the same element as the navigation logo.
- **Choreography** lives in `hooks/useBrandAnimation.ts` (one master timeline + the flight timeline).
  Presentation components only expose `data-brand` / `data-loader` / `data-nav-*` hooks.
- **Intro modes** (`lib/intro.ts`): an inline `<head>` script sets `<html data-intro>` before first paint:
  `full` (first visit this session), `short` (repeat visit: quick navbar reveal), `reduced` (prefers-reduced-motion).
- **Fail-safes:** a JS timeout (7s) force-completes the intro. If JS never runs, CSS keyframes reveal the site after 4.5s.
- **Geometry** (`components/brand/geometry.ts`) is measured from the reference artwork in reference-pixel units. The
  whole composition scales from `--logo-h`.

## Fonts (self-hosted, OFL)

- **Figtree** (variable): English wordmark (AASTHA wght 760, CLINIC wght 670) and UI text.
- **Anek Gujarati**: static instance at wght 650 / wdth 105, subset to the glyphs of "આસ્થા ક્લીનીક" with all
  OpenType layout features kept (~3.5 KB). **Re-subset from the full Anek Gujarati font before using any other Gujarati text.**

Both are the closest *measured* matches to the reference, not verified exact typefaces.

## Phase 3 — "Care, Inside Out" (Treatments & Services)

`components/services/ServicesSection.tsx` renders the section right after the hero. Everything it shows comes from `lib/services-data.ts`: navigation, panel text, verification status, camera view, hotspots, highlight and scene effect. The camera framing in `lib/anatomy-camera-config.ts` is defined relative to the model's normalised height.

**Model.** `public/models/human-anatomy.glb` is the supplied Mint "Human Lymphatic System Model" (CC0 1.0 per the source page; see `human-anatomy.LICENSE.txt`). It is **one mesh with one material**, and the lymphatic network is *painted into the diffuse texture*. There are no separate skin, organ or digestive meshes. The brand material (`components/three/AnatomyMaterials.ts`) re-grades that texture in the shader: emerald for the lymph, a frosted ivory/sage body and a fresnel edge. Highlights are therefore general region glows and outlines, never organs.

Changes from the download: the ORM texture was dropped (its metalness value of 1.0 was wrong for skin, and the material overrides roughness and metalness anyway), and the normal map was resized from 2048 to 1024. Geometry, UVs and the diffuse texture are untouched. This took the file from 1.9 MB to 1.1 MB.

**Scene.** There is a single canvas (`components/three/AnatomyScene.tsx`), loaded dynamically and mounted only when the section approaches the viewport.
- Rendering is on demand: full rate while something moves, about 30 fps for the slow ambient drift, and nothing when the stage is off screen or the tab is hidden.
- Reduced motion renders only on change.
- Hotspots are DOM buttons. They are raycast once onto the real mesh, projected every frame, and hidden when their surface faces away from the camera.
- If WebGL is unavailable, `public/images/anatomy-poster.webp` is shown instead, and the navigation, panel and CTA keep working.

**Re-render the poster** whenever the scene changes. Use Chrome at 1440×900, DPR 2, with reduced motion. Hide the overlay, controls, connector, nav, panel and header, and make the page backgrounds transparent. Screenshot `.svc-surface canvas` with `omit_background`, resize it to 1100 px wide, and save it as WebP at quality 78.

**Before publishing**, the clinic must confirm services 02–09; they are flagged `awaiting-confirmation` and labelled as proposed in the UI. Re-check the model licence on the source page.
