import { centre, DIRS, exits, roomy, tileAt } from '../world/Farm'
import type { Point, Tile } from '../world/Farm'
import { clamp, TUNING } from './Vehicle'
import type { Vehicle } from './Vehicle'

const SCARE = 17, HASTY = 6.5 // a truck this near (m) and faster than this (m/s) makes it bolt
const NEAR = 5, GENTLE = 4.5 // it hops aboard a truck this near (m) and slower than this (m/s)
const LAND = 0.9 // seconds one that is thrown off spends in the air
const WALK = 0.9, RUN = 9
export const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const known = new Set(roomy.map(t => t.join()))

/** An escaped chicken. It darts away from anything in a hurry, until it is worn out. */
export class Hen implements Point {
  x: number
  z: number
  yaw = 0
  speed = 0
  age = 0
  /** How many more times it will bolt. */
  bolts: number
  running = false
  private path: Point[] = []
  private rest = 1
  private random: () => number
  private fell: boolean
  constructor(p: Point, random: () => number, fell = false) { this.x = p.x; this.z = p.z; this.random = random; this.fell = fell; this.bolts = fell ? 0 : 2; this.yaw = random() * 6 }
  /** Is the truck touching it, or close by and slow enough to hop on to? */
  meets(v: Vehicle) {
    const f = v.forward, dx = this.x - v.position.x, dz = this.z - v.position.z
    return Math.hypot(dx, dz) < NEAR && v.speed < GENTLE || Math.abs(dx * f.x + dz * f.z) < TUNING.halfLength + 0.9 && Math.abs(dx * f.z - dz * f.x) < TUNING.halfWidth + 0.9
  }
  /** Two tiles or so, away from the truck, and only where the truck can follow. */
  private flee(from: Point) {
    let at = tileAt(this.x, this.z), last = at
    this.path = []
    for (let i = 0; i < 2; i++) {
      const next = exits(at).map((d): Tile => [at[0] + DIRS[d][0], at[1] + DIRS[d][1]]).filter(n => known.has(n.join()) && n.join() !== last.join())
      if (!next.length) break
      const score = (t: Tile) => { const c = centre(t); return Math.hypot(c.x - from.x, c.z - from.z) }
      last = at; at = next.reduce((a, b) => score(b) > score(a) ? b : a)
      this.path.push(centre(at))
    }
  }
  /** Returns true if it has just taken fright, at a truck in a hurry or at its horn. */
  step(dt: number, v: Vehicle, horn: boolean) {
    this.age += dt
    if (this.fell && this.age < LAND) return false
    const near = Math.hypot(this.x - v.position.x, this.z - v.position.z) < SCARE, bolt = this.bolts > 0 && !this.running && near && (v.speed > HASTY || horn)
    if (bolt) { this.bolts--; this.flee(v.position); this.running = this.path.length > 0 }
    else if (!this.path.length && (this.rest -= dt) < 0) { const c = centre(tileAt(this.x, this.z)); this.path = [{ x: c.x + (this.random() - 0.5) * 4, z: c.z + (this.random() - 0.5) * 4 }]; this.rest = 0.8 + this.random() * 2 }
    const goal = this.path[0]
    if (!goal) { this.speed = 0; this.running = false; return bolt }
    this.yaw += clamp(angle(Math.atan2(goal.x - this.x, goal.z - this.z) - this.yaw), -1, 1) * Math.min(1, dt * 12)
    this.speed += clamp((this.running ? RUN : WALK) - this.speed, -20 * dt, 30 * dt)
    const d = Math.hypot(goal.x - this.x, goal.z - this.z), go = Math.min(d, this.speed * dt)
    this.x += (goal.x - this.x) / (d || 1) * go; this.z += (goal.z - this.z) / (d || 1) * go
    if (d < 0.3) this.path.shift()
    return bolt
  }
}
