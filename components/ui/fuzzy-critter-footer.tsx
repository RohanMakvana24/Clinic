"use client"

import * as React from "react"
import type { Equipment } from "./clinic-models"
import { arcFor, bendFor } from "./critter-physics"
export * from "./critter-physics"

export type CritterShape = "tablet" | Equipment
export type CritterEyes = "pills" | "short" | "dashes" | "big"

export type Critter = {
  shape: CritterShape
  /** [root, tip] fur colours */
  colors: [string, string]
  eyes: CritterEyes
  /** Relative size, 0.5–1.8 */
  size?: number
}

export type FooterLink = { label: string; href: string }
export type FooterColumn = { title: string; links: FooterLink[] }

export type FuzzyCritterFooterProps = {
  /** The giant word along the bottom; it fits the footer width */
  wordmark?: string
  wordmarkLang?: string
  /** Small name over the tagline */
  name?: string
  tagline?: string
  columns?: FooterColumn[]
  legal?: FooterLink[]
  copyright?: string
  /** The creatures that drop in, left to right */
  critters?: Critter[]
  /** Fall acceleration, stage px/s² */
  gravity?: number
  /** Restitution off the floor, walls and each other (0–0.9) */
  bounce?: number
  /** Breeze in the fur. 0 holds still. */
  wind?: number
  /** Fur strands per creature, as a multiple of 10 000 */
  density?: number
  /** Little synthesised blips on grab, click and landing */
  sound?: boolean
  volume?: number
  /** The wordmark arcs while the footer is partly on screen and straightens as it settles */
  curve?: boolean
  /** Now and then a resting creature hops on its own */
  idleHops?: boolean
  /** Label of the re-drop button. Empty string hides it. */
  dropLabel?: string
  onDrop?: () => void
  onCritterClick?: (shape: CritterShape) => void
  className?: string
}

const CSS =
  ".fcf-root{position:relative;overflow:hidden;width:100%;box-sizing:border-box;padding:72px clamp(20px,5vw,64px) 0;border-top:1px solid var(--color-border);background:var(--color-background);color:var(--color-foreground);font-family:ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;-webkit-font-smoothing:antialiased}" +
  ".fcf-root *,.fcf-root *::before,.fcf-root *::after{box-sizing:border-box}" +
  ".fcf-top{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,2fr);gap:48px}" +
  ".fcf-name{margin:0;font-size:22px;line-height:1.2;font-weight:500;letter-spacing:-.02em}" +
  ".fcf-tag{margin:8px 0 0;max-width:26ch;font-size:15px;line-height:1.5;color:var(--color-muted-foreground)}" +
  ".fcf-cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px}" +
  ".fcf-ct{margin:0 0 14px;font-size:13px;line-height:1.2;color:var(--color-muted-foreground)}" +
  ".fcf-list{margin:0;padding:0;list-style:none}" +
  ".fcf-list li{margin:0;line-height:1.3}" +
  ".fcf-list li+li{margin-top:10px}" +
  ".fcf-link{position:relative;z-index:3;color:var(--color-foreground);text-decoration:none;font-size:15px;transition:color .2s ease}" +
  ".fcf-link:hover{color:var(--color-muted-foreground)}" +
  ".fcf-link:focus-visible,.fcf-again:focus-visible{outline:2px solid var(--color-primary);outline-offset:3px;border-radius:2px}" +
  ".fcf-bottom{position:relative;z-index:3;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:12px 24px;margin-top:64px;padding-top:20px;border-top:1px solid var(--color-border);font-size:13px;line-height:1.3;color:var(--color-muted-foreground)}" +
  ".fcf-legal{display:inline-flex;flex-wrap:wrap;align-items:baseline;gap:20px}" +
  ".fcf-legal .fcf-link{font-size:13px;color:var(--color-muted-foreground)}" +
  ".fcf-legal .fcf-link:hover{color:var(--color-foreground)}" +
  ".fcf-again{margin:0;padding:0;border:0;background:none;font:inherit;line-height:inherit;color:var(--color-foreground);cursor:pointer;text-decoration:underline;text-underline-offset:3px;text-decoration-color:var(--color-border);transition:text-decoration-color .2s ease}" +
  ".fcf-again:hover{text-decoration-color:currentColor}" +
  ".fcf-word{position:relative;z-index:1;display:block;left:50%;width:max-content;margin:clamp(48px,7vw,110px) 0 0;padding:0 .065em .05em 0;transform:translateX(-50%);font-size:28vw;font-weight:400;letter-spacing:-.065em;line-height:.82;white-space:nowrap;color:var(--color-foreground);user-select:none;-webkit-user-select:none}" +
  ".fcf-ch{display:inline-block;transform-origin:50% 0}" +
  ".fcf-stage{position:absolute;left:0;right:0;top:0;bottom:0;z-index:2;pointer-events:none;opacity:0;transition:opacity .4s ease}" +
  ".fcf-stage.fcf-ready{opacity:1}" +
  ".fcf-canvas{position:absolute;inset:0;width:100%;height:100%;max-width:none;display:block}" +
  ".fcf-haze{position:absolute;left:0;right:0;top:0;height:150px;z-index:2;pointer-events:none}" +
  ".fcf-haze i{position:absolute;inset:0}" +
  ".fcf-haze i:nth-child(1){-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px);-webkit-mask-image:linear-gradient(#000 0%,#000 55%,transparent 100%);mask-image:linear-gradient(#000 0%,#000 55%,transparent 100%)}" +
  ".fcf-haze i:nth-child(2){-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);-webkit-mask-image:linear-gradient(#000 0%,#000 30%,transparent 70%);mask-image:linear-gradient(#000 0%,#000 30%,transparent 70%)}" +
  ".fcf-haze i:nth-child(3){-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);-webkit-mask-image:linear-gradient(#000 0%,transparent 45%);mask-image:linear-gradient(#000 0%,transparent 45%)}" +
  ".fcf-haze::after{content:'';position:absolute;inset:0;background:linear-gradient(var(--color-background),transparent 38%)}" +
  ".fcf-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}" +
  "@media (hover:hover) and (pointer:fine){.fcf-root.fcf-over{cursor:grab}}" +
  ".fcf-root.fcf-grab,.fcf-root.fcf-grab *{cursor:grabbing !important;user-select:none;-webkit-user-select:none}" +
  "@media (max-width:760px){.fcf-top{grid-template-columns:minmax(0,1fr);gap:36px}.fcf-cols{grid-template-columns:repeat(2,minmax(0,1fr));row-gap:32px}}" +
  "@media (prefers-reduced-motion:reduce){.fcf-stage,.fcf-link,.fcf-again{transition:none}}"

const DEFAULT_COLUMNS: FooterColumn[] = [
  { title: "Product", links: [{ label: "Overview", href: "#" }, { label: "Pricing", href: "#" }, { label: "Changelog", href: "#" }, { label: "Roadmap", href: "#" }] },
  { title: "Company", links: [{ label: "About", href: "#" }, { label: "Careers", href: "#" }, { label: "Press", href: "#" }, { label: "Contact", href: "#" }] },
  { title: "Elsewhere", links: [{ label: "Journal", href: "#" }, { label: "Newsletter", href: "#" }, { label: "Community", href: "#" }, { label: "Press kit", href: "#" }] },
]
const DEFAULT_LEGAL: FooterLink[] = [{ label: "Privacy", href: "#" }, { label: "Terms", href: "#" }]
const DEFAULT_CRITTERS: Critter[] = [
  { shape: "tablet", colors: ["#f0bc14", "#ffdc64"], eyes: "dashes", size: 1.08 },
  { shape: "syringe", colors: ["#e26a9d", "#ffbdd9"], eyes: "short", size: 0.97 },
  { shape: "bottle", colors: ["#2e7ed6", "#b3e0ff"], eyes: "pills", size: 1.06 },
  { shape: "kit", colors: ["#fc3b2f", "#ffa89c"], eyes: "short", size: 1.05 },
  { shape: "thermometer", colors: ["#e77c38", "#ffd5ab"], eyes: "short", size: 0.96 },
  { shape: "bandage", colors: ["#a88cf0", "#e6dcff"], eyes: "pills", size: 0.95 },
]

function GujaratiSignature({ text }: { text: string }) {
  function ripple(event: React.PointerEvent<HTMLSpanElement>) {
    if (event.pointerType === "touch" || event.buttons) return
    const row = event.currentTarget
    const x = event.clientX - row.getBoundingClientRect().left
    // Measure the stationary wrappers so the lift never moves its own target.
    const letters = Array.from(row.querySelectorAll<HTMLElement>(".fcf-syllable"))
    const radius = row.offsetWidth * .25
    const distances = letters.map(letter =>
      (letter.offsetLeft + letter.offsetWidth / 2 - x) / radius
    )
    letters.forEach((letter, i) => {
      const d = distances[i]
      const lift = Math.exp(-3 * d * d)
      letter.style.setProperty("--lift", String(lift))
      letter.style.setProperty("--tilt", (d * lift * 15) + "deg")
    })
  }

  return (
    <span className="fcf-signature" aria-hidden="true" onPointerMove={ripple}>
      {text.split(" ").map((word, i) => (
        <span key={i} className="fcf-ch">
          {/* Keep consonants joined by Gujarati virama and their vowel signs intact. */}
          {word.match(/(?:\p{L}્)*\p{L}\p{M}*|./gu)?.map((part, j) => (
            <span className="fcf-syllable" key={j}><span>{part}</span></span>
          ))}
        </span>
      ))}
    </span>
  )
}

export default function FuzzyCritterFooter({
  wordmark = "Tuftworks",
  wordmarkLang,
  name = "Tuftworks",
  tagline = "Soft little things that sit on your desk.",
  columns = DEFAULT_COLUMNS,
  legal = DEFAULT_LEGAL,
  copyright = "© 2026 Tuftworks",
  critters = DEFAULT_CRITTERS,
  gravity = 2600,
  bounce = 0.32,
  wind = 1,
  density = 0.42,
  sound = true,
  volume = 0.4,
  curve = true,
  idleHops = true,
  dropLabel = "Drop them again",
  onDrop,
  onCritterClick,
  className,
}: FuzzyCritterFooterProps) {
  const rootRef = React.useRef(null as HTMLElement | null)
  const wordRef = React.useRef(null as HTMLDivElement | null)
  const stageRef = React.useRef(null as HTMLDivElement | null)
  const hazeRef = React.useRef(null as HTMLDivElement | null)
  const dropRef = React.useRef(() => {})
  const live = React.useRef({ onDrop, onCritterClick, sound, volume })
  React.useEffect(() => {
    live.current = { onDrop, onCritterClick, sound, volume }
  }, [onDrop, onCritterClick, sound, volume])
  const [nearby, setNearby] = React.useState(false)
  React.useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setNearby(true)
        observer.disconnect()
      }
    }, { rootMargin: "600px" })
    observer.observe(root)
    return () => observer.disconnect()
  }, [])
  const [ready, setReady] = React.useState(false)

  // ---- the scene: creatures, physics, pointer ----
  React.useEffect(() => {
    const root = rootRef.current, stage = stageRef.current
    if (!nearby || !root || !stage) return
    let cancelled = false
    let dispose: (() => void) | undefined
    import("./critter-scene").then(({ mountCritters }) => {
      if (cancelled) return
      dispose = mountCritters({
        root, stage, wordRef, hazeRef, dropRef, live, setReady,
        critters, gravity, bounce, wind, density, idleHops, curve,
      })
    }).catch(() => {
      if (!cancelled) stage.dataset.unavailable = "true"
    })
    return () => {
      cancelled = true
      dropRef.current = () => {}
      dispose?.()
    }
  }, [nearby, critters, gravity, bounce, wind, density, idleHops, curve])

  // Gujarati uses the responsive logo typography defined by the clinic.
  React.useEffect(() => {
    const word = wordRef.current, root = rootRef.current
    if (!word || !root) return
    if (wordmarkLang === "gu") {
      word.style.removeProperty("font-size")
      return
    }
    const fit = () => {
      word.style.fontSize = "100px"
      const natural = word.scrollWidth
      if (natural > 0) word.style.fontSize = Math.max(40, (100 * root.clientWidth * 0.77) / natural) + "px"
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(root)
    let alive = true
    document.fonts?.ready.then(() => { if (alive) fit() }).catch(() => {})
    return () => {
      alive = false
      ro.disconnect()
      word.style.removeProperty("font-size")
    }
  }, [wordmark, wordmarkLang])

  // ---- the arc: eased toward the scroll position, straight once the footer is all in ----
  React.useEffect(() => {
    const word = wordRef.current, root = rootRef.current
    if (!word || !root || !curve || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const glyphs = Array.from(word.querySelectorAll(".fcf-ch")) as HTMLElement[]
    let bend = 1, raf = 0
    const aim = () => {
      const r = root.getBoundingClientRect()
      return bendFor(r.top, r.height, window.innerHeight)
    }
    const paint = (w: number) => {
      glyphs.forEach((g, i) => {
        const a = arcFor(i, glyphs.length, w)
        g.style.transform = w < 1e-3 ? "" : "translate(" + a.x.toFixed(4) + "em," + a.y.toFixed(4) + "em) rotate(" + a.deg.toFixed(2) + "deg)"
      })
    }
    const tick = () => {
      raf = 0
      const goal = aim()
      bend += (goal - bend) * 0.14
      if (Math.abs(goal - bend) < 1e-3) bend = goal
      paint(bend)
      if (bend !== goal) raf = requestAnimationFrame(tick)
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick) }
    bend = aim()
    paint(bend)
    window.addEventListener("scroll", kick, { passive: true })
    window.addEventListener("resize", kick)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener("scroll", kick)
      window.removeEventListener("resize", kick)
      glyphs.forEach((g) => (g.style.transform = ""))
    }
  }, [wordmark, wordmarkLang, curve])

  return (
    <footer ref={rootRef} className={"fcf-root" + (className ? " " + className : "")}>
      <style>{CSS}</style>
      <div className="fcf-top">
        <div>
          <p className="fcf-name">{name}</p>
          <p className="fcf-tag">{tagline}</p>
        </div>
        <nav className="fcf-cols" aria-label="Footer">
          {columns.map((col) => (
            <div key={col.title}>
              <p className="fcf-ct">{col.title}</p>
              <ul className="fcf-list">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <a className="fcf-link" href={l.href}>{l.label}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <div className="fcf-bottom">
        <span>{copyright}</span>
        <span className="fcf-legal">
          {legal.map((l) => (
            <a key={l.label} className="fcf-link" href={l.href}>{l.label}</a>
          ))}
          {ready && dropLabel ? (
            <button type="button" className="fcf-again" onClick={() => dropRef.current()}>{dropLabel}</button>
          ) : null}
        </span>
      </div>
      <div ref={wordRef} lang={wordmarkLang} className="fcf-word" aria-label={wordmark} role="img">
        {wordmarkLang === "gu" ? (
          <GujaratiSignature text={wordmark} />
        ) : Array.from(wordmark).map((ch, i) => (
          <span key={i} className="fcf-ch" aria-hidden="true">{ch}</span>
        ))}
      </div>
      <div ref={stageRef} className={"fcf-stage" + (ready ? " fcf-ready" : "")} aria-hidden="true" />
      <div hidden={!ready} ref={hazeRef} className="fcf-haze" aria-hidden="true"><i /><i /><i /></div>
      {ready && <p className="fcf-sr">Six fuzzy characters shaped like a tablet, syringe, bottle, first aid kit, thermometer and bandage sit along the bottom of the footer. Drag them around, or click one to make it hop.</p>}
    </footer>
  )
}
