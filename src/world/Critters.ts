import { Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3, Color } from 'three'
import type { Flock } from '../game/Flock'
import type { Loose } from '../game/Shift'
import { DARK, FEATHERS, hen, paint, solid } from '../models'
import { KENNEL, POND } from './Farm'
import type { Point } from './Farm'
import { Batch, shade } from './Shapes'

const FLEECE = 0xf7f1e2, FACE = 0x3a363b
const m4 = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3(), up = new Vector3(0, 1, 0), pitch = new Quaternion(), side = new Vector3(1, 0, 0)

function sheep(hat: boolean) {
  const b = new Batch().blob(FLEECE, 0.72, { y: 1.02, sz: 1.3, sy: 0.9 }, 2)
  for (const [x, y, z, r] of [[0.32, 1.38, 0.35, 0.42], [-0.32, 1.36, 0.1, 0.44], [0.26, 1.34, -0.45, 0.42], [-0.28, 1.36, -0.55, 0.38], [0, 1.45, -0.1, 0.42], [0.48, 1.05, -0.1, 0.38], [-0.48, 1.05, 0.3, 0.38], [0, 1.1, -0.85, 0.32]]) b.blob(shade(FLEECE, 0.94 + (x * 7 % 1) * 0.06), r, { x, y, z })
  b.blob(FACE, 0.29, { y: 1.2, z: 1.12, sz: 1.35, sx: 0.88 }, 2).blob(FLEECE, 0.26, { y: 1.45, z: 0.92, sy: 0.7 })
  for (const k of [-1, 1]) {
    b.box(FACE, 0.36, 0.09, 0.17, { x: k * 0.36, y: 1.27, z: 0.98, rz: -k * 0.35 }).box(0xffffff, 0.09, 0.1, 0.1, { x: k * 0.19, y: 1.32, z: 1.28 })
    for (const z of [-0.55, 0.5]) b.box(FACE, 0.17, 0.62, 0.17, { x: k * 0.34, z })
  }
  if (hat) b.cylinder(0xffffff, 0.3, 0.12, { y: 1.52, z: 0.98 }, 9).cone(0x3f9a5f, 0.27, 0.55, { y: 1.62, z: 0.98, rx: -0.5 }, 9).blob(0xffffff, 0.12, { y: 2.08, z: 0.7 })
  return b.geometry()
}
/** One chicken on the loose: it struts about, and flaps when it runs. */
class HenModel {
  readonly root = new Group()
  private wings: Mesh[]
  constructor(look: number, size: number) {
    this.wings = [-1, 1].map(k => { const m = solid(new Batch().blob(shade(FEATHERS[look], 0.8), 0.26 * size, { x: k * 0.2 * size, sx: 1, sy: 0.3, sz: 1.1 })); m.position.set(k * 0.22 * size, 0.52 * size, -0.02); return m })
    this.root.add(solid(hen(new Batch(), look, size, false)), ...this.wings)
  }
  update(b: Loose, time: number) {
    const { x, z, yaw, speed } = b.hen!, fast = speed > 3, pop = b.from ? 1 : Math.min(1, b.age * 3)
    this.root.visible = !b.from || b.age > 0.9
    this.root.position.set(x, fast ? 0.35 + Math.abs(Math.sin(time * 13)) * 0.55 : Math.abs(Math.sin(time * 7)) * Math.min(0.1, speed * 0.12), z)
    this.root.rotation.set(!fast && speed < 0.2 && Math.sin(time * 2.3 + b.id) > 0.35 ? 0.55 : 0, yaw, 0, 'YXZ'); this.root.scale.setScalar(pop * pop * (3 - 2 * pop))
    this.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (fast ? Math.sin(time * 38) * 1.1 : -1.1); w.position.y = fast ? 0.86 : 0.74 })
  }
}
const HEN = 1.75 // metres long. They are well fed

/** Everything with legs: flocks, hens on the run, the ducks and the dog. */
export class Critters {
  readonly root = new Group()
  private flock: InstancedMesh
  private hens = new Map<number, HenModel>()
  private ducks: Mesh[]
  private dog: Mesh
  private bark = 0
  constructor(flocks: Flock[], christmas: boolean) {
    const n = flocks.reduce((k, f) => k + f.sheep.length, 0)
    this.flock = new InstancedMesh(sheep(christmas), paint, n)
    this.flock.castShadow = this.flock.receiveShadow = true; this.flock.frustumCulled = false
    let i = 0
    for (const f of flocks) f.sheep.forEach((_, k) => this.flock.setColorAt(i++, new Color(k === 3 ? 0x6a6470 : 0xffffff).multiplyScalar(k === 3 ? 1 : 0.95 + (k % 3) * 0.05))) // there is always one
    const drake = (c: number) => new Batch().blob(c, 0.42, { y: 0.22, sz: 1.4, sy: 0.7 }).blob(c === 0xffffff ? c : 0x2f7d5b, 0.2, { y: 0.62, z: 0.5 }).cone(0xf0912e, 0.12, 0.28, { y: 0.58, z: 0.66, rx: Math.PI / 2, sy: 1, sx: 1.4 }, 6).box(shade(c, 0.85), 0.3, 0.12, 0.35, { y: 0.4, z: -0.6, rx: 0.5 })
    this.ducks = [0xffffff, 0x9a8468, 0xffffff, 0x9a8468, 0xffe27a, 0xffe27a, 0xffe27a].map((c, k) => { const m = solid(drake(c)); m.scale.setScalar(k > 3 ? 0.62 : 1.25); return m })
    const d = new Batch().blob(DARK, 0.42, { y: 0.55, z: -0.1, sz: 1.5 }).blob(0xffffff, 0.32, { y: 0.62, z: 0.42 }).blob(DARK, 0.3, { y: 1.05, z: 0.62 }).box(0xffffff, 0.14, 0.34, 0.5, { y: 0.98, z: 0.78 }).box(0xe5862e, 0.5, 0.1, 0.42, { y: 0.8, z: 0.52 }).box(DARK, 0.14, 0.14, 0.7, { y: 0.5, z: -0.95, rx: 0.5 })
    for (const k of [-1, 1]) d.box(DARK, 0.14, 0.24, 0.12, { x: k * 0.2, y: 1.26, z: 0.56 }).box(0xffffff, 0.14, 0.4, 0.14, { x: k * 0.2, z: 0.4 }).box(DARK, 0.14, 0.4, 0.14, { x: k * 0.2, z: -0.45 })
    this.dog = solid(d); this.dog.position.set(KENNEL.x - 2, 0, KENNEL.z + 1.6); this.dog.scale.setScalar(1.25)
    this.root.add(this.flock, this.dog, ...this.ducks)
  }
  update(flocks: Flock[], loose: Loose[], truck: Point, horn: boolean, time: number, dt: number) {
    let i = 0
    for (const f of flocks) for (const o of f.sheep) {
      const gait = o.steps * (o.v > 4 ? 1.3 : 3.2), lift = Math.min(1, o.v / 5), head = !o.v && Math.sin(time * 0.9 + i * 2.7) > 0.2 ? 0.14 : 0
      q.setFromAxisAngle(up, o.yaw).multiply(pitch.setFromAxisAngle(side, head + Math.sin(gait * 2) * 0.12 * lift - (o.y ? 0.25 : 0)))
      this.flock.setMatrixAt(i++, m4.compose(p.set(o.x, o.y + Math.abs(Math.sin(gait)) * (0.08 * Math.min(1, o.v) + 0.3 * lift), o.z), q, s.setScalar(1.12)))
    }
    this.flock.instanceMatrix.needsUpdate = true
    for (const [id, m] of this.hens) if (!loose.some(b => b.id === id)) { m.root.removeFromParent(); this.hens.delete(id) }
    for (const b of loose) if (b.hen) {
      let m = this.hens.get(b.id)
      if (!m) { this.hens.set(b.id, m = new HenModel(b.item.look, HEN)); this.root.add(m.root) }
      m.update(b, time)
    }
    this.ducks.forEach((m, k) => { // round and round the pond, with the ducklings behind
      const a = (k > 3 ? time * 0.16 - 0.25 * (k - 3) : time * (k % 2 ? 0.11 : 0.16) + k * 1.9), r = k > 3 || !k ? 4.4 : 2.4 + k * 0.6, cx = (POND.x0 + POND.x1) / 2, at = (t: number) => ({ x: cx + Math.sin(t) * (r + 2.6), z: POND.z + Math.cos(t) * r * 0.9 }), c = at(a), n = at(a + 0.05)
      m.position.set(c.x, 0.05 + Math.sin(time * 2 + k) * 0.03, c.z); m.rotation.y = Math.atan2(n.x - c.x, n.z - c.z)
    })
    const dx = truck.x - this.dog.position.x, dz = truck.z - this.dog.position.z, near = Math.hypot(dx, dz) < 45
    this.bark = horn && near ? 1.2 : Math.max(0, this.bark - dt)
    this.dog.rotation.y = near ? Math.atan2(dx, dz) : 2.4; this.dog.position.y = this.bark ? Math.abs(Math.sin(time * 12)) * 0.5 : 0
  }
}
