import { BARN, BAY, centre, exits, Farm, headingOf, HENHOUSE, HOMES, MUD, roomy, START, tileAt, WORKSHOP, at } from '../world/Farm'
import type { Bill, Point, Thing } from '../world/Farm'
import { CROSSINGS, Flock } from './Flock'
import { Hen } from './Hen'
import { angle, fits, RING, Tractor } from './Tow'
import { Traffic } from './Traffic'
import { apart, CAPACITY, TUNING, Vehicle } from './Vehicle'
import type { DriveInput, Wall } from './Vehicle'

export type JobKind = 'hay' | 'hens' | 'tractor'
export type ShiftId = 'chores' | 'hens' | 'plough' | 'owl' | 'christmas'
export interface ShiftDef { id: ShiftId; name: string; jobs: JobKind[]; traffic: number; flocks: number; seed: number; par: number }
/** par: the bot's time (s), checked by tests/sim.test.mjs. Beat it for the second star. */
export const SHIFTS: ShiftDef[] = [
  { id: 'chores', name: 'Morning Chores', jobs: ['hay'], traffic: 2, flocks: 3, seed: 40, par: 115 },
  { id: 'hens', name: 'Hen Party', jobs: ['hens', 'hay'], traffic: 3, flocks: 4, seed: 33, par: 240 },
  { id: 'plough', name: 'Plough On', jobs: ['tractor', 'hay', 'tractor'], traffic: 4, flocks: 4, seed: 20, par: 280 },
  { id: 'owl', name: 'Owl Shift', jobs: ['hens', 'tractor', 'hay'], traffic: 5, flocks: 5, seed: 30, par: 285 },
  { id: 'christmas', name: 'Christmas', jobs: ['hay', 'tractor', 'hens', 'tractor'], traffic: 6, flocks: 6, seed: 40, par: 420 },
]
export const KNOCK_SPEED = 4 // a hit harder than this (m/s) loses what you are carrying
const GRACE = 1 // seconds before anything else can be lost
const LAND = 0.9 // seconds a dropped thing spends in the air
const FAR_APART = 40 // metres between one thing to collect and the next
export const starsFor = (def: ShiftDef, time: number, lost: number) => [true, time <= def.par, lost === 0]

/** What you pay for hitting, how much (£), and why. */
export const BILLS: Record<Bill, { cost: number; why: string }> = {
  churn: { cost: 5, why: 'No use crying over it' },
  sign: { cost: 40, why: 'That was a sign' },
  gate: { cost: 75, why: 'Please shut the gate' },
  scarecrow: { cost: 100, why: 'You scared the scarecrow' },
  lamp: { cost: 250, why: 'Now the owl can’t read' },
  tractor: { cost: 500, why: 'The farmer has seen it' },
}

/** The controls that a shift needs: how to drive, and the horn. */
export interface FarmInput extends DriveInput { horn?: number | boolean }
/** Something to carry. look: which of five it is. */
export interface Item { kind: 'bale' | 'hen'; look: number }
/** An item lying, or running, about. from: where it was thrown from. */
export interface Loose extends Point { id: number; age: number; item: Item; from?: Point; hen?: Hen }
export type TargetKind = 'item' | 'barn' | 'henhouse' | 'tractor' | 'workshop'
export interface ShiftEvent {
  type: 'job' | 'pickup' | 'full' | 'drop' | 'knock' | 'bill' | 'bump' | 'honk' | 'baa' | 'flock' | 'scatter' | 'squawk' | 'nose' | 'hitch' | 'adrift' | 'leave' | 'done'
  at: Point; power?: number; loose?: Loose; item?: Item; bill?: Bill; tractor?: Tractor
}

export const random = (seed: number) => () => { // mulberry32
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
}
const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
/** Places something could be: anywhere with room round it, out of the mud, and out of the way of the bays, flocks and broken tractors. */
const SPOTS = roomy.filter(t => { const p = centre(t); return [BARN.bay, HENHOUSE.bay, WORKSHOP.bay, ...HOMES].every(b => far(b, p) > 11) && CROSSINGS.every(c => far(c, p) > 14) && MUD.every(([x, z, r]) => far(p, { x, z }) > r + 2) })
/** Bales lie in the fields. Hens get everywhere. */
const PLACES = { hay: SPOTS.filter(t => 'wspck'.includes(at(...t))).map(centre), hens: SPOTS.filter(t => !'ck'.includes(at(...t))).map(centre) }
/** Where five things are: always the same for a shift, and always a proper drive from the last one and to where they go. */
export function spotList(kind: 'hay' | 'hens', seed: number): Point[] {
  const next = random(seed), list: Point[] = [], home = kind === 'hay' ? BARN.bay : HENHOUSE.bay
  let last: Point = home
  for (let i = 0; i < CAPACITY; i++) {
    const choice = PLACES[kind].filter(p => far(p, last) >= FAR_APART && far(p, last) < 95 && list.every(q => far(p, q) > 25) && (i < CAPACITY - 1 || far(p, home) >= FAR_APART))
    list.push(last = choice[Math.floor(next() * choice.length)])
  }
  return list
}

/** One shift: the whole game without any drawing. */
export class Shift {
  readonly def: ShiftDef
  readonly farm: Farm
  readonly vehicle = new Vehicle()
  readonly traffic: Traffic
  readonly flocks: Flock[]
  readonly tractors = HOMES.map((_, i) => new Tractor(i))
  events: ShiftEvent[] = []
  time = 0
  running = false
  done = false
  /** Index of the job being done. */
  job = 0
  /** Standing in a bay while things are unloaded: the truck can't be driven. */
  busy = false
  /** On the truck, from the bottom up. The last is the first to come off, or to be lost. */
  stack: Item[] = []
  /** The bale or hen to collect next. */
  next?: Loose
  dropped: Loose[] = []
  /** The tractor for this job. */
  tractor?: Tractor
  /** Things thrown off by hard hits, and tractors that broke loose. */
  lost = 0
  /** How many of each thing you have hit and have to pay for. */
  readonly hits: Record<Bill, number> = { churn: 0, sign: 0, gate: 0, scarecrow: 0, lamp: 0, tractor: 0 }
  /** A flock in the way just ahead. */
  ahead?: Flock
  private spots: Point[] = []
  private random: () => number
  private left = 0 // tractors taken home so far
  private grace = 0
  private wait = 0
  private toppled = 0
  private told = false
  private warned?: Flock
  private ids = 0

  constructor(def: ShiftDef) {
    this.def = def
    this.random = random(def.seed * 31 + 5)
    this.farm = new Farm(def.id === 'christmas')
    this.traffic = new Traffic(def.traffic)
    this.flocks = CROSSINGS.slice(0, def.flocks).map((_, i) => new Flock(i, this.random))
    this.vehicle.reset(START.x, START.z, START.yaw)
    this.begin()
  }
  get kind(): JobKind { return this.def.jobs[Math.min(this.job, this.def.jobs.length - 1)] }
  get onboard() { return this.stack.length }
  get towing() { return this.tractor?.state === 'towed' }
  /** Everything you have to pay (£). */
  get owed() { return (Object.keys(BILLS) as Bill[]).reduce((sum, b) => sum + this.hits[b] * BILLS[b].cost, 0) }
  /** Where this job's things go. */
  get bay(): Point & { kind: TargetKind } { return this.kind === 'hay' ? { ...BARN.bay, kind: 'barn' } : this.kind === 'hens' ? { ...HENHOUSE.bay, kind: 'henhouse' } : { ...WORKSHOP.bay, kind: 'workshop' } }
  /** Where the arrow points: something dropped first, then whatever the job needs next. */
  get target(): Point & { kind: TargetKind; hen?: Hen } {
    const p = this.dropped[0] ?? this.next
    if (p) return { x: p.x, z: p.z, kind: 'item', hen: p.hen }
    return this.kind === 'tractor' && this.tractor && !this.towing ? { ...this.tractor.ring, kind: 'tractor' } : this.bay
  }
  private emit(type: ShiftEvent['type'], more: Partial<ShiftEvent> = {}) { this.events.push({ type, at: { x: this.vehicle.position.x, z: this.vehicle.position.z }, ...more }) }
  private carry() { this.vehicle.setBoxes(this.stack.length) }

  /** Sets up the current job. */
  private begin() {
    this.tractor = undefined; this.told = false; this.wait = 0
    if (this.kind === 'tractor') this.tractor = this.tractors[(this.def.seed + this.left) % HOMES.length]
    else { this.spots = spotList(this.kind, this.def.seed + this.job * 101); this.turnUp() }
  }
  private finish() {
    this.job++
    this.done = this.job === this.def.jobs.length
    if (!this.done) this.begin()
    this.emit(this.done ? 'done' : 'job')
  }
  /** The next bale or hen of the five. */
  private turnUp() {
    const p = this.spots.shift(), look = CAPACITY - 1 - this.spots.length
    if (p) this.next = { ...p, id: ++this.ids, age: 0, item: { kind: this.kind === 'hay' ? 'bale' : 'hen', look }, hen: this.kind === 'hens' ? new Hen(p, this.random) : undefined }
  }
  /** Standing within `r` of a place. */
  private at(p: Point, r: number, slow = 1.3) { return far(this.vehicle.position, p) < r && this.vehicle.speed < slow }

  step(dt: number, input: FarmInput) {
    const v = this.vehicle, { farm, traffic } = this, horn = !!input.horn && !this.done
    if (this.busy || this.done) input = { steer: 0, throttle: 0, brake: 0, handbrake: 1 }
    else if (input.throttle || input.brake) this.running = true
    if (this.running && !this.done) this.time += dt
    const sheep = this.flocks.flatMap(f => f.sheep.map(s => s.wall)), broken = this.tractors.filter(p => p.solid).map(p => p.wall)
    farm.movers = [...traffic.movers.map(m => m.wall), ...sheep, ...broken]
    this.crash(dt)
    v.step(dt, input, farm)
    const towed = this.towing ? this.tractor!.tow(v, dt, farm) : undefined
    if (towed) v.velocity.multiplyScalar(1 - 0.25 * dt) // the weight of the tractor
    traffic.step(dt, v, [...sheep, ...broken, ...this.towing ? [this.tractor!.wall] : []])
    for (const p of this.tractors) p.step(dt)
    for (const m of traffic.honks) { this.emit('honk', { at: { x: m.x, z: m.z } }); for (const f of this.flocks) if (far(f, m) < 16) this.fled(f, f.scatter(m)) }
    const others = traffic.movers.map(m => m.wall)
    for (const f of this.flocks) this.fled(f, f.step(dt, v, horn, others))
    this.toppled = v.up.y < 0.4 ? this.toppled + dt : 0
    if (this.toppled > 1.5 || !Number.isFinite(v.position.x)) this.recover()
    this.grace -= dt
    for (const b of [this.next, ...this.dropped]) if (b) {
      b.age += dt
      if (b.hen) { if (b.hen.step(dt, v, horn)) this.emit('squawk', { at: { x: b.x, z: b.z } }); b.x = b.hen.x; b.z = b.hen.z }
    }
    this.look()
    if (this.done) return

    const { wall, hit, bump, post } = v.events, felled = [...v.events.felled, ...towed?.felled ?? []] as Thing[]
    for (const p of felled) this.charge(p.kind, p)
    if (wall > 0.4) this.nudge(hit, wall)
    if (wall > 1) {
      this.emit('bump', { power: wall })
      for (const m of traffic.movers) if (far(m, v.position) < 8) m.leanSpeed += wall * 0.12
    } else if (post > 1 && !felled.length) this.emit('bump', { power: post })
    else if (bump > 0.8) this.emit('bump', { power: bump * 0.5 })
    if (towed) {
      if (towed.hit > 1) this.emit('bump', { power: towed.hit })
      if (towed.hit > KNOCK_SPEED || wall > KNOCK_SPEED) this.adrift(towed.hit > KNOCK_SPEED)
    } else if (wall > KNOCK_SPEED || felled.some(p => p.kind === 'lamp')) this.knock()

    this.collect()
    if (this.kind === 'tractor') this.pull(dt)
    else this.stow(dt)
  }

  /** A gate gives way to a truck in a hurry, and slows it down. */
  private crash(dt: number) {
    const v = this.vehicle, p = v.position, f = v.forward, speed = v.speed
    if (speed < 3) return
    for (const g of this.farm.gates) {
      if (g.down || far(g, p) > 12) continue
      const d = 2.25 + speed * dt * 2, s = Math.sign(v.signedSpeed)
      if (apart(p.x, p.z, p.x + f.x * d * s, p.z + f.z * d * s, g.wall) > TUNING.halfWidth + 0.05) continue
      this.farm.smash(g, v.velocity.x / speed, v.velocity.z / speed); v.velocity.multiplyScalar(0.7); this.charge('gate', g)
    }
  }
  /** Bumped into a sheep: it says so, and a hard bump moves the whole flock. */
  private nudge(hit: Wall | undefined, power: number) {
    const f = hit && this.flocks.find(f => f.sheep.some(s => s.wall === hit)), s = f?.sheep.find(s => s.wall === hit)
    if (!f || !s) return
    this.emit('baa', { at: { x: s.x, z: s.z } })
    if (power > 3) this.fled(f, f.scatter({ ...this.vehicle.position, yaw: this.vehicle.yaw }))
  }
  private fled(f: Flock, yes: boolean) { if (yes) this.emit('scatter', { at: { x: f.x, z: f.z } }) }
  /** Is there a flock in the way? */
  private look() {
    const p = this.vehicle.position, d = this.vehicle.forward
    this.ahead = this.flocks.find(f => far(f, p) < 40 && f.sheep.some(s => { const dx = s.x - p.x, dz = s.z - p.z, on = dx * d.x + dz * d.z; return s.v < 2.6 && on > 0 && on < (f.mode === 'stand' ? 21 : 9) && Math.abs(dx * d.z - dz * d.x) < 2.8 }))
    if (this.ahead && this.ahead !== this.warned) { this.warned = this.ahead; this.emit('flock', { at: { x: this.ahead.x, z: this.ahead.z } }) }
  }

  /** At the barn or the henhouse with all five: they go in one at a time. */
  private stow(dt: number) {
    if (!this.busy && this.onboard === CAPACITY && this.at(this.bay, BAY)) { this.busy = true; this.wait = 0.5 }
    if (!this.busy || (this.wait -= dt) > 0) return
    this.wait = 0.55
    const item = this.stack.pop()!
    this.carry(); this.emit('drop', { item })
    if (!this.onboard) { this.busy = false; this.finish() }
  }
  /** Hitching up, and letting go outside the workshop. */
  private pull(dt: number) {
    const p = this.tractor!, v = this.vehicle
    if (p.state === 'parked') {
      const here = this.at(p.ring, RING), faces = p.faces(v)
      if (here && !faces) { if (!this.told) this.emit('nose'); this.told = true } else if (far(v.position, p.ring) > RING * 2) this.told = false
      this.wait = here && faces ? this.wait + dt : 0
      if (this.wait > 0.35) { this.wait = 0; p.hitch(v); this.emit('hitch', { tractor: p }) }
    } else if (p.state === 'towed') {
      this.wait = this.at(WORKSHOP.bay, BAY) ? this.wait + dt : 0
      if (this.wait < 0.4) return
      p.leave(); this.left++
      this.emit('leave', { tractor: p, at: { x: p.x, z: p.z } }); this.finish()
    }
  }
  private collect() {
    const v = this.vehicle, f = v.forward
    for (const b of [...this.dropped, this.next]) {
      if (!b || b.from && b.age < LAND || this.onboard === CAPACITY || this.busy) continue
      const dx = b.x - v.position.x, dz = b.z - v.position.z
      if (b.hen ? !b.hen.meets(v) : Math.abs(dx * f.x + dz * f.z) > TUNING.halfLength + 0.9 || Math.abs(dx * f.z - dz * f.x) > TUNING.halfWidth + 0.9) continue
      if (b === this.next) this.next = undefined; else this.dropped.splice(this.dropped.indexOf(b), 1)
      this.stack.push(b.item); this.carry(); this.emit('pickup', { loose: b, item: b.item })
      if (!this.next) this.turnUp()
      if (this.onboard === CAPACITY) this.emit('full')
    }
  }
  private charge(bill: Bill, { x, z }: Point) { this.hits[bill]++; this.emit('bill', { bill, at: { x, z } }) }
  /** Throws the top item on to a clear spot near by, away from the truck and from anything else lying about. */
  private knock() {
    if (this.grace > 0 || !this.onboard || this.busy) return
    const { x, z } = this.vehicle.position
    const spot = this.farm.clearNear(x, z, 7, p => ![this.next, ...this.dropped].some(b => b && far(b, p) < 3)), item = this.stack.pop()!
    const loose: Loose = { ...spot, id: ++this.ids, age: 0, from: { x, z }, item, hen: item.kind === 'hen' ? new Hen(spot, this.random, true) : undefined }
    this.dropped.push(loose); this.carry()
    this.grace = GRACE; this.lost++
    this.emit('knock', { loose, item })
  }
  /** The tow bar breaks. dented: it was the tractor that hit something, not the truck. */
  private adrift(dented: boolean) {
    if (this.grace > 0) return
    const p = this.tractor!
    this.grace = GRACE; this.lost++
    if (dented) this.charge('tractor', p)
    p.breakLoose(this.vehicle, this.farm); this.emit('adrift', { tractor: p, bill: dented ? 'tractor' : undefined })
  }
  /** Puts the truck back in the middle of the nearest clear spot, facing a way it can go, with its tractor straight behind it. */
  recover() {
    const v = this.vehicle, x = Number.isFinite(v.position.x) ? v.position.x : START.x, z = Number.isFinite(v.position.z) ? v.position.z : START.z, yaw = v.yaw || 0
    let ways: number[] = []
    const turn = (a: number) => Math.abs(angle(a - yaw)), back = 8.5, p = this.farm.clearNear(x, z, 0, q => {
      const list = exits(tileAt(q.x, q.z)).map(headingOf).filter(a => !this.towing || fits({ x: q.x - Math.sin(a) * back, z: q.z - Math.cos(a) * back, yaw: a }, this.farm.walls))
      if (list.length) ways = list
      return list.length > 0
    })
    v.reset(p.x, p.z, ways.reduce((a, b) => turn(b) < turn(a) ? b : a, ways[0] ?? START.yaw))
    if (this.towing) this.tractor!.line(v)
    this.toppled = 0
  }
}
