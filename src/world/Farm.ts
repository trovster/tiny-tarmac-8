import { apart } from '../game/Vehicle'
import type { Ground, Post, Surface, Wall } from '../game/Vehicle'

/**
 * One character per 10 m tile, north up: `.` lane, `y` farmyard, `w` wheat, `s` stubble, `p` ploughed, `c` cabbages, `k` pumpkins,
 * `,` pasture, `o` orchard, `#` building, `x` outside the farm. Where two kinds meet there is a hedge, wall or fence, unless GATES has a gap in it.
 */
export const MAP = [
  'xxxxxxxxxxxxxxxxxxxxxxxxxxxx',
  'x..........................x',
  'x.wwwwwww.pppppppp.,,,,,,,.x',
  'x.wwwwwww.pppppppp.,,,,,,,.x',
  'x.wwwwwww.pppppppp.,,,,,,,.x',
  'x.wwwwwww.pppppppp.,,,,,,,.x',
  'x..........................x',
  'x.ooooo.####y###.ccccccc##.x',
  'x.ooooo.###yyyyy.ccccccccc.x',
  'x.ooooo.yyyyyyyy.ccccccccc.x',
  'x.ooooo.##yyyy##.ccccccccc.x',
  'x.ooooo.yyyyyy##.ccccccccc.x',
  'x..........................x',
  'x.,,,,,,,,.sssssss.kkkkkkk.x',
  'x.,,,,,,,,.sssssss.kkkkkkk.x',
  'x.,,,,,,,,.sssssss.kkkkkkk.x',
  'x..........................x',
  'xxxxxxxxxxxxxxxxxxxxxxxxxxxx',
]
export const TILE = 10
export const KERB = 3.5 // half the width of a lane (m); beyond it is the verge
export const LANE = 1.75 // middle of the left-hand side, from the centre line (m)
export const COLS = MAP[0].length, ROWS = MAP.length
export type Tile = readonly [col: number, row: number]
export interface Point { x: number; z: number }
export interface Pose extends Point { yaw: number }
/** East, south, west, north: turning right adds one. */
export const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const

export const at = (col: number, row: number) => MAP[row]?.[col] ?? 'x'
export const open = (col: number, row: number) => !'#x'.includes(at(col, row))
export const centre = ([col, row]: Tile): Point => ({ x: col * TILE, z: row * TILE })
export const tileAt = (x: number, z: number): Tile => [Math.round(x / TILE), Math.round(z / TILE)]
export const headingOf = (d: number) => Math.atan2(DIRS[d][0], DIRS[d][1])
/** Nearest compass direction to a heading (atan2(x, z)). */
export const dirOf = (yaw: number) => DIRS.reduce((best, [x, z], d) =>
  x * Math.sin(yaw) + z * Math.cos(yaw) > DIRS[best][0] * Math.sin(yaw) + DIRS[best][1] * Math.cos(yaw) ? d : best, 0)
export const tiles: Tile[] = MAP.flatMap((row, r) => [...row].flatMap((_, c) => open(c, r) ? [[c, r] as Tile] : []))

/** A side of a tile: its column, its row and which way. */
export type Side = readonly [col: number, row: number, dir: number]
/** Ways through, from the lane into a field or the yard. */
export const GATES: Side[] = [
  [1, 3, 0], [5, 1, 1], [9, 4, 2], [4, 6, 3], // wheat
  [12, 1, 1], [9, 3, 0], [15, 6, 3], [18, 4, 2], // ploughed
  [18, 3, 0], [21, 1, 1], [23, 6, 3], [26, 4, 2], // windmill pasture
  [1, 9, 0], [4, 6, 1], [7, 8, 2], [4, 12, 3], // orchard
  [12, 6, 1], [7, 9, 0], [7, 11, 0], [16, 8, 2], [16, 9, 2], [11, 12, 3], [12, 12, 3], // farmyard
  [16, 10, 0], [20, 6, 1], [26, 10, 2], [21, 12, 3], // cabbages
  [1, 14, 0], [4, 12, 1], [10, 14, 2], [5, 16, 3], // pond pasture
  [10, 15, 0], [13, 12, 1], [15, 16, 3], [18, 13, 2], // stubble
  [18, 15, 0], [22, 12, 1], [24, 16, 3], [26, 14, 2], // pumpkins
]
/** Gates that somebody remembered to shut. They break. */
const CLOSED: Side[] = [[7, 1, 1], [16, 1, 1], [7, 10, 2], [24, 12, 3], [8, 12, 1], [16, 12, 1]]
/** The same side is known by its western or northern tile. */
const sideKey = ([c, r, d]: Side) => d === 2 ? `${c - 1},${r},0` : d === 3 ? `${c},${r - 1},1` : `${c},${r},${d}`
const gaps = new Set(GATES.map(sideKey)), shut = new Set(CLOSED.map(sideKey))
export const sideAt = ([c, r, d]: Side): Point => ({ x: c * TILE + DIRS[d][0] * TILE / 2, z: r * TILE + DIRS[d][1] * TILE / 2 })
export type Border = 'edge' | 'hedge' | 'stone' | 'fence' | 'gate'
/** What stands along a side of a tile, or nothing if you can drive across it. */
export function border(c: number, r: number, d: number): Border | undefined {
  const a = at(c, r), b = at(c + DIRS[d][0], r + DIRS[d][1]), has = (k: string) => a === k || b === k, key = sideKey([c, r, d])
  if (a === b || gaps.has(key)) return
  if (shut.has(key)) return 'gate'
  if (has('x')) return 'hedge'
  if (has('#')) return has('y') ? 'edge' : has('.') ? 'stone' : 'fence'
  return has('y') || has(',') ? 'stone' : has('o') || has('c') ? 'fence' : 'hedge'
}
const THICK: Record<Border, number> = { edge: 0.05, hedge: 0.5, stone: 0.4, fence: 0.2, gate: 0.2 }

// Where things are.
export const START: Pose = { x: 120, z: 90, yaw: Math.PI / 2 }
export const BAY = 4.6 // radius of the ring to stop in (m)
/** The barn, and the hayloft over its doors. */
export const BARN = { x: 90, z: 75, bay: { x: 90, z: 90 }, loft: { x: 90, y: 4.7, z: 84.2 } }
export const HENHOUSE = { x: 85, z: 100, bay: { x: 90, z: 110 }, door: { x: 90, y: 1.5, z: 103.6 } }
/** An open-fronted shed: anything that is mended rolls in from the south. */
export const WORKSHOP = { x: 140, z: 70, bay: { x: 140, z: 80 }, x0: 129.5, x1: 150.5 }
/** Where tractors break down, 8.5 m behind the middle of a tile: that is where the truck stops to hitch one up. */
export const HOMES: Pose[] = [
  { x: 58.5, z: 30, yaw: -Math.PI / 2 }, { x: 201.5, z: 40, yaw: Math.PI / 2 }, { x: 218.5, z: 90, yaw: -Math.PI / 2 }, { x: 228.5, z: 150, yaw: -Math.PI / 2 },
]
export const MILL = { x: 235, z: 35, r: 4.4 }
export const POND = { x0: 62, x1: 69, z: 135.5, r: 7.4 }
/** The cows have right of way. */
export const COWS: Pose[] = [{ x: 205, z: 25, yaw: 0.6 }, { x: 215, z: 45, yaw: 2.4 }, { x: 245, z: 25, yaw: -1.2 }, { x: 35, z: 145, yaw: 1.9 }, { x: 25, z: 135, yaw: -0.5 }, { x: 85, z: 155, yaw: -2.2 }]
export const HEAP = { x: 105, z: 105, r: 1.9 }
export const KENNEL = { x: 133.4, z: 104.6, r: 0.9 }
/** Apple trees, on the corners between tiles so there is always a way through. */
export const APPLES: Point[] = [25, 35, 45, 55].flatMap(x => [75, 85, 95, 105].map(z => ({ x, z })))
/** The Christmas tree, in the yard. */
export const TREE = { x: 125, z: 105, r: 1.9 }

const bar = (x0: number, z0: number, x1: number, z1: number, r: number): Wall => ({ x0, z0, x1, z1, r })
const dot = ({ x, z }: Point, r: number) => bar(x, z, x, z, r)
export interface Run { kind: Border; x0: number; z0: number; x1: number; z1: number }
/** Everything between tiles, with neighbouring pieces of the same kind joined up. */
const joined: Run[] = [0, 1].flatMap(d => {
  const runs: Run[] = [], [length, width] = d ? [COLS, ROWS] : [ROWS, COLS], h = TILE / 2
  for (let j = 0; j < width - 1; j++) for (let i = 0, start = 0, last: Border | undefined; i <= length; i++) {
    const c = d ? i : j, r = d ? j : i, kind = i < length && (open(c, r) || open(c + DIRS[d][0], r + DIRS[d][1])) ? border(c, r, d) : undefined
    if (kind === last && kind !== 'gate') continue
    const k = j * TILE + h, a = start * TILE - h, b = i * TILE - h
    if (last) runs.push(d ? { kind: last, x0: a, z0: k, x1: b, z1: k } : { kind: last, x0: k, z0: a, x1: k, z1: b })
    start = i; last = kind
  }
  return runs
})
const SPLAY = 1.2 // metres that a hedge or wall stops short of a gateway, for a truck to swing in
/** The same, but standing back from every gateway. */
export const RUNS: Run[] = joined.map((w, i) => {
  const loose = (x: number, z: number) => !joined.some((o, k) => k !== i && [[o.x0, o.z0], [o.x1, o.z1]].some(([a, b]) => a === x && b === z)) && !joined.some(o => (o.x0 === o.x1) !== (w.x0 === w.x1) && apart(x, z, x, z, { ...o, r: 0 }) === 0)
  const l = Math.hypot(w.x1 - w.x0, w.z1 - w.z0), dx = (w.x1 - w.x0) / l * SPLAY, dz = (w.z1 - w.z0) / l * SPLAY, a = loose(w.x0, w.z0) ? 1 : 0, b = loose(w.x1, w.z1) ? 1 : 0
  return { kind: w.kind, x0: w.x0 + dx * a, z0: w.z0 + dz * a, x1: w.x1 - dx * b, z1: w.z1 - dz * b }
})
/** Every solid thing that never moves and never breaks. */
export const WALLS: Wall[] = [
  ...RUNS.filter(w => w.kind !== 'gate').map(w => bar(w.x0, w.z0, w.x1, w.z1, THICK[w.kind])),
  bar(POND.x0, POND.z, POND.x1, POND.z, POND.r), dot(MILL, MILL.r), dot(HEAP, HEAP.r), dot(KENNEL, KENNEL.r),
  ...COWS.map(c => bar(c.x - Math.sin(c.yaw) * 0.7, c.z - Math.cos(c.yaw) * 0.7, c.x + Math.sin(c.yaw) * 0.7, c.z + Math.cos(c.yaw) * 0.7, 0.8)), ...APPLES.map(p => dot(p, 0.45)),
]
/** Room between a line and the nearest of some walls (m). */
export const room = (a: Point, b: Point, walls: Wall[] = WALLS) => walls.reduce((d, w) => Math.min(d, apart(a.x, a.z, b.x, b.z, w)), Infinity)

/** Wet patches: [x, z, radius]. Most field gateways have one, and so do the lanes that never dry out. */
const SOAKED: Side[] = [[9, 4, 2], [9, 3, 0], [15, 6, 3], [12, 1, 1], [23, 6, 3], [18, 3, 0], [1, 9, 0], [16, 10, 0], [21, 12, 3], [10, 14, 2], [4, 12, 1], [13, 12, 1], [22, 12, 1], [26, 14, 2], [5, 1, 1]]
export const MUD: [number, number, number][] = [
  ...SOAKED.map((s): [number, number, number] => { const p = sideAt(s), [x, z] = DIRS[s[2]]; return [p.x + x * 2, p.z + z * 2, 4.1] }),
  [50, 10, 3.6], [180, 21, 3.5], [10, 112, 3.6], [70, 74, 3.3], [146, 60, 3.6], [236, 120, 3.6], [180, 146, 3.4], [128, 160, 3.6], [260, 84, 3.6], [100, 128, 3.2],
]
export const muddy = (x: number, z: number) => MUD.some(([a, b, r]) => Math.hypot(a - x, b - z) < r)
const wet = new Set(MUD.map(([x, z]) => tileAt(x, z).join()))

/** Room either side of the way from the middle of each tile to the middle of the next, in each direction. Negative if it is shut. */
const space = new Map(tiles.map(t => [t[1] * COLS + t[0], DIRS.map(([x, z], d) => { const n: Tile = [t[0] + x, t[1] + z]; return open(...n) && !border(...t, d) ? room(centre(t), centre(n)) : -1 })]))
const NARROW = 2.1 // the truck needs this much each side
/** Ways out of a tile for the truck. */
export const exits = (t: Tile) => (space.get(t[1] * COLS + t[0]) ?? []).flatMap((g, d) => g > NARROW ? [d] : [])
/** Tiles with room to stop, turn and be found in: where dropped things land. */
export const roomy = tiles.filter(t => room(centre(t), centre(t)) > 3.4 && exits(t).length > 1)

/** Best way from one tile to another without turning round. `dir` is the way the driver is facing. Keeps to the lanes and out of the mud. `not`: a way it mustn't arrive. `avoid`: things standing in the way. */
export function route(from: Tile, to: Tile, dir: number, tow = false, not = -1, avoid: Point[] = []): [Tile, number][] | undefined {
  interface State { tile: Tile; dir: number; cost: number; last?: State }
  const key = (t: Tile, d: number) => (t[1] * COLS + t[0]) * 4 + d, full = new Set(avoid.map(p => tileAt(p.x, p.z).join())), best = new Map<number, number>([[key(from, dir), 0]]), edge: State[] = [{ tile: from, dir, cost: 0 }]
  while (edge.length) {
    let k = 0
    for (let i = 1; i < edge.length; i++) if (edge[i].cost < edge[k].cost) k = i
    const [s] = edge.splice(k, 1), { tile: t, dir: d } = s
    if (s.cost > best.get(key(t, d))!) continue
    if (t[0] === to[0] && t[1] === to[1] && d !== not) {
      const path: [Tile, number][] = []
      for (let q: State | undefined = s; q; q = q.last) path.unshift([q.tile, q.dir])
      return path
    }
    const gap = space.get(t[1] * COLS + t[0])
    for (const n of exits(t)) {
      if (n === (d + 2) % 4) continue
      const next: Tile = [t[0] + DIRS[n][0], t[1] + DIRS[n][1]], g = gap![n]
      const cost = s.cost + ('.y'.includes(at(...next)) ? 1 : 1.7) + (wet.has(next.join()) ? 2 : 0) + (n === d ? 0 : tow ? 1 : 0.4) + (g < 3.6 ? 1.5 : 0) + (full.has(next.join()) ? 40 : 0)
      if (cost < (best.get(key(next, n)) ?? Infinity)) { best.set(key(next, n), cost); edge.push({ tile: next, dir: n, cost, last: s }) }
    }
  }
}

/** A smooth line through a list of [tile, direction entered], `off` metres left of the middle of the road. `swing`: how much wider (m) to take a left turn. */
export function lane(path: [Tile, number][], off: number, loop = false, swing = 0): Point[] {
  const points: Point[] = [], last = path.length - 1
  path.forEach(([tile, into], i) => {
    const out = i < last ? path[i + 1][1] : loop ? path[0][1] : into, c = centre(tile)
    const [ix, iz] = DIRS[into], [ox, oz] = DIRS[out], h = TILE / 2, mid = out === (into + 3) % 4 ? off - swing : off
    // Left of a direction (x, z) is (z, -x).
    const a = { x: c.x - ix * h + iz * off, z: c.z - iz * h - ix * off }, b = { x: c.x + ox * h + oz * off, z: c.z + oz * h - ox * off }
    const m = into === out ? { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 } : { x: c.x + (iz + oz) * mid, z: c.z - (ix + ox) * mid }
    for (let k = 0; k < 6; k++) {
      const t = k / 6, u = 1 - t
      points.push({ x: u * u * a.x + 2 * u * t * m.x + t * t * b.x, z: u * u * a.z + 2 * u * t * m.z + t * t * b.z })
    }
    if (i === last && !loop) points.push(b)
  })
  return points
}

/** True on the trodden part of a lane, false on the verge beside it. */
function trodden(x: number, z: number) {
  const [c, r] = tileAt(x, z), dx = x - c * TILE, dz = z - r * TILE, ex = Math.abs(dx) > KERB ? dx > 0 ? 0 : 2 : -1, ez = Math.abs(dz) > KERB ? dz > 0 ? 1 : 3 : -1
  return (ex < 0 || !border(c, r, ex)) && (ez < 0 || !border(c, r, ez))
}
/** splash: what the wheels throw up, or nothing on firm ground. */
export interface Soil extends Surface { splash?: number }
const SOILS: Record<string, Soil> = {
  hard: { grip: 1, drag: 1 }, verge: { grip: 0.9, drag: 3, splash: 0x8f9a55 }, mud: { grip: 0.62, drag: 64, splash: 0x5f4229 },
  ',': { grip: 0.82, drag: 7, splash: 0x8f9a55 }, o: { grip: 0.82, drag: 7, splash: 0x8f9a55 }, w: { grip: 0.82, drag: 12, splash: 0xe0b552 }, s: { grip: 0.86, drag: 7, splash: 0xe3c67e },
  p: { grip: 0.8, drag: 12, splash: 0x8a6544 }, c: { grip: 0.82, drag: 11, splash: 0x8fb56a }, k: { grip: 0.82, drag: 11, splash: 0xe88a35 },
}

export type Bill = 'churn' | 'sign' | 'scarecrow' | 'gate' | 'lamp' | 'tractor'
/** Something that gives way when it is hit. `facing`: the way a lamp's arm or a sign points. */
export interface Thing extends Post { kind: Exclude<Bill, 'tractor' | 'gate'>; facing: number; text?: string }
const thing = (kind: Thing['kind'], x: number, z: number, facing = 0, text?: string): Thing => ({ kind, x, z, facing, text, r: { churn: 0.35, sign: 0.5, scarecrow: 0.4, lamp: 0.14 }[kind], dx: 0, dz: 0, down: false, wobble: 0, soft: kind !== 'lamp' })
/** On the verge of every third stretch of lane, but never by a gateway or on a corner, where a truck has to swing. */
const lamps = () => tiles.filter(([c, r]) => at(c, r) === '.').flatMap(([c, r], i) => {
  const sides = DIRS.map((_, d) => d).filter(d => border(c, r, d))
  if (i % 3 || sides.length !== 2 || (sides[0] + sides[1]) % 2) return []
  const d = sides[(i / 3) % 2], [x, z] = DIRS[d]
  return [thing('lamp', c * TILE + x * (KERB + 0.55), r * TILE + z * (KERB + 0.55), Math.atan2(-x, -z))]
})
/** In the yard, where there are no hedges to stand them by. */
const YARD_LAMPS: [number, number, number][] = [[106.4, 86.2, 0.6], [126, 76, -0.6], [134, 96, 3.8], [96.2, 96, 2.4], [153.4, 94.3, 3.14]]
const SIGNS: [number, number, string][] = [
  [57.8, 13.8, 'WHEAT'], [112.2, 13.8, 'MUD PIE'], [202.2, 13.8, 'MILL'], [47.8, 63.7, 'APPLES'], [207.8, 63.7, 'CABBAGES'], [227.8, 123.7, 'PUMPKINS'], [47.8, 123.7, 'DUCKS'], [137.8, 123.7, 'HAY'], [128, 63.7, 'FARM'], [102, 116.3, 'EGGS'],
]
const SCARECROWS: [number, number][] = [[35, 25], [65, 45], [105, 45], [175, 105], [225, 105], [205, 85], [215, 135], [245, 145], [155, 145]]
const CHURNS: [number, number][] = [
  [82.6, 86.2], [81.5, 86.4], [98.6, 86.2], [99.8, 86.3], [101, 86.2], [129, 76], [130.2, 76.1], [148.2, 76], // round the yard
  [133.8, 98.4], [133.7, 99.6], [96.2, 98], [96.3, 99.3], [96.2, 100.6],
  [111.2, 63.9], [110, 63.7], [240, 63.9], [241.3, 63.7], [242.4, 64], [263.8, 74], [263.6, 72.6], // for the milk tanker
]
/** A gate that is shut: solid until somebody drives through it. */
export interface Gate extends Point { wall: Wall; along: 'x' | 'z'; down: boolean; dx: number; dz: number }

/** The farm as the truck feels it. `movers` holds whatever is solid and moves: other vehicles, sheep and broken tractors. */
export class Farm implements Ground {
  readonly things: Thing[] = [...lamps(), ...YARD_LAMPS.map(([x, z, f]) => thing('lamp', x, z, f)), ...SIGNS.map(([x, z, t]) => thing('sign', x, z, 0, t)), ...SCARECROWS.map(([x, z]) => thing('scarecrow', x, z, x)), ...CHURNS.map(([x, z]) => thing('churn', x, z))]
  readonly gates: Gate[] = RUNS.filter(w => w.kind === 'gate').map(w => ({ x: (w.x0 + w.x1) / 2, z: (w.z0 + w.z1) / 2, wall: bar(w.x0, w.z0, w.x1, w.z1, THICK.gate), along: w.z0 === w.z1 ? 'x' : 'z', down: false, dx: 0, dz: 0 }))
  movers: Wall[] = []
  readonly walls: Wall[] = [...WALLS, ...this.gates.map(g => g.wall)]
  private soils: Record<string, Soil>
  constructor(snow = false) {
    if (snow) this.walls.push(dot(TREE, TREE.r))
    this.soils = Object.fromEntries(Object.entries(SOILS).map(([k, s]) => [k, snow ? { grip: s.grip * 0.78, drag: s.drag * 1.12, splash: k === 'mud' ? s.splash : k === 'hard' ? undefined : 0xeaf0ff } : s]))
  }
  surfaceAt(x: number, z: number): Soil {
    if (muddy(x, z)) return this.soils.mud
    const k = at(...tileAt(x, z))
    return this.soils[k] ?? (k === '.' && !trodden(x, z) ? this.soils.verge : this.soils.hard)
  }
  heightAt() { return 0 }
  /** Smashes a gate, which stops being in the way. */
  smash(g: Gate, dx: number, dz: number) { g.down = true; g.dx = dx; g.dz = dz; this.walls.splice(this.walls.indexOf(g.wall), 1) }
  postsNear(x: number, z: number) { return this.things.filter(p => !p.down && Math.abs(p.x - x) < 7 && Math.abs(p.z - z) < 7) }
  wallsNear(x: number, z: number, reach = 5) {
    const near = (w: Wall) => x > Math.min(w.x0, w.x1) - w.r - reach && x < Math.max(w.x0, w.x1) + w.r + reach && z > Math.min(w.z0, w.z1) - w.r - reach && z < Math.max(w.z0, w.z1) + w.r + reach
    return [...this.walls, ...this.movers].filter(near)
  }
  /** Middle of the closest roomy tile that is at least `min` metres away and passes the test, on this side of the hedge if possible. */
  clearNear(x: number, z: number, min = 0, ok: (p: Point) => boolean = () => true): Point {
    let best: Point = START, distance = Infinity
    for (const t of roomy) {
      const p = centre(t), d = Math.hypot(p.x - x, p.z - z)
      if (d < min || d > distance || !ok(p)) continue
      const far = d + (room({ x, z }, p) > 0 ? 0 : 15)
      if (far < distance) { best = p; distance = far }
    }
    return best
  }
}
