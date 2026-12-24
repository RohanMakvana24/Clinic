import { clinicModel } from "./clinic-models"
import * as THREE from "three"
import { MeshSurfaceSampler } from "three/examples/jsm/math/MeshSurfaceSampler.js"
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js"

import type { RefObject } from "react"
import type { CritterEyes, CritterShape, FuzzyCritterFooterProps } from "./fuzzy-critter-footer"
import {
  bendFor, bodyAt, dropStart, floorFor, makeBody, restInRow, stepBodies, unitFor,
  type Body, type World,
} from "./critter-physics"

// ---------- creatures ----------

const FUR_VERT =
  "attribute vec3 aRoot;attribute vec3 aNrm;attribute vec4 aHair;" +
  "uniform float uTime,uWind,uJolt,uStroke;uniform vec3 uHand;" +
  "varying float vS;varying float vTint;varying vec3 vN;" +
  "void main(){" +
  "float s=position.y;float s2=s*s;vec3 n=normalize(aNrm);" +
  "vec3 ref=abs(n.y)<0.9?vec3(0.,1.,0.):vec3(1.,0.,0.);" +
  "vec3 u=normalize(cross(n,ref));vec3 v=cross(n,u);" +
  "float cs=cos(aHair.x),sn=sin(aHair.x);vec3 side=u*cs+v*sn;vec3 lean=v*cs-u*sn;" +
  "float len=aHair.y;" +
  "vec3 p=aRoot+side*position.x+n*s*len+lean*aHair.z*s2*len;" +
  "float sway=0.7*sin(uTime*1.1+dot(aRoot,vec3(1.6,1.2,1.4)))+0.3*sin(uTime*1.7+dot(aRoot,vec3(-2.,2.5,.6)));" +
  "vec3 wd=normalize(vec3(1.,0.,.45));wd-=n*dot(wd,n);" +
  "p+=wd*(sway*uWind*s2*len*.55);" +
  "p+=side*(sin(uTime*32.+aHair.w*40.)*uJolt*s2*len*.45);" +
  "vec3 off=aRoot-uHand;float f=uStroke*smoothstep(.42,0.,length(off));" +
  "vec3 tang=off-n*dot(off,n);tang=length(tang)>1e-4?normalize(tang):side;" +
  "p+=tang*(f*s2*len*1.5)-n*(f*s*len*.35);" +
  "vS=s;vTint=aHair.w;vN=normalize(mat3(modelMatrix)*n);" +
  "gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}"

const FUR_FRAG =
  "uniform vec3 uRoot,uMid,uTip,uSun;varying float vS;varying float vTint;varying vec3 vN;" +
  "void main(){" +
  "vec3 c=mix(uRoot,uMid,smoothstep(0.,.45,vS));c=mix(c,uTip,smoothstep(.5,1.,vS));" +
  "c*=.94+vTint*.12;" +
  "float lit=max(dot(normalize(vN),uSun),0.)*.39+.75;" +
  "c*=lit*mix(.79,1.04,smoothstep(0.,.78,vS));" +
  "gl_FragColor=vec4(c,1.);}"

/** [radius, length, tilt (rad), half spacing] of the two white eye pills */
const EYES: Record<CritterEyes, [number, number, number, number]> = {
  pills: [0.055, 0.11, 0, 0.13],
  short: [0.04, 0.06, 0, 0.1],
  dashes: [0.038, 0.13, 1.2, 0.21],
  big: [0.068, 0.11, 0, 0.115],
}

const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return s - Math.floor(s)
}

/** Darken toward black by k, in display (sRGB) terms */
function darker(hex: string, k: number) {
  const s = { r: 0, g: 0, b: 0 }
  new THREE.Color(hex).getRGB(s, THREE.SRGBColorSpace)
  return new THREE.Color().setRGB(s.r * (1 - k), s.g * (1 - k), s.b * (1 - k), THREE.SRGBColorSpace)
}

function smooth(g: THREE.BufferGeometry) {
  g.deleteAttribute("normal")
  g.deleteAttribute("uv")
  const m = mergeVertices(g, 1e-3)
  m.computeVertexNormals()
  g.dispose()
  return m
}

function tabletGeometry() {
  // Two rounded faces leave a recessed score down the tablet's centre.
  const radius = .525
  const angle = Math.acos(.088 / radius)
  const halves = [0, Math.PI].map(rotation => {
    const half = new THREE.Shape()
    half.absarc(0, 0, radius, rotation - angle, rotation + angle, false)
    half.closePath()
    return half
  })
  const tablet = new THREE.ExtrudeGeometry(halves, {
    depth: .24, bevelSize: .075, bevelThickness: .07, bevelSegments: 6, curveSegments: 36,
  })
  tablet.center()
  return smooth(tablet)
}

function halfWidth(geo: THREE.BufferGeometry, tilt: number, yaw: number) {
  const pos = geo.getAttribute("position"), v = new THREE.Vector3(), turn = new THREE.Euler(tilt, yaw, 0)
  let m = 0
  for (let k = 0; k < pos.count; k++) m = Math.max(m, Math.abs(v.fromBufferAttribute(pos, k).applyEuler(turn).x))
  return m
}

/** One tapered card per strand: 3 segments, root at y=0, tip at y=1 */
function strandCard() {
  const segs = 3, pos: number[] = [], idx: number[] = []
  for (let k = 0; k <= segs; k++) {
    const t = k / segs, half = 0.027 * Math.pow(1 - t, 0.85) + 0.0008
    pos.push(-half, t, 0, half, t, 0)
  }
  for (let k = 0; k < segs; k++) {
    const a = k * 2
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
  }
  return { pos, idx }
}

type Rig = {
  shape: CritterShape
  reach: number
  outer: THREE.Group
  inner: THREE.Group
  eyes: THREE.Group[]
  pupils: THREE.Mesh[]
  shadow: THREE.Mesh
  u: { uJolt: { value: number }; uStroke: { value: number }; uHand: { value: THREE.Vector3 } }
  k: number
  yaw: number
  spin: number
  spinV: number
  sq: number
  sqV: number
  jx: number
  jy: number
  jvx: number
  jvy: number
  blinkAt: number
  blink: number
  lastThud: number
}

type SceneOptions = Required<Pick<FuzzyCritterFooterProps,
  "critters" | "gravity" | "bounce" | "wind" | "density" | "idleHops" | "curve"
>> & {
  root: HTMLElement
  stage: HTMLDivElement
  wordRef: RefObject<HTMLDivElement | null>
  hazeRef: RefObject<HTMLDivElement | null>
  dropRef: RefObject<() => void>
  live: RefObject<Required<Pick<FuzzyCritterFooterProps, "sound" | "volume">> &
    Pick<FuzzyCritterFooterProps, "onDrop" | "onCritterClick">>
  setReady: (ready: boolean) => void
}

export function mountCritters({
  root, stage, wordRef, hazeRef, dropRef, live, setReady,
  critters, gravity, bounce, wind, density, idleHops, curve,
}: SceneOptions) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  let gl: THREE.WebGLRenderer
  delete stage.dataset.unavailable
  try {
    gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" })
  } catch {
    stage.dataset.unavailable = "true"
    return // no WebGL: the footer still works, just without its residents
  }
  gl.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
  gl.setClearColor(0x000000, 0)
  gl.domElement.className = "fcf-canvas"
  stage.appendChild(gl.domElement)
  const scene = new THREE.Scene()
  const cam = new THREE.OrthographicCamera(0, 1, 1, 0, -2000, 2000)
  cam.position.z = 1000
  const world: World = { w: 1, h: 1, floor: 10, gravity, bounce }
  let unit = 100

  const place = () => {
    const row = root.querySelector(".fcf-bottom") as HTMLElement | null
    const word = wordRef.current, haze = hazeRef.current
    if (row) {
      const top = row.offsetTop + row.offsetHeight + 6
      stage.style.top = top + "px"
      if (haze) {
        haze.style.top = top + "px"
        haze.style.height = Math.max(36, (word ? word.offsetTop : top + 150) - top - 4) + "px"
      }
    }
    world.w = Math.max(1, stage.clientWidth)
    world.h = Math.max(1, stage.clientHeight)
    gl.setSize(world.w, world.h, false)
    cam.right = world.w
    cam.top = world.h
    cam.updateProjectionMatrix()
    unit = unitFor(world.w)
    world.floor = floorFor(unit)
  }
  place()

  const key = new THREE.DirectionalLight(0xfff5e7, 2.25)
  key.position.set(-4, 7, 5)
  scene.add(key, new THREE.HemisphereLight(0xffffff, 0xffddda, 1.7))
  const clock = { value: 0 }
  const windU = { value: reduced ? 0 : wind }
  const sun = { value: key.position.clone().normalize() }
  const blob = (() => {
    const c = document.createElement("canvas")
    c.width = c.height = 64
    const x = c.getContext("2d")
    if (x) {
      const g = x.createRadialGradient(32, 32, 2, 32, 32, 32)
      g.addColorStop(0, "rgba(20,20,30,0.34)")
      g.addColorStop(0.5, "rgba(20,20,30,0.14)")
      g.addColorStop(1, "rgba(20,20,30,0)")
      x.fillStyle = g
      x.fillRect(0, 0, 64, 64)
    }
    return new THREE.CanvasTexture(c)
  })()
  const card = strandCard()
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff })
  const strands = Math.round(10000 * Math.max(0.2, density) * (world.w < 640 ? 0.6 : 1))

  const bodies: Body[] = []
  const rigs: Rig[] = critters.map((spec, i) => {
    const k = Math.max(0.5, Math.min(1.8, spec.size ?? 1))
    const equipment = spec.shape === "tablet" ? null : clinicModel(spec.shape)
    const geo = equipment?.body ?? tabletGeometry()
    geo.computeBoundingBox()
    const front = geo.boundingBox ? geo.boundingBox.max.z : 0.3
    const yaw = -0.22 + hash(i * 3.3) * 0.3
    const reach = Math.max(.81, halfWidth(geo, 0.16, yaw) + 0.2) // on-screen half-width, longest (curled) fur included
    const tablet = spec.shape === "tablet"
    const core = new THREE.Mesh(geo,
      new THREE.MeshStandardMaterial({ color: spec.colors[0], roughness: .65 }))
    const [er, el, tilt, gap] = EYES[spec.eyes]
    const eyeY = equipment?.eyeY ?? .04
    const clear = er + el / 2 + 0.09

    // fur roots sampled over the body; strands near the eyes are trimmed so the eyes sit in a dip
    const sampler = new MeshSurfaceSampler(core).build()
    const roots = new Float32Array(strands * 3), nrms = new Float32Array(strands * 3), hair = new Float32Array(strands * 4)
    const p = new THREE.Vector3(), n = new THREE.Vector3()
    for (let s = 0; s < strands; s++) {
      const seed = s * 7.13 + i * 97
      sampler.sample(p, n)
      n.normalize()
      let len = 0.15 * (0.86 + hash(seed + 3.1) * 0.28)
      len *= .5
      if (tablet) len *= THREE.MathUtils.smoothstep(Math.abs(p.x), .03, .14)
      if (n.z > 0.4 && p.z > front - 0.2) {
        const d = Math.min(Math.hypot(p.x - gap, p.y - eyeY), Math.hypot(p.x + gap, p.y - eyeY))
        if (d < clear) len *= 0.08 + 0.92 * (d / clear) ** 2
      }
      const bend = n.z > 0.55 ? (0.42 + hash(seed + 7.9) * 0.36) * Math.min(1, len / 0.12) : (hash(seed + 7.9) - 0.5) * 0.38
      roots.set([p.x, p.y, p.z], s * 3)
      nrms.set([n.x, n.y, n.z], s * 3)
      hair.set([hash(seed + 5.3) * Math.PI * 2, len, bend, hash(seed + 9.2)], s * 4)
    }
    const fg = new THREE.InstancedBufferGeometry()
    fg.setAttribute("position", new THREE.Float32BufferAttribute(card.pos, 3))
    fg.setIndex(card.idx)
    fg.setAttribute("aRoot", new THREE.InstancedBufferAttribute(roots, 3))
    fg.setAttribute("aNrm", new THREE.InstancedBufferAttribute(nrms, 3))
    fg.setAttribute("aHair", new THREE.InstancedBufferAttribute(hair, 4))
    fg.instanceCount = strands
    const u = { uJolt: { value: 0 }, uStroke: { value: 0 }, uHand: { value: new THREE.Vector3(9, 9, 9) } }
    // ShaderMaterial skips the output transform, so hand it display-space colours
    const disp = (c: THREE.Color) => c.clone().convertLinearToSRGB()
    const fur = new THREE.Mesh(
      fg,
      new THREE.ShaderMaterial({
        vertexShader: FUR_VERT,
        fragmentShader: FUR_FRAG,
        side: THREE.DoubleSide,
        uniforms: { uTime: clock, uWind: windU, uSun: sun, uRoot: { value: disp(darker(spec.colors[0], 0.2)) }, uMid: { value: disp(new THREE.Color(spec.colors[0])) }, uTip: { value: disp(new THREE.Color(spec.colors[1])) }, ...u },
      }),
    )
    fur.frustumCulled = false

    const face = new THREE.Group()
    face.position.set(0, eyeY, front + (spec.shape === "bandage" ? .14 : .07))
    const pill = new THREE.CapsuleGeometry(er, el, 6, 16)
    const eyes: THREE.Group[] = [], pupils: THREE.Mesh[] = []
    for (const side of [-1, 1]) {
      const lid = new THREE.Group()
      lid.position.x = side * gap
      const m = new THREE.Mesh(pill, white)
      m.rotation.z = -tilt
      m.scale.z = 0.45
      lid.add(m)
      face.add(lid)
      eyes.push(lid)
      pupils.push(m)
    }
    const inner = new THREE.Group()
    inner.add(core, fur, face)
    if (tablet) {
      const score = new THREE.Mesh(
        new THREE.CylinderGeometry(.572, .572, .23, 72),
        new THREE.MeshStandardMaterial({ color: "#b8730b" })
      )
      score.rotation.x = Math.PI / 2
      inner.add(score)
    }
    if (equipment) {
      inner.add(equipment.model)
    }
    inner.rotation.set(0.16, yaw, equipment?.angle ?? 0)
    const outer = new THREE.Group()
    outer.add(inner)
    outer.scale.setScalar(unit * k)
    scene.add(outer)
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false }))
    shadow.position.z = -900
    shadow.visible = false
    scene.add(shadow)
    bodies.push(makeBody(unit * 0.68 * k, unit * reach * k))
    return { shape: spec.shape, reach, outer, inner, eyes, pupils, shadow, u, k, yaw, spin: 0, spinV: 0, sq: 0, sqV: 0, jx: 0, jy: 0, jvx: 0, jvy: 0, blinkAt: 1 + hash(i * 5.5) * 4, blink: -1, lastThud: 0 }
  })

  // ---- sound: tiny synthesised blips, only after a gesture ----
  let audio: AudioContext | null = null
  const wake = () => {
    if (!live.current.sound) return
    try {
      if (!audio) audio = new AudioContext()
      if (audio.state === "suspended") void audio.resume()
    } catch {
      audio = null
    }
  }
  const blip = (from: number, to: number, dur: number, gain: number, type: OscillatorType = "sine") => {
    if (!audio || audio.state !== "running" || !live.current.sound) return
    const t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain()
    const peak = Math.max(0, Math.min(1, live.current.volume)) * gain
    o.type = type
    o.frequency.setValueAtTime(from, t)
    o.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + dur)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(peak, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g).connect(audio.destination)
    o.start(t)
    o.stop(t + dur + 0.02)
  }
  const timers: number[] = []
  const later = (ms: number, fn: () => void) => { timers.push(window.setTimeout(fn, ms)) }

  // ---- dropping in ----
  const drop = () => {
    timers.forEach(clearTimeout)
    timers.length = 0
    if (reduced) {
      restInRow(bodies, world)
      requestFrame()
      live.current.onDrop?.()
      return
    }
    const start = performance.now()
    bodies.forEach((b, i) => {
      const at = i * 260 + Math.random() * 120
      if (!b.live) {
        b.y = -9999
        later(at, () => dropIn(i))
        return
      }
      // already here: hop up and out through the haze first, never blink out; drop back in on the same cadence
      later(i * 70, () => {
        if (held === i) release()
        b.onFloor = false
        b.vy = 1.25 * Math.sqrt(2 * world.gravity * Math.max(0, world.h - b.y + b.r * 1.5 + 60))
        b.vx += (Math.random() - 0.5) * 120
        b.va += (Math.random() - 0.5) * 6
        leaving[i] = start + 520 + at
      })
    })
    live.current.onDrop?.()
  }
  const dropIn = (i: number) => {
    leaving[i] = 0
    dropStart(bodies[i], i, bodies.length, world, Math.random)
    const r = rigs[i]
    r.spin = (Math.random() - 0.5) * 2
    r.spinV = (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 4)
    r.sq = r.sqV = 0
  }
  const hopSpeed = (b: Body, fraction: number) => {
    const room = Math.max(0, world.h - world.floor - b.r * 2.3)
    return Math.sqrt(2 * world.gravity * room * fraction)
  }
  const leaving = bodies.map(() => 0)
  dropRef.current = drop
  let dropped = false
  const watch = () => {
    if (dropped) return
    const r = root.getBoundingClientRect()
    if (bendFor(r.top, r.height, window.innerHeight) <= 0.015 || r.bottom <= window.innerHeight + 2) {
      dropped = true
      later(curve && !reduced ? 260 : 0, drop)
    }
  }
  window.addEventListener("scroll", watch, { passive: true })
  window.addEventListener("resize", watch)

  // ---- pointer: gaze, brushing, grab, throw, click-to-hop ----
  let hx = -1e4, hy = -1e4, hvx = 0, hvy = 0, lastMove = 0
  let held = -1, grabAt = { x: 0, y: 0 }, moved = false
  const local = (e: PointerEvent) => {
    const r = stage.getBoundingClientRect()
    return { x: e.clientX - r.left, y: r.bottom - e.clientY }
  }
  const track = (e: PointerEvent) => {
    const p = local(e), now = performance.now(), dt = Math.max(8, now - lastMove) / 1000
    hvx = (p.x - hx) / dt
    hvy = (p.y - hy) / dt
    hx = p.x
    hy = p.y
    lastMove = now
    if (Math.abs(hvx) > 4000 || Math.abs(hvy) > 4000) hvx = hvy = 0
    if (held < 0) root.classList.toggle("fcf-over", bodyAt(bodies, p.x, p.y) >= 0)
  }
  const leave = () => {
    hx = hy = -1e4
    root.classList.remove("fcf-over")
  }
  const dragMove = (e: PointerEvent) => {
    track(e)
    if (Math.hypot(hx - grabAt.x, hy - grabAt.y) > 6) moved = true
  }
  const release = () => {
    window.removeEventListener("pointermove", dragMove)
    window.removeEventListener("pointerup", release)
    window.removeEventListener("pointercancel", release)
    root.classList.remove("fcf-grab")
    const i = held
    held = -1
    if (i < 0) return
    const b = bodies[i]
    b.held = false
    if (!moved) {
      // a click: hop
      b.vy = hopSpeed(b, 0.9)
      b.vx += (Math.random() - 0.5) * 300
      b.va += (Math.random() - 0.5) * 9
      b.onFloor = false
      blip(220, 520, 0.12, 0.35)
      later(90, () => blip(520, 240, 0.18, 0.25))
      live.current.onCritterClick?.(rigs[i].shape)
    } else {
      const v = Math.hypot(b.vx, b.vy), cap = 2600
      if (v > cap) { b.vx *= cap / v; b.vy *= cap / v }
    }
  }
  const grab = (e: PointerEvent) => {
    if (reduced || (e.target as Element).closest("a,button,input")) return
    const p = local(e), i = bodyAt(bodies, p.x, p.y)
    if (i < 0) return
    e.preventDefault()
    wake()
    blip(520, 980, 0.07, 0.35)
    held = i
    bodies[i].held = true
    grabAt = p
    moved = false
    hx = p.x
    hy = p.y
    root.classList.add("fcf-grab")
    window.addEventListener("pointermove", dragMove)
    window.addEventListener("pointerup", release)
    window.addEventListener("pointercancel", release)
  }
  root.addEventListener("pointermove", track)
  root.addEventListener("pointerleave", leave)
  root.addEventListener("pointerdown", grab)

  const ro = new ResizeObserver(() => {
    const previousWidth = world.w
    place()
    bodies.forEach((b, i) => {
      b.r = unit * 0.68 * rigs[i].k
      b.wall = unit * rigs[i].reach * rigs[i].k
      b.x = Math.min(world.w - b.wall, Math.max(b.wall, b.x * world.w / previousWidth))
      if (b.live && b.y - b.r < world.floor) b.y = world.floor + b.r
    })
    if (reduced && dropped) {
      restInRow(bodies, world)
      requestFrame()
    }
  })
  ro.observe(stage)
  ro.observe(root)

  // ---- frame loop, paused off screen ----
  let onScreen = false, raf = 0, last = performance.now(), time = 0, nextHop = 4
  const handLocal = new THREE.Vector3()
  const frame = (now: number) => {
    raf = 0
    if (!onScreen) return
    const dt = Math.min(0.033, (now - last) / 1000)
    last = now
    time += dt
    clock.value = time
    if (!reduced) {
      const hand = held >= 0 ? { x: hx, y: hy } : null
      // Settle into evenly spaced lanes in the order the user left them.
      if (!hand && bodies.every(b => b.live)) {
        const row = [...bodies].sort((a, b) => a.x - b.x)
        row.forEach((b, i) => {
          if (!b.onFloor) return
          const target = world.w * (i + .5) / row.length
          b.vx += ((target - b.x) * 24 - b.vx * 5) * dt
        })
      }
      for (let s = 0; s < 3; s++) {
        const hits = stepBodies(bodies, world, dt / 3, hand)
        hits.forEach((h, i) => {
          if (h <= 0) return
          const r = rigs[i]
          r.u.uJolt.value = h
          r.sqV -= h * 9
          r.jvy -= h * 2.4
          const t = performance.now()
          if (h >= 0.12 && t - r.lastThud > 140) {
            r.lastThud = t
            blip(150 - r.k * 30, 60, 0.16, 0.5 * h, "triangle")
          }
        })
      }
      // re-drop: a body that has left through the top (fur and all) waits off stage for its turn to fall back in
      leaving.forEach((at, i) => {
        const b = bodies[i]
        if (at <= 0 || !b.live) return
        if (b.y - b.r * 1.5 > world.h || now > at + 400) {
          b.live = false
          b.y = -9999
          b.vx = b.vy = 0
          leaving[i] = -1
          later(Math.max(0, at - now), () => dropIn(i))
        }
      })
    }
    const aware = hx > -1000
    bodies.forEach((b, i) => {
      const r = rigs[i]
      r.shadow.visible = b.live
      r.outer.visible = b.live
      if (!b.live) return
      if (!reduced) {
        // brushing past ruffles the fur and nudges the body
        if (held < 0 && aware && Math.hypot(b.x - hx, b.y - hy) < b.r * 1.05) {
          b.vx += hvx * 0.06
          if (hvy > 0) b.vy += hvy * 0.05
          b.va -= hvx * 0.0006
          r.inner.worldToLocal(handLocal.set(hx, hy, unit * 0.5))
          r.u.uHand.value.copy(handLocal)
          r.u.uStroke.value = Math.min(1, r.u.uStroke.value + 0.2)
        }
        r.u.uStroke.value *= Math.pow(0.05, dt)
        r.u.uJolt.value *= Math.pow(0.03, dt)
        // blink every 2–6 s, 150 ms
        if (r.blink < 0 && time > r.blinkAt) r.blink = 0
        let lid = 1
        if (r.blink >= 0) {
          r.blink += dt / 0.15
          lid = 1 - Math.sin(Math.min(1, r.blink) * Math.PI) * 0.9
          if (r.blink >= 1) { r.blink = -1; r.blinkAt = time + 2 + Math.random() * 4 }
        }
        r.eyes.forEach((g) => (g.scale.y = lid))
        // eyes follow the pointer (in the body's own frame) and jiggle on landings
        const dx = aware ? hx - b.x : 0, dy = aware ? hy - b.y : 0, dist = Math.hypot(dx, dy) || 1
        const reach = aware ? Math.min(1, dist / 220) : 0
        const ca = Math.cos(-b.a), sa = Math.sin(-b.a)
        const gx = ((dx / dist) * ca - (dy / dist) * sa) * reach, gy = ((dx / dist) * sa + (dy / dist) * ca) * reach
        r.jvx += (-r.jx * 140 - r.jvx * 7 - b.vx * 0.0009) * dt
        r.jvy += (-r.jy * 140 - r.jvy * 7 - b.vy * 0.0009) * dt
        r.jx += r.jvx * dt
        r.jy += r.jvy * dt
        const range = 0.035
        r.pupils.forEach((m) => {
          let tx = gx * range + r.jx * range * 3, ty = gy * range + r.jy * range * 3
          const l = Math.hypot(tx, ty)
          if (l > range) { tx *= range / l; ty *= range / l }
          m.position.x += (tx - m.position.x) * Math.min(1, dt * 14)
          m.position.y += (ty - m.position.y) * Math.min(1, dt * 14)
        })
        r.inner.rotation.x = 0.16 - gy * 0.12
        r.inner.rotation.y = r.yaw + r.spin + gx * 0.18
        if (b.onFloor || b.y - b.r < world.floor + 3) r.spinV += (-r.spin * 60 - r.spinV * 9) * dt
        else r.spinV *= 1 - 0.3 * dt
        r.spin += r.spinV * dt
        // stretch while falling, squash on landing
        const target = b.onFloor ? 0 : Math.min(0.14, Math.abs(b.vy) / 6000)
        r.sqV += ((target - r.sq) * 220 - r.sqV * 11) * dt
        r.sq += r.sqV * dt
      }
      const breath = reduced ? 1 : 1 + Math.sin(time * 2 + b.r) * 0.015
      const sy = breath * (1 + r.sq), sx = (2 - breath) * (1 - r.sq * 0.55)
      r.outer.position.set(b.x, b.y - (1 - sy) * b.r * 0.55, 0)
      r.outer.rotation.z = b.a
      r.outer.scale.set(unit * r.k * sx, unit * r.k * sy, unit * r.k)
      const lift = Math.max(0, b.y - b.r - world.floor)
      r.shadow.position.set(b.x, world.floor - 1, -900)
      r.shadow.scale.set(b.r * 2.1 * (1 - Math.min(0.55, lift / 500)), b.r * 0.42, 1)
      ;(r.shadow.material as THREE.MeshBasicMaterial).opacity = 0.9 - Math.min(0.75, lift / 420)
    })
    hvx *= 0.6
    hvy *= 0.6
    if (idleHops && !reduced && time > nextHop) {
      nextHop = time + 3.5 + Math.random() * 3
      const resting = bodies.filter((b) => b.live && b.onFloor && !b.held)
      const b = resting[Math.floor(Math.random() * resting.length)]
      if (b) { b.vy = hopSpeed(b, .45 + Math.random() * .2); b.va += (Math.random() - 0.5) * 5 }
    }
    gl.render(scene, cam)
    if (!reduced) raf = requestAnimationFrame(frame)
  }
  function requestFrame() {
    if (onScreen && !raf) {
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
  }
  const io = new IntersectionObserver(([en]) => {
    onScreen = en.isIntersecting
    if (onScreen) { setReady(true); watch() }
    requestFrame()
  }, { threshold: [0, 0.2, 0.4] })
  io.observe(root)

  return () => {
    timers.forEach(clearTimeout)
    cancelAnimationFrame(raf)
    io.disconnect()
    ro.disconnect()
    window.removeEventListener("scroll", watch)
    window.removeEventListener("resize", watch)
    root.removeEventListener("pointermove", track)
    root.removeEventListener("pointerleave", leave)
    root.removeEventListener("pointerdown", grab)
    window.removeEventListener("pointermove", dragMove)
    window.removeEventListener("pointerup", release)
    window.removeEventListener("pointercancel", release)
    root.classList.remove("fcf-over", "fcf-grab")
    scene.traverse((o) => {
      const m = o as THREE.Mesh
      m.geometry?.dispose()
      const mat = m.material as THREE.Material | THREE.Material[] | undefined
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose())
      else mat?.dispose()
    })
    blob.dispose()
    gl.dispose()
    gl.forceContextLoss()
    gl.domElement.remove()
    if (audio) void audio.close()
    setReady(false)
  }
}
