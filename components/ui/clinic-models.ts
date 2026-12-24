import * as THREE from "three"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"

export type Equipment = "syringe" | "bottle" | "kit" | "thermometer" | "bandage"

export function clinicModel(shape: Equipment) {
  // Only the main body receives fur. Keep markings and hardware smooth.
  const model = new THREE.Group()
  const white = "#fff9ee", red = "#ef454f", ink = "#203653"
  function part(geometry: THREE.BufferGeometry, color: string, y: number, z = 0, x = 0) {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.32 }))
    mesh.position.set(x, y, z)
    model.add(mesh)
    return mesh
  }
  function box(w: number, h: number, d: number, radius: number, color: string, y: number, z = 0, x = 0) {
    return part(new RoundedBoxGeometry(w, h, d, 3, radius), color, y, z, x)
  }
  function cylinder(r: number, h: number, color: string, y: number) {
    return part(new THREE.CylinderGeometry(r, r, h, 32), color, y)
  }
  function cross(color: string, y: number, z: number, size = .42) {
    box(size, size / 3, .045, .02, color, y, z)
    box(size / 3, size, .05, .02, color, y, z)
  }


  switch (shape) {
    case "syringe": {
      const body = new THREE.CylinderGeometry(.255, .255, .82, 40)
      cylinder(.021, .31, "#647998", -.815)
      cylinder(.097, .21, "#a52f63", -.54)
      cylinder(.18, .08, white, -.44)
      cylinder(.102, .34, white, .61)
      box(.76, .085, .45, .04, white, .44)
      box(.52, .13, .37, .05, "#b83572", .81)
      for (let i = 0; i < 4; i++) {
        box(i % 2 ? .11 : .21, .031, .035, .012, ink, -.33 + i * .08, .308, -.05)
      }
      return { body, model, angle: .77, eyeY: .15 }
    }
    case "bottle": {
      const body = new THREE.CylinderGeometry(.43, .43, .91, 48).translate(0, -.16, 0)
      cylinder(.32, .2, "#2763ae", .37)
      cylinder(.409, .24, white, .56)
      for (let i = 0; i < 28; i++) {
        const a = i * Math.PI / 14
        box(.03, .19, .03, .01, "#b0c7e5", .56, .409 * Math.cos(a), .409 * Math.sin(a))
      }
      cylinder(.503, .36, white, -.339)
      cross(red, -.34, .51, .27)
      return { body, model, angle: -.08, eyeY: .063 }
    }
    case "kit": {
      const body = new RoundedBoxGeometry(1.22, .93, .52, 4, .14).translate(0, -.13, 0)
      for (const x of [-.26, .26]) box(.12, .29, .17, .045, ink, .48, 0, x)
      box(.64, .13, .17, .055, ink, .62)
      cross(white, -.303, .337)
      return { body, model, angle: 0, eyeY: .112 }
    }
    case "thermometer": {
      const body = new RoundedBoxGeometry(.509, 1.08, .31, 5, .15).translate(0, .21, 0)
      box(.17, .47, .17, .08, white, -.54)
      cylinder(.078, .21, "#687992", -.825)
      box(.338, .387, .065, .03, ink, .456, .217)
      box(.066, .25, .025, .01, "#ff9c42", .44, .26)
      part(new THREE.SphereGeometry(.062, 20, 12), "#ff9c42", .344, .26)
      part(new THREE.SphereGeometry(.068, 20, 12), white, -.207, .213)
      return { body, model, angle: -.69, eyeY: .048 }
    }
    case "bandage": {
      const body = new RoundedBoxGeometry(.67, 1.48, .19, 5, .095)
      box(.561, .57, .103, .051, "#8054cc", 0, .148)
      for (const x of [-.16, 0, .16]) {
        for (const y of [-.567, -.411, .411, .567]) {
          part(new THREE.SphereGeometry(.039, 12, 8), "#583495", y, .157, x)
        }
      }
      return { body, model, angle: .78, eyeY: 0 }
    }
  }
}
