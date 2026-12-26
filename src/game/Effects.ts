import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Quaternion, RingGeometry, Vector3 } from 'three'
import type { Object3D } from 'three'
import type { Thing } from '../world/Farm'
import { Batch, snowy } from '../world/Shapes'
import type { Vehicle } from './Vehicle'

const m4 = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3(), axis = new Vector3(), lean = new Quaternion()

/** Ring buffer of tyre marks: the oldest are overwritten. Black where a tyre slides, and a faint trail wherever the ground is soft. */
const MARKS = 2600
export class SkidMarks {
  readonly mesh: Mesh<BufferGeometry, MeshBasicMaterial>
  private positions = new Float32Array(MARKS * 12)
  private shades = new Float32Array(MARKS * 16)
  private next = 0
  private trails = new Map<number, { x: number; z: number; sx: number; sz: number }>()
  constructor() {
    const g = new BufferGeometry(), index: number[] = []
    for (let i = 0; i < MARKS; i++) index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3)
    g.setIndex(index); g.setAttribute('position', new BufferAttribute(this.positions, 3)); g.setAttribute('color', new BufferAttribute(this.shades, 4))
    this.mesh = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide }))
    this.mesh.frustumCulled = false
  }
  update(v: Vehicle) {
    v.wheels.forEach((w, key) => {
      const skid = w.skid >= 0.2, soft = w.surface.drag > 2
      if (!w.grounded || !skid && !soft) { this.trails.delete(key); return }
      const { x, z } = w.point, y = w.point.y + 0.068, last = this.trails.get(key)
      if (!last) { this.trails.set(key, { x, z, sx: 0, sz: 0 }); return }
      const dx = x - last.x, dz = z - last.z, d = Math.hypot(dx, dz)
      if (d < (skid ? 0.3 : 0.55)) return
      const sx = -dz / d * 0.19, sz = dx / d * 0.19, px = last.sx || sx, pz = last.sz || sz
      if (d < 3) {
        this.positions.set([last.x - px, y, last.z - pz, last.x + px, y, last.z + pz, x + sx, y, z + sz, x - sx, y, z - sz], this.next * 12)
        const c = soft ? [0.16, 0.13, 0.06, skid ? 0.42 : 0.22] : [0.02, 0.02, 0.025, 0.62]
        for (let i = 0; i < 4; i++) this.shades.set(c, this.next * 16 + i * 4)
        this.next = (this.next + 1) % MARKS
        this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.color.needsUpdate = true
      }
      this.trails.set(key, { x, z, sx, sz })
    })
  }
  clear() { this.positions.fill(0); this.trails.clear(); this.mesh.geometry.attributes.position.needsUpdate = true }
}

/** Chunky round puffs: tyre smoke, dust and sparks. */
const PUFFS = 120
export class Puffs {
  readonly mesh = new InstancedMesh(new IcosahedronGeometry(1, 1), new MeshLambertMaterial({ flatShading: true, emissive: 0xffffff, emissiveIntensity: 0.12 }), PUFFS)
  private list = Array.from({ length: PUFFS }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 9, life: 1, size: 0, fall: 0 }))
  private next = 0
  private colour = new Color()
  constructor() { this.mesh.frustumCulled = false; this.mesh.castShadow = true; for (let i = 0; i < PUFFS; i++) this.mesh.setColorAt(i, this.colour.set(0xffffff)); this.update(0) }
  add(x: number, y: number, z: number, colour: number, size: number, life: number, vx = 0, vy = 0.6, vz = 0, fall = 0) {
    const i = this.next; this.next = (i + 1) % PUFFS
    Object.assign(this.list[i], { x, y, z, vx, vy, vz, age: 0, life, size, fall })
    this.mesh.setColorAt(i, this.colour.set(colour)); this.mesh.instanceColor!.needsUpdate = true
  }
  burst(x: number, y: number, z: number, colours: number[], n: number, size: number, speed: number, fall = 9) {
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.8); this.add(x, y, z, colours[i % colours.length], size * (0.5 + Math.random()), 0.45 + Math.random() * 0.45, Math.cos(a) * v, 1 + Math.random() * speed * 0.7, Math.sin(a) * v, fall) }
  }
  update(dt: number) {
    this.list.forEach((o, i) => {
      o.age += dt
      const t = o.age / o.life
      if (t < 1) {
        o.x += o.vx * dt; o.y = Math.max(0.05, o.y + o.vy * dt); o.z += o.vz * dt; o.vy -= o.fall * dt
        if (!o.fall) { o.vx *= 1 - 2 * dt; o.vz *= 1 - 2 * dt }
      }
      const r = t < 1 ? o.size * (o.fall ? 1 - t * 0.7 : Math.sin(Math.PI * Math.min(1, t * 0.82 + 0.18))) : 0
      this.mesh.setMatrixAt(i, m4.compose(p.set(o.x, o.y, o.z), q.identity(), s.setScalar(r)))
    })
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

/** A picture made from a brightness (0 to 1) for each point (0 to 1 across and down), added to whatever it is drawn over. */
export function glow(w: number, h: number, colour: number, level: (u: number, v: number) => number) {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')!, image = ctx.createImageData(w, h)
  canvas.width = w; canvas.height = h
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = level((x + 0.5) / w, (y + 0.5) / h) * 255; image.data.set([v, v, v, 255], (y * w + x) * 4) }
  ctx.putImageData(image, 0, 0)
  return new MeshBasicMaterial({ map: new CanvasTexture(canvas), color: colour, transparent: true, blending: AdditiveBlending, depthWrite: false })
}

/** A fan of light on the road ahead of the truck. */
export function headlights() {
  const beam = (x: number, far: number) => { const spread = 0.05 + far * 0.2, across = Math.abs(x) / spread; return Math.exp(-across * across) }
  const material = glow(128, 256, 0xffdf9e, (u, v) => { const far = 1 - v; return Math.min(1, 0.42 * (beam(u - 0.44 + far * 0.08, far) + beam(u - 0.56 - far * 0.08, far)) * (1 - far) ** 1.5 * Math.min(1, far * 8)) })
  const m = new Mesh(new PlaneGeometry(17, 18).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0.14, 12.6), material)
  return m
}

/** Lampposts, signs, scarecrows and milk churns: they wobble when nudged, and go over when they are hit. Churns go for a roll as well. */
export class Things {
  readonly root = new Group()
  private things: Thing[]
  private lamps: InstancedMesh[]
  private pools: InstancedMesh
  private churns: InstancedMesh
  private crows: InstancedMesh
  private signs: (Object3D | undefined)[]
  private index: number[]
  private state: { tilt: number; speed: number; slide: number }[]
  private lit = 0
  /** sign: makes the board for a sign, standing at the origin and facing south. */
  constructor(things: Thing[], sign: (text: string) => Object3D) {
    this.things = things
    const count = { lamp: 0, sign: 0, scarecrow: 0, churn: 0 }
    this.index = things.map(o => count[o.kind]++)
    const b = new Batch(), h = new Batch(), c = new Batch(), w = new Batch() // the arm of a lamp reaches out over the lane, along +z
    b.cylinder(0x6b5140, 0.22, 0.4, {}, 7).cylinder(0x7d5d43, 0.13, 5, { y: 0.3 }, 7, 0.1).box(0x7d5d43, 0.13, 0.13, 1.7, { y: 5.1, z: 0.6 }).box(0x7d5d43, 0.1, 0.1, 1.1, { y: 4.65, z: 0.36, rx: -0.8 }).cylinder(0x3b4048, 0.42, 0.34, { y: 5, z: 1.4 }, 9, 0.12)
    h.cylinder(0xffffff, 0.3, 0.12, { y: 4.92, z: 1.4 }, 9)
    c.cylinder(0xb4bcc2, 0.33, 0.62, {}, 11).cylinder(0x98a1a8, 0.34, 0.08, { y: 0.14 }, 11).cylinder(0xb4bcc2, 0.33, 0.2, { y: 0.62 }, 11, 0.2).cylinder(0xa7b0b6, 0.2, 0.2, { y: 0.82 }, 11).cylinder(0xd5dadd, 0.25, 0.1, { y: 1 }, 11)
    for (const k of [-1, 1]) c.box(0x7f888f, 0.08, 0.24, 0.16, { x: k * 0.33, y: 0.5 })
    // Arms out, a turnip for a head, and somebody's best coat. It leans back a little so that its face can be seen.
    w.box(0x7d5d43, 0.14, 2, 0.14).box(0x7d5d43, 2.5, 0.12, 0.12, { y: 1.62 }).taper(0x5a7fb0, 1, 1.1, 0.55, 0.72, 0.42, { y: 0.85 }).box(0x4c6d9a, 1.95, 0.36, 0.4, { y: 1.5 }).box(0xd9493a, 0.8, 0.16, 0.5, { y: 1.9 })
    w.blob(0xeed9a0, 0.4, { y: 2.32, sy: 1.05 }).cylinder(0xc99a3c, 0.72, 0.1, { y: 2.52, z: -0.06, rx: -0.2 }, 11).cylinder(0xd9ab4a, 0.42, 0.44, { y: 2.56, z: -0.08, rx: -0.2 }, 9, 0.28).box(0x8a5a2c, 0.8, 0.09, 0.8, { y: 2.6, z: -0.08, rx: -0.2 })
    for (const k of [-1, 1]) w.box(0x26272d, 0.1, 0.12, 0.08, { x: k * 0.15, y: 2.32, z: 0.38 }).box(0xe2b04a, 0.42, 0.24, 0.3, { x: k * 1.14, y: 1.56 }).box(0xe2b04a, 0.24, 0.32, 0.24, { x: k * 0.24, y: 0.66 }).box(0xe5862e, 0.26, 0.28, 0.05, { x: k * 0.22, y: 1.1 + k * 0.12, z: 0.27 })
    w.cone(0xf0912e, 0.08, 0.3, { y: 2.2, z: 0.38, rx: Math.PI / 2 }, 5)
    this.lamps = [new InstancedMesh(b.geometry(), snowy(), count.lamp), new InstancedMesh(h.geometry(), new MeshBasicMaterial({ color: 0xd9d4c8 }), count.lamp)]
    this.pools = new InstancedMesh(new PlaneGeometry(17, 17).rotateX(-Math.PI / 2), pool(0xc27a34), count.lamp)
    this.churns = new InstancedMesh(c.geometry(), snowy(), count.churn)
    this.crows = new InstancedMesh(w.geometry(), snowy(), count.scarecrow)
    this.lamps[0].castShadow = this.churns.castShadow = this.crows.castShadow = true
    for (const m of [...this.lamps, this.pools, this.churns, this.crows]) m.frustumCulled = false
    this.signs = things.map(o => { if (o.kind !== 'sign') return; const m = sign(o.text ?? ''); m.matrixAutoUpdate = false; return m })
    this.state = things.map(() => ({ tilt: 0, speed: 0, slide: 0 }))
    this.root.add(...this.lamps, this.pools, this.churns, this.crows, ...this.signs.filter(m => m !== undefined))
    this.update(0, true)
  }
  /** glow: 0 by day, 1 at night. */
  mood(glow: number) {
    this.lit = glow; this.pools.visible = glow > 0
    ;(this.lamps[1].material as MeshBasicMaterial).color.set(glow ? 0xffe3a6 : 0xd9d4c8);(this.pools.material as MeshBasicMaterial).opacity = glow ** 2 // snow is bright already
    this.update(0, true)
  }
  update(dt: number, all = false) {
    let changed = all
    this.things.forEach((o, n) => {
      const t = this.state[n], i = this.index[n], churn = o.kind === 'churn'
      if (o.wobble) { t.speed += Math.min(3, o.wobble); o.wobble = 0 }
      if (!all && !o.down && !t.tilt && !t.speed) return
      if (o.down) { // over it goes, with one bounce
        if (churn) t.slide = Math.min(1, t.slide + dt * 1.6)
        if (t.tilt < 1.5 || t.speed < 0) {
          t.speed += (5 + 16 * Math.sin(Math.min(1.5, t.tilt))) * dt * (o.soft ? 2.5 : 1); t.tilt += t.speed * dt
          if (t.tilt > 1.5) { t.tilt = 1.5; t.speed = t.speed > 2 ? -t.speed * 0.28 : 0 }
        }
      } else {
        t.speed += (-t.tilt * 260 - t.speed * 3.2) * dt; t.tilt += t.speed * dt
        if (Math.abs(t.tilt) + Math.abs(t.speed) < 0.004) t.tilt = t.speed = 0
      }
      changed = true
      const face = o.kind === 'scarecrow' ? Math.sin(o.x) * 0.5 : o.facing // they all look south, more or less
      q.setFromAxisAngle(axis.set(0, 1, 0), face + t.slide * 5)
      lean.setFromAxisAngle(axis.set(o.dz, 0, -o.dx).normalize(), o.dx || o.dz ? t.tilt : 0)
      const far = t.slide * (2 - t.slide) * 3, y = churn ? Math.sin(Math.PI * t.slide) * 1.1 + (o.down ? 0.3 * t.slide : 0) : o.kind === 'scarecrow' && o.down ? 0.25 : 0
      m4.compose(p.set(o.x + o.dx * far, y, o.z + o.dz * far), lean.multiply(q), s.setScalar(churn ? 1.25 : o.kind === 'scarecrow' ? 1.3 : 1))
      if (churn) this.churns.setMatrixAt(i, m4)
      else if (o.kind === 'scarecrow') this.crows.setMatrixAt(i, m4)
      else if (o.kind === 'sign') { this.signs[n]!.matrix.copy(m4); this.signs[n]!.matrixWorldNeedsUpdate = true }
      else {
        this.lamps[0].setMatrixAt(i, m4); this.lamps[1].setMatrixAt(i, o.down ? m4.clone().scale(s.setScalar(0)) : m4)
        m4.compose(p.set(o.x + Math.sin(o.facing) * 1.6, 0.12, o.z + Math.cos(o.facing) * 1.6), q.identity(), s.setScalar(o.down || !this.lit ? 0 : 1))
        this.pools.setMatrixAt(i, m4)
      }
    })
    if (changed) for (const m of [...this.lamps, this.pools, this.churns, this.crows]) m.instanceMatrix.needsUpdate = true
  }
}
/** A round pool of light on the ground. */
export const pool = (colour: number) => glow(128, 128, colour, (u, v) => 0.8 * Math.max(0, 1 - Math.hypot(u - 0.5, v - 0.5) * 2) ** 1.8)

/** What the horn looks like: rings that spread out over the ground from the truck, as far as sheep can hear. */
export class Honk {
  readonly root = new Group()
  private rings: { m: Mesh<RingGeometry, MeshBasicMaterial>; age: number }[]
  private wait = 0
  private reach: number
  constructor(reach: number) {
    this.reach = reach
    this.rings = Array.from({ length: 5 }, () => { const m = new Mesh(new RingGeometry(0.93, 1, 56).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0xffbe3d, transparent: true, depthWrite: false })); m.visible = false; return { m, age: 9 } })
    this.root.add(...this.rings.map(r => r.m))
  }
  update(x: number, z: number, on: boolean, dt: number) {
    this.wait -= dt
    if (on && this.wait <= 0) { const r = this.rings.reduce((a, b) => b.age > a.age ? b : a); r.age = 0; r.m.position.set(x, 0.75, z); this.wait = 0.2 }
    for (const r of this.rings) { r.age += dt; const t = r.age / 0.85; r.m.visible = t < 1; r.m.scale.setScalar(3 + (this.reach - 3) * t * (2 - t)); r.m.material.opacity = 0.75 * (1 - t) }
  }
}
