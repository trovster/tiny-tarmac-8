import { Group, Mesh, MeshBasicMaterial } from 'three'
import type { BufferGeometry, Object3D } from 'three'
import type { Item } from './game/Shift'
import { KINDS } from './game/Traffic'
import type { Kind, Mover } from './game/Traffic'
import type { Tractor } from './game/Tow'
import { clamp, CAPACITY, TUNING } from './game/Vehicle'
import type { Vehicle } from './game/Vehicle'
import { Batch, flat, shade } from './world/Shapes'

const RED = 0xdf3b30
export const DARK = 0x26272d, STEEL = 0x8f949c, CREAM = 0xf3ead6, GLASS = 0x2c3f4d
/** How far the bed and cab stand above the chassis (m), and the underside of the bed in the body's own frame. */
const RAISE = 0.4, UNDER = 0.85, WHEEL = 0.52
export const paint = flat() // shared by everything that moves
/** Moving things are lifted and warmed at night, so the truck and its boxes still stand out. */
export const vehicleMood = (glow: number) => { paint.color.setRGB(1 + glow * 2.4, 1 + glow * 1.5, 1 + glow * 0.5) }
const lamps = { head: new MeshBasicMaterial({ color: 0xfff2cf }), tail: new MeshBasicMaterial({ color: 0x7a1d1a }) }
export const solid = (b: Batch) => b.mesh(paint)

export function wheel(r: number, w: number, hub: number) {
  const b = new Batch()
  b.cylinder(DARK, r, w, { x: -w / 2, rz: -Math.PI / 2 }, 14).cylinder(hub, r * 0.55, w + 0.05, { x: -w / 2 - 0.025, rz: -Math.PI / 2 }, 8).box(STEEL, w + 0.08, r * 0.9, 0.12, { y: -r * 0.45 })
  return b.geometry()
}
/** Where each bale sits on the bed: [x, y, z, size, turn]. Bigger ones at the bottom, so all five show from above. Hens would rather all sit on the floor. */
const SLOTS: Record<Item['kind'], [number, number, number, number, number][]> = {
  bale: [[0, 1.12, -2.45, 2.15, 0.02], [0, 1.12, -0.15, 2.15, -0.03], [0.08, 2.3, -2.2, 1.72, 0.2], [-0.05, 2.3, -0.3, 1.66, -0.16], [0.02, 3.3, -1.25, 1.36, 0.42]],
  hen: [[0.66, 1.12, -2.85, 1.7, 0.4], [-0.62, 1.12, -2.45, 1.7, -0.3], [0.6, 1.12, -1.05, 1.7, -0.2], [-0.64, 1.12, -0.6, 1.7, 0.25], [0.56, 1.12, 0.65, 1.7, 0.1]],
}
const LAYER = { bale: [0, 0, 1, 1, 2], hen: [0, 0, 0, 0, 0] }
const slotOf = (i: number, kind: Item['kind']) => SLOTS[kind][clamp(i, 0, CAPACITY - 1)]
export const boxSize = (i: number, kind: Item['kind']) => slotOf(i, kind)[3]

export const STRAW = 0xe9bd4e
export const STRAWS = [STRAW, 0xdcae45, 0xf0c95f, 0xd9a83c, 0xe6b84c]
export const FEATHERS = [0xf6f1e4, 0xb5683a, 0x5a5766, 0xe3a54a, 0xe9d8b4]
const items = new Map<string, BufferGeometry>()
let wrapped = false
/** Ties a red ribbon round every bale, or takes them off. Only affects what is made afterwards. */
export const wrapBales = (on: boolean) => { wrapped = on }

function bale(b: Batch, look: number, w: number) {
  const c = STRAWS[look], h = w * 0.52, d = w * 0.72
  b.box(c, w, h, d).box(shade(c, 1.08), w * 0.96, 0.03, d * 0.94, { y: h })
  for (let i = 0; i < 16; i++) { const u = ((i * 37) % 16) / 16 - 0.47, v = ((i * 23) % 16) / 16 - 0.47; b.box(shade(c, i % 3 ? 0.84 : 1.2), w * 0.17, 0.025, w * 0.03, { x: u * w * 0.86, y: h + 0.03, z: v * d * 0.9, ry: i * 1.7 }) } // loose straw
  for (const s of [-1, 1]) b.box(shade(c, 0.86), w * 0.02, h * 0.86, d * 0.9, { x: s * w * 0.505, y: h * 0.07 })
  if (!wrapped) { for (const x of [-0.24, 0.24]) b.box(0x8a5a2c, w * 0.045, h + 0.05, d + 0.04, { x: x * w }); return }
  b.box(0x3f9a5f, w * 0.13, h + 0.06, d + 0.05).box(0x3f9a5f, w + 0.05, h + 0.06, w * 0.13)
  for (const s of [-1, 1]) b.cone(0xf6f1e4, w * 0.12, w * 0.26, { x: s * w * 0.2, y: h + w * 0.08, z: -s * w * 0.05, rz: s * Math.PI / 2, ry: 0.4, sx: 0.6 }, 6)
}
/** A chicken facing +z, `w` long. Without wings, they are added separately so that they can flap. */
export function hen(b: Batch, look: number, w: number, wings = true) {
  const c = FEATHERS[look], dark = shade(c, 0.8)
  b.blob(c, 0.32 * w, { y: 0.42 * w, sz: 1.22, sy: 0.92 }, 2).blob(shade(c, 1.06), 0.24 * w, { y: 0.44 * w, z: 0.16 * w })
  for (const k of [-1, 0, 1]) b.box(k ? dark : c, 0.1 * w, 0.42 * w, 0.2 * w, { x: k * 0.09 * w, y: 0.42 * w, z: -0.32 * w, rx: -0.85, rz: k * 0.2 })
  b.blob(c, 0.15 * w, { y: 0.68 * w, z: 0.3 * w, sy: 1.3 }).blob(c, 0.145 * w, { y: 0.84 * w, z: 0.36 * w })
  b.box(0xe2483a, 0.06 * w, 0.14 * w, 0.24 * w, { y: 0.93 * w, z: 0.34 * w }).box(0xe2483a, 0.09 * w, 0.1 * w, 0.05 * w, { y: 0.68 * w, z: 0.49 * w }).cone(0xf0912e, 0.065 * w, 0.17 * w, { y: 0.83 * w, z: 0.47 * w, rx: Math.PI / 2 }, 5)
  for (const s of [-1, 1]) {
    b.box(DARK, 0.03 * w, 0.045 * w, 0.045 * w, { x: s * 0.13 * w, y: 0.86 * w, z: 0.42 * w }).box(0xf0912e, 0.04 * w, 0.2 * w, 0.04 * w, { x: s * 0.12 * w }).box(0xf0912e, 0.12 * w, 0.02 * w, 0.17 * w, { x: s * 0.12 * w, z: 0.04 * w })
    if (wings) b.blob(dark, 0.22 * w, { x: s * 0.27 * w, y: 0.44 * w, z: -0.04 * w, sx: 0.4, sy: 0.75, sz: 1.25 })
  }
  return b
}
function itemGeometry({ kind, look }: Item, size: number) {
  const key = `${kind}${look},${size}${kind === 'bale' && wrapped}`
  let g = items.get(key)
  if (!g) { const b = new Batch(); (kind === 'bale' ? bale : hen)(b, look, size); items.set(key, g = b.geometry()) }
  return g
}
/** A bale or a hen, `size` across. */
export function itemMesh(item: Item, size: number) {
  const m = new Mesh(itemGeometry(item, size), paint)
  m.castShadow = m.receiveShadow = true
  return m
}

export class Truck {
  readonly root = new Group()
  private body = new Group()
  private wheels: Object3D[] = []
  private boxes: Mesh[]
  private beacons: Mesh
  private head: Mesh
  private tail: Mesh
  private spin = 0
  /** Extra lean of each layer of boxes (rad) and its speed: each follows the one below. */
  private stack = [0, 0, 0]
  private rate = [0, 0, 0]

  constructor() {
    const base = new Batch(), b = new Batch(), head = new Batch(), tail = new Batch(), lift = -0.92
    // Chassis: stays with the wheels while the body sways above it.
    base.box(DARK, 0.3, 0.16, 0.7, { y: 0.45, z: -3.8 }).box(DARK, 1.5, 0.3, 7, { y: 0.45 }).box(DARK, 2.7, 0.34, 0.3, { y: 0.4, z: 3.55 }).box(STEEL, 0.5, 0.45, 1.2, { x: 1.1, y: 0.35, z: 0.2 }).box(STEEL, 0.5, 0.45, 1.2, { x: -1.1, y: 0.35, z: 0.2 })
    // Bed: planks, side rails and a headboard.
    b.box(0x9b3029, 2.9, 0.22, 5.3, { y: 0.85, z: -1.1 })
    for (let i = 0; i < 9; i++) b.box(shade(0x9a7550, 0.9 + (i % 3) * 0.08), 0.29, 0.06, 5.1, { x: -1.24 + i * 0.31, y: 1.06, z: -1.1 })
    for (const s of [-1, 1]) {
      b.box(RED, 0.12, 0.5, 5.3, { x: s * 1.44, y: 1.05, z: -1.1 }).box(shade(RED, 0.72), 0.16, 0.08, 5.3, { x: s * 1.44, y: 1.55, z: -1.1 })
      for (let i = 0; i < 5; i++) b.box(shade(RED, 0.72), 0.17, 0.5, 0.14, { x: s * 1.45, y: 1.05, z: -3.6 + i * 1.25 })
    }
    b.box(RED, 2.9, 0.5, 0.12, { y: 1.05, z: -3.7 }).box(CREAM, 1.6, 0.26, 0.06, { y: 1.16, z: -3.78 })
    b.box(shade(RED, 0.8), 2.9, 1.5, 0.14, { y: 1.05, z: 1.5 })
    // Cab: a fat, round-shouldered box with a big windscreen.
    b.taper(RED, 2.94, 1.15, 2.1, 2.94, 2.1, { y: 0.7, z: 2.68 }).taper(GLASS, 2.84, 0.78, 2.1, 2.5, 1.0, { y: 1.85, z: 2.58 })
    b.taper(0x7fa3b0, 2.3, 0.64, 2.14, 2.06, 1.16, { y: 1.93, z: 2.62 }) // sky in the windscreen
    b.taper(RED, 2.58, 0.24, 1.24, 2.4, 1.02, { y: 2.6, z: 2.42 }).box(CREAM, 0.5, 0.03, 0.96, { y: 2.83, z: 2.42 }).box(CREAM, 2.96, 0.16, 2.12, { y: 1.5, z: 2.68 })
    for (const s of [-1, 1]) {
      b.box(RED, 0.12, 0.85, 0.12, { x: s * 1.32, y: 1.84, z: 3.52, rx: -0.6 }).box(RED, 0.12, 0.85, 0.12, { x: s * 1.3, y: 1.84, z: 1.75 })
      b.box(DARK, 0.4, 0.07, 0.07, { x: s * 1.62, y: 2.1, z: 3.3 }).box(DARK, 0.1, 0.5, 0.34, { x: s * 1.78, y: 1.8, z: 3.3 })
      head.box(0xffffff, 0.5, 0.3, 0.1, { x: s * 1.02, y: 0.98, z: 3.72 })
      tail.box(0xffffff, 0.42, 0.18, 0.08, { x: s * 1.15, y: 0.88, z: -3.78 })
    }
    b.box(DARK, 1.3, 0.42, 0.08, { y: 0.88, z: 3.73 }).cylinder(STEEL, 0.13, 2.1, { x: -1.22, y: 1.1, z: 1.68 }, 8).cylinder(DARK, 0.16, 0.2, { x: -1.22, y: 3.2, z: 1.68 }, 8)
    b.box(DARK, 1.5, 0.08, 0.34, { y: 2.84, z: 2.08 })
    b.box(DARK, 2, RAISE, 6.6, { y: UNDER - RAISE, z: -0.2 }) // the frame, never taller than the bed's floor
    const lights = new Batch()
    for (const s of [-1, 1]) lights.cylinder(0xff9d2e, 0.17, 0.2, { x: s * 0.55, y: 2.92, z: 2.08 }, 8)
    this.beacons = lights.mesh(new MeshBasicMaterial({ vertexColors: true }), false)
    this.head = head.mesh(lamps.head.clone(), false); this.tail = tail.mesh(lamps.tail.clone(), false)
    this.boxes = SLOTS.bale.map(() => new Mesh(undefined, paint))
    for (const m of this.boxes) m.castShadow = m.receiveShadow = true
    this.body.add(solid(b), this.head, this.tail, this.beacons, ...this.boxes)
    const chassis = solid(base), g = wheel(WHEEL, 0.44, CREAM)
    this.wheels = [[-1, TUNING.rearAxle], [1, TUNING.rearAxle], [-1, TUNING.frontAxle], [1, TUNING.frontAxle]].map(([s, z]) => {
      const pivot = new Group(), m = new Mesh(g, paint)
      m.castShadow = true; pivot.add(m); pivot.position.set(s * TUNING.wheelX, 0, z); return pivot
    })
    chassis.position.y = lift; this.body.position.y = lift + RAISE
    this.root.add(chassis, this.body, ...this.wheels)
  }
  /** World position of a box slot, for boxes hopping on and off. */
  slot(i: number, kind: Item['kind']) {
    const [x, y, z] = slotOf(i, kind)
    this.root.updateMatrixWorld()
    return this.body.localToWorld(this.root.position.clone().set(x, y, z))
  }
  /** Headlamps on or off. */
  lights(on: boolean) { (this.head.material as MeshBasicMaterial).color.set(on ? 0xfff2cf : 0x8f8b80) }
  /**
   * The highest a wheel's middle can be drawn: just under the bed as it leans. A hard sway would carry the wheels up through
   * the planks, so past this they sink into the road instead, which can't be seen from above. See "wheels" in tests/sim.test.mjs.
   */
  private ceiling(x: number) {
    const a = this.body.rotation.z, low = x - Math.sign(a) * 0.25 // the edge of the tyre that the bed comes down on
    return this.body.position.y + UNDER * Math.cos(a) + (low + UNDER * Math.sin(a)) * Math.tan(a) - WHEEL - 0.02
  }
  update(v: Vehicle, alpha: number, dt: number, load: Item[], time: number) {
    const { position, rotation } = v.interpolated(alpha)
    this.root.position.copy(position); this.root.quaternion.copy(rotation)
    this.body.rotation.z = v.roll - v.lean
    this.stack.forEach((_, i) => { // each layer chases the one below: further, and a little later
      const goal = (i ? this.stack[i - 1] : 0) + v.lean * 0.3
      this.rate[i] += ((goal - this.stack[i]) * 90 - this.rate[i] * 7) * dt
      this.stack[i] += this.rate[i] * dt
    })
    this.boxes.forEach((m, i) => {
      m.visible = i < load.length
      if (!m.visible) return
      const { kind } = load[i], [x, y, z, size, turn] = SLOTS[kind][i], layer = LAYER[kind][i], tilt = this.stack[layer], live = kind === 'hen'
      m.geometry = itemGeometry(load[i], size)
      // Hens fidget, and hop when the truck throws them about.
      m.position.set(x + Math.sin(tilt) * (live ? 0.3 : 0.5 + layer * 1.1), y + (live ? Math.abs(Math.sin(time * 9 + i * 2)) * Math.min(0.5, Math.abs(tilt) * 3) : 0), z)
      m.rotation.set(0, turn + (live ? Math.sin(time * 1.3 + i * 2.1) * 0.35 : 0), -tilt * 0.8)
    })
    this.spin += v.signedSpeed * dt / WHEEL
    this.wheels.forEach((w, i) => {
      w.position.y = Math.min(v.wheels[i].mount.y - v.wheels[i].length + 0.09, this.ceiling(w.position.x))
      w.rotation.set(0, i > 1 ? -v.steerAngle : 0, 0); w.children[0].rotation.x = this.spin
    })
    ;(this.tail.material as MeshBasicMaterial).color.set(v.reversing ? 0xffffff : v.braking ? 0xff4a3a : 0x7a1d1a)
    ;(this.beacons.material as MeshBasicMaterial).color.setScalar(v.boxes === CAPACITY || v.reversing ? 0.55 + 0.6 * Math.max(0, Math.sin(time * 9)) : 0.6)
  }
}

/** An old tractor facing +z, without its wheels. */
export function tractor(b: Batch, c: number, bonnet = true) {
  b.box(DARK, 0.9, 0.5, 3.4, { y: 0.6, z: 0.1 }).box(DARK, 1.9, 0.22, 0.24, { y: 0.9, z: -0.9 }).box(DARK, 1.5, 0.18, 0.2, { y: 0.46, z: 1.3 })
  if (bonnet) b.taper(c, 1.05, 0.75, 1.9, 0.9, 1.75, { y: 1.05, z: 1.05 }).box(shade(c, 0.72), 0.16, 0.05, 1.7, { y: 1.8, z: 1.05 })
  else b.box(0x4a4d55, 0.7, 0.55, 1.5, { y: 1.05, z: 1 }).box(STEEL, 0.5, 0.18, 0.5, { y: 1.6, z: 1.2 }).cylinder(0x8a5a2c, 0.16, 0.25, { y: 1.6, z: 0.6 }, 8)
  b.box(DARK, 0.92, 0.72, 0.1, { y: 1, z: 2 }).box(0xfff2cf, 0.2, 0.2, 0.08, { x: 0.32, y: 1.42, z: 2.04 }).box(0xfff2cf, 0.2, 0.2, 0.08, { x: -0.32, y: 1.42, z: 2.04 })
  b.cylinder(STEEL, 0.09, 1.3, { x: 0.38, y: 1.7, z: 1.3 }, 7).cylinder(DARK, 0.13, 0.4, { x: 0.38, y: 2.1, z: 1.3 }, 7)
  b.box(c, 1.3, 0.7, 1.1, { y: 0.95, z: -0.75 }).box(DARK, 0.7, 0.18, 0.6, { y: 1.6, z: -0.85 }).box(DARK, 0.7, 0.6, 0.14, { y: 1.65, z: -1.2 }).cylinder(DARK, 0.3, 0.07, { y: 1.95, z: -0.05, rx: -0.6 }, 10)
  for (const s of [-1, 1]) {
    b.box(c, 0.62, 0.12, 1.5, { x: s * 1.02, y: 2.02, z: -0.9 }).box(c, 0.62, 0.1, 0.7, { x: s * 1.02, y: 1.72, z: 0, rx: 0.75 }).box(c, 0.62, 0.1, 0.6, { x: s * 1.02, y: 1.7, z: -1.75, rx: -0.75 })
    for (const z of [-1.5, 0.1]) b.box(DARK, 0.08, 1.4, 0.08, { x: s * 0.62, y: 1.6, z })
  }
  b.box(CREAM, 1.55, 0.13, 1.95, { y: 3, z: -0.7 }).box(c, 0.5, 0.03, 1.8, { y: 3.13, z: -0.7 })
  return b
}
/** The wheels of a tractor: [side, z, radius, width]. */
const TYRES: [number, number, number, number][] = [[-1, -0.9, 1, 0.46], [1, -0.9, 1, 0.46], [-1, 1.35, 0.56, 0.32], [1, 1.35, 0.56, 0.32]]
export const PAINTS = [0x3f7fb8, 0x4a9a52, 0xe5862e, 0x2f9a96]
/** A broken tractor: its bonnet is up until somebody comes for it. */
export class TractorModel {
  readonly root = new Group()
  private body = new Group()
  private lid: Mesh
  private wheels: Mesh[]
  constructor(p: Tractor) {
    const c = PAINTS[p.index]
    this.lid = solid(new Batch().taper(c, 1.05, 0.3, 1.8, 0.9, 1.7, { z: 0.9 }).box(CREAM, 0.16, 0.03, 1.6, { y: 0.3, z: 0.9 }))
    this.lid.position.set(0, 1.55, 0.1)
    this.wheels = TYRES.map(([s, z, r, w]) => { const m = new Mesh(wheel(r, w, CREAM), paint); m.position.set(s * (r > 0.8 ? 1.02 : 0.8), r, z); m.castShadow = true; return m })
    this.body.add(solid(tractor(new Batch(), c, false)), this.lid); this.root.add(this.body, ...this.wheels)
  }
  update(p: Tractor, dt: number, time: number) {
    this.root.position.set(p.x, 0, p.z); this.root.rotation.y = p.yaw
    this.body.rotation.z = -p.roll; this.body.position.y = p.state === 'leaving' ? Math.abs(Math.sin(time * 30)) * 0.05 : 0
    this.lid.rotation.x += ((p.state === 'parked' || p.state === 'adrift' ? -0.95 : 0) - this.lid.rotation.x) * Math.min(1, dt * 9)
    this.wheels.forEach((m, i) => { m.rotation.x = p.rolled / TYRES[i][2] })
  }
}

type Build = (b: Batch, colour: number) => void
const BODIES: Record<Exclude<Kind, 'trailer'>, Build> = {
  plough(b, c) { // its tractor is ahead of the middle, with the plough behind
    b.offset = { x: 0, z: 1.35 }; tractor(b, c); b.offset = undefined
    b.box(0x5f6a72, 0.2, 0.2, 2.2, { y: 0.9, z: -2 }).box(0x5f6a72, 2.5, 0.2, 0.24, { y: 0.75, z: -2.4 }).box(0x5f6a72, 2.5, 0.2, 0.24, { y: 0.75, z: -3.3 })
    for (let i = 0; i < 4; i++) b.taper(STEEL, 0.16, 0.75, 0.75, 0.1, 0.25, { x: -1.05 + i * 0.7, y: 0.05, z: i % 2 ? -3.3 : -2.4, ry: 0.5 })
  },
  milk(b, c) {
    b.box(0x5b86c4, 2.4, 1.6, 1.8, { y: 0.5, z: 3.2 }).taper(GLASS, 2.3, 0.7, 1.6, 2, 1.1, { y: 2.1, z: 3.2 }).box(0x5b86c4, 2.1, 0.14, 1.1, { y: 2.8, z: 3.2 }).box(DARK, 2.2, 0.4, 8.2, { y: 0.5, z: -0.1 })
    b.cylinder(c, 1.24, 6, { y: 1.9, z: -3.9, rx: Math.PI / 2 }, 14)
    for (const [x, z, r] of [[0.2, -2.8, 0.7], [-0.4, -1.2, 0.55], [0.35, 0.4, 0.62], [-0.3, 1.3, 0.4]]) b.blob(DARK, r, { x, y: 2.72, z, sy: 0.72 }) // like a cow
    b.box(0x5b86c4, 0.5, 0.1, 5.2, { y: 3.12, z: -0.95 }); for (const z of [-2.7, -1.1, 0.4]) b.cylinder(STEEL, 0.28, 0.12, { y: 3.2, z }, 9)
  },
  rover(b, c) {
    b.box(c, 2, 0.75, 4.2, { y: 0.5 }).box(CREAM, 1.9, 0.75, 2.1, { y: 1.25, z: -0.95 }).taper(GLASS, 1.92, 0.62, 2.3, 1.75, 1.95, { y: 1.3, z: -0.85 }).box(CREAM, 1.8, 0.1, 2.3, { y: 1.95, z: -0.95 }).box(shade(c, 0.8), 1.3, 0.06, 1.2, { y: 1.26, z: 1.3 })
    b.cylinder(DARK, 0.42, 0.2, { y: 1.3, z: 1.25 }, 12).box(STEEL, 2.05, 0.2, 0.16, { y: 0.45, z: 2.15 }).box(STEEL, 2.05, 0.2, 0.16, { y: 0.45, z: -2.15 })
    for (const x of [-0.6, 0, 0.6]) b.box(DARK, 0.06, 0.05, 2.1, { x, y: 2.05, z: -0.95 }) // a roof rack, with a ladder
    b.box(0xb98a57, 0.5, 0.06, 2.6, { x: 0.35, y: 2.12, z: -0.9 })
  },
  quad(b, c) { // with a farmer in a flat cap
    b.box(c, 0.9, 0.4, 2.1, { y: 0.55 }).box(DARK, 0.6, 0.16, 1, { y: 0.95, z: -0.3 }).box(c, 1.6, 0.1, 0.65, { y: 0.85, z: 0.85 }).box(c, 1.6, 0.1, 0.7, { y: 0.85, z: -0.85 }).box(DARK, 1.1, 0.08, 0.08, { y: 1.25, z: 0.5 }).box(STEEL, 1.1, 0.08, 0.6, { y: 1, z: -1 })
    b.taper(0x54705a, 0.75, 0.8, 0.5, 0.6, 0.45, { y: 1.1, z: -0.3 }).blob(0xf0c9a4, 0.27, { y: 2.1, z: -0.25 }).cylinder(0x8a7350, 0.34, 0.14, { y: 2.22, z: -0.25 }, 10).box(0x8a7350, 0.5, 0.06, 0.3, { y: 2.22, z: 0.05 })
    for (const s of [-1, 1]) b.box(0x54705a, 0.18, 0.18, 0.8, { x: s * 0.42, y: 1.45, z: 0.1, rx: 0.35 })
  },
  combine(b, c) {
    b.box(c, 2.9, 1.5, 5.2, { y: 0.9, z: -1 }).box(shade(c, 0.8), 3, 0.3, 5.3, { y: 0.9, z: -1 }).box(DARK, 2.5, 0.12, 2.5, { y: 2.42, z: -0.6 }).box(0xe9bd4e, 2.3, 0.2, 2.3, { y: 2.42, z: -0.6 }).box(shade(c, 0.9), 2.2, 0.5, 1.4, { y: 2.4, z: -2.7 }).cylinder(STEEL, 0.12, 1, { x: 0.8, y: 2.8, z: -2.7 }, 7)
    b.box(CREAM, 1.9, 0.12, 1.7, { y: 3.4, z: 1.5 }).taper(GLASS, 1.8, 1.4, 1.6, 1.8, 1.5, { y: 2, z: 1.5 }).cylinder(c, 0.22, 4, { x: 1.62, y: 2.3, z: -3.3, rx: Math.PI / 2 }, 8)
    b.box(shade(c, 0.75), 1, 0.7, 1.4, { y: 0.6, z: 2.4, rx: 0.3 }).box(c, 4.4, 0.5, 0.6, { y: 0.35, z: 3 }).box(STEEL, 4.4, 0.08, 0.8, { y: 0.15, z: 3.5 }) // the header, with its reel
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; b.box(i % 2 ? CREAM : c, 4.1, 0.07, 0.14, { y: 0.95 + Math.sin(a) * 0.48, z: 3.65 + Math.cos(a) * 0.48 }) }
    for (const s of [-1, 1]) b.box(c, 0.12, 0.9, 1.4, { x: s * 2.2, y: 0.3, z: 3.4 })
  },
}
const TUG = 3, CART = -1.9 // metres ahead of the middle of a tractor and trailer
/** The other vehicles: oversized, and they sway too. */
export class TrafficModel {
  readonly root = new Group()
  private body = new Group()
  private wheels: Mesh[] = []
  private brakes: Mesh
  /** A tractor and its trailer, each following the lane by itself: how far ahead of the middle, and half its wheelbase. */
  private cars: { m: Group; ahead: number; half: number }[] = []
  private rolled = 0
  constructor(m: Mover) {
    const { length, width, axle } = KINDS[m.kind], head = new Batch(), tail = new Batch()
    const add = (to: Group, x: number, z: number, r: number, w = 0.34, hub = STEEL) => { const o = new Mesh(wheel(r, w, hub), paint); o.position.set(x, r, z); o.castShadow = true; o.userData.r = r; this.wheels.push(o); to.add(o) }
    const tyres = (to: Group, z: number) => { for (const [s, at, r, w] of TYRES) add(to, s * (r > 0.8 ? 1.02 : 0.8), at + z, r, w, CREAM) }
    const lights = (w: number, l: number, y = 0.75) => { for (const s of [-1, 1]) { head.box(0xffffff, 0.42, 0.24, 0.08, { x: s * (w / 2 - 0.36), y, z: l / 2 + 0.02 }); tail.box(0xffffff, 0.34, 0.2, 0.08, { x: s * (w / 2 - 0.3), y, z: -l / 2 - 0.02 }) } }
    if (m.kind === 'trailer') {
      const tug = new Group(), cart = new Group(), b = new Batch()
      tug.add(solid(tractor(new Batch(), m.colour))); tyres(tug, 0)
      b.box(0x9a7550, 2.3, 0.18, 4.8, { y: 0.95 }).box(DARK, 0.14, 0.14, 1.6, { y: 0.8, z: 3 })
      for (const z of [-2.35, 2.35]) b.box(0x7d5d43, 2.3, 0.9, 0.12, { y: 1.1, z })
      for (let i = 0; i < 6; i++) { b.offset = { x: i % 2 ? 0.55 : -0.55, y: 1.13, z: -1.5 + Math.floor(i / 2) * 1.5, ry: Math.PI / 2 + (i - 2.5) * 0.03 }; bale(b, i % 5, 1.4) }
      for (let i = 0; i < 2; i++) { b.offset = { x: 0, y: 1.88, z: -0.8 + i * 1.6, ry: 0.1 - i * 0.2 }; bale(b, i + 2, 1.4) }
      b.offset = undefined
      cart.add(solid(b)); for (const s of [-1, 1]) for (const z of [-0.9, 0.9]) add(cart, s * 1, z, 0.44)
      this.cars.push({ m: tug, ahead: TUG, half: 1.1 }, { m: cart, ahead: CART, half: 1.6 }); this.root.add(tug, cart)
      for (const s of [-1, 1]) tail.box(0xffffff, 0.3, 0.2, 0.08, { x: s * 0.9, y: 1.2, z: -2.45 })
      this.brakes = tail.mesh(lamps.tail.clone(), false); cart.add(this.brakes); return
    }
    const b = new Batch()
    BODIES[m.kind](b, m.colour)
    if (m.kind === 'plough') tyres(this.root, 1.35)
    else if (m.kind === 'combine') { for (const s of [-1, 1]) { add(this.root, s * 1.5, 1.2, 0.95, 0.6, CREAM); add(this.root, s * 1.2, -2.8, 0.55, 0.4, CREAM) } }
    else { const r = m.kind === 'milk' ? 0.48 : 0.42; lights(width, length, m.kind === 'quad' ? 0.6 : 0.75); for (const s of [-1, 1]) for (const z of [-axle, axle]) add(this.root, s * (width / 2 - 0.2), z, r) }
    this.body.add(solid(b)); this.root.add(this.body)
    this.brakes = tail.mesh(lamps.tail.clone(), false)
    this.body.add(head.mesh(lamps.head, false), this.brakes)
  }
  update(m: Mover, dt: number) {
    if (this.cars.length) for (const c of this.cars) {
      const a = m.path.at(m.s + c.ahead - c.half), b = m.path.at(m.s + c.ahead + c.half)
      c.m.position.set((a.x + b.x) / 2, 0, (a.z + b.z) / 2); c.m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z)
    } else { this.root.position.set(m.x, 0, m.z); this.root.rotation.y = m.yaw; this.body.rotation.z = -m.lean }
    this.rolled += m.v * dt
    for (const w of this.wheels) w.rotation.x = this.rolled / w.userData.r
    ;(this.brakes.material as MeshBasicMaterial).color.set(m.v < 0.3 ? 0xff4a3a : 0x7a1d1a)
  }
}
