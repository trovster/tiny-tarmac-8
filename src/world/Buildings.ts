import { BufferAttribute, BufferGeometry } from 'three'
import { CREAM, DARK, FEATHERS, hen, STEEL, STRAW } from '../models'
import { BARN, HEAP, HENHOUSE, KENNEL, MILL, WORKSHOP } from './Farm'
import { Batch, shade } from './Shapes'
import type { Colour, Grid, Place } from './Shapes'

/** clean: like solid, but no snow settles on it and it is lit up at night, for whatever has to be recognised. mud: no snow settles on that either. */
export interface Kit { ground: Grid; mud: Grid; solid: Grid; clean: Grid; leaves: Grid; glass: Grid; rand: () => number }
/** Lettering for Scenery.ts to paint: text, colour, width (m), x, z, turn, height and tilt towards the camera. */
export type Label = [text: string, colour: string, width: number, x: number, z: number, ry: number, y: number, tilt?: number]
type YZ = [y: number, z: number]

const WINDOW = 0x5f8494, BRICK = 0xa5563f, WOOD = 0x9a7550, TIMBER = 0x7d5d43, STONE = 0xb0a892

/** A roof with its ridge along x, through points from the southern eave over to the northern one. `end` fills in the gables. */
function roof(b: Batch, colour: Colour, w: number, line: YZ[], place: Place = {}, end?: Colour) {
  const x = w / 2, pos: number[] = [], ends: number[] = []
  for (let i = 1; i < line.length; i++) { const [y0, z0] = line[i - 1], [y1, z1] = line[i]; pos.push(-x, y0, z0, x, y0, z0, x, y1, z1, -x, y0, z0, x, y1, z1, -x, y1, z1) }
  for (let i = 2; i < line.length; i++) for (const s of [-1, 1]) for (const [y, z] of s < 0 ? [line[0], line[i - 1], line[i]] : [line[0], line[i], line[i - 1]]) ends.push(s * x, y, z)
  const add = (p: number[], c: Colour) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); b.add(g, c, place) }
  add(pos, colour); if (end !== undefined) add(ends, end)
}
/** The same in strips, like planks or sheets of tin, so it looks laid rather than poured. */
function strips(b: Batch, colour: number, w: number, n: number, line: YZ[], place: Place = {}, rough = 0.09) {
  for (let i = 0; i < n; i++) roof(b, shade(colour, 1 + (((i * 7) % 5) / 4 - 0.5) * 2 * rough), w / n, line, { ...place, x: (place.x ?? 0) - w / 2 + (i + 0.5) * w / n })
}
const up = (line: YZ[], by: number): YZ[] => line.map(([y, z]) => [y + by, z])

function barn(kit: Kit, labels: Label[]) {
  const { x, z } = BARN, b = kit.solid.put({ x, z }), c = kit.clean.put({ x, z }), g = kit.glass.put({ x, z }), RED = 0xa03a2b, w = 27, line: YZ[] = [[4.3, 8.6], [8.2, 5.3], [9.9, 0], [8.2, -5.3], [4.3, -8.6]]
  b.box(shade(STONE, 0.9), w, 0.7, 15.8).box(RED, w - 0.4, 4.4, 15.4, { y: 0.2 })
  for (let u = -12.5; u <= 12.5; u += 1.25) b.box(shade(RED, 0.85), 0.12, 3.8, 15.5, { x: u, y: 0.7 })
  roof(b, RED, w - 0.4, up(line, -0.15), {}, RED)
  strips(b, 0x9c4030, w + 0.4, 20, line)
  for (const s of [-1, 1]) roof(b, CREAM, 0.5, up(line, 0.12), { x: s * (w / 2 + 0.1) }, CREAM)
  b.box(CREAM, w + 0.5, 0.2, 0.5, { y: 9.85 })
  // The hayloft: a gable that sticks out over the doors, with a platform to land bales on.
  const f = 8.7
  b.box(RED, 5.6, 3.6, 5, { y: 4.3, z: f - 2.5 }).gable(0x8f3a2b, CREAM, 5.1, 1.5, 6, { y: 7.7, z: f - 1.7, ry: Math.PI / 2 })
  c.box(CREAM, 4.6, 3.5, 0.12, { y: 4.4, z: f + 0.02 }).box(0x3a2620, 3.8, 3, 0.14, { y: 4.6, z: f + 0.04 }).box(WOOD, 5, 0.2, 2, { y: 4.35, z: f + 1 }).box(STRAW, 3.4, 0.5, 0.3, { y: 4.6, z: f + 0.1 })
  for (const s of [-1, 1]) { b.box(TIMBER, 0.16, 0.16, 2.4, { x: s * 2.2, y: 3.6, z: f + 0.9, rx: -0.6 }); c.box(TIMBER, 0.12, 0.8, 0.12, { x: s * 2.4, y: 4.5, z: f + 1.9 }) }
  b.box(TIMBER, 0.24, 0.24, 2.6, { y: 8.7, z: f + 0.8 }).cylinder(0x4a4d55, 0.05, 1.4, { y: 7.4, z: f + 1.6 }, 5) // a hoist
  // Doors, with the usual crosses.
  for (const s of [-1, 1]) {
    c.box(shade(RED, 1.12), 3.4, 3.5, 0.14, { x: s * 1.8, y: 0.1, z: 7.75 }).box(CREAM, 3.4, 0.22, 0.18, { x: s * 1.8, y: 0.2, z: 7.78 }).box(CREAM, 3.4, 0.22, 0.18, { x: s * 1.8, y: 3.4, z: 7.78 }).box(CREAM, 0.2, 4.4, 0.18, { x: s * 1.8 - 1.45, y: 0.3, z: 7.78, rz: -0.76 }).box(CREAM, 0.2, 4.4, 0.18, { x: s * 1.8 + 1.45, y: 0.3, z: 7.78, rz: 0.76 })
    for (const u of [6.4, 10.4]) { b.box(CREAM, 1.7, 1.5, 0.14, { x: s * u, y: 1.4, z: 7.72 }); g.box(WINDOW, 1.3, 1.1, 0.16, { x: s * u, y: 1.6, z: 7.74 }) }
  }
  for (const u of [-9, 9]) b.box(CREAM, 1.8, 1.6, 1.8, { x: u, y: 9.2 }).taper(0x6b7078, 2.5, 1.1, 2.5, 0.1, 0.1, { x: u, y: 10.8 }).box(DARK, 1.2, 0.8, 1.84, { x: u, y: 9.7 }) // vents
  b.cylinder(DARK, 0.05, 1.4, { x: 9, y: 11.8 }, 5).box(0xd9a83c, 1.1, 0.4, 0.06, { x: 9, y: 12.8 }).box(0xd9a83c, 0.3, 0.4, 0.06, { x: 9.5, y: 13.1 })
  labels.push(['OLD MACDONALD’S', '#fff6e4', 18.5, x, z + 2.2, 0, 9.36, Math.atan2(1.7, 5.3)])
  // Two silos round the side.
  for (const [sx, sz, h] of [[107.8, 70.2, 9.5], [112.6, 69.7, 11]]) {
    const s = kit.solid.at(sx, sz)
    s.cylinder(0xb9bfc4, 2.3, h, {}, 16)
    for (let y = 1; y < h; y += 1.5) s.cylinder(0x9aa1a8, 2.35, 0.14, { y }, 16)
    s.cylinder(0xcfd4d6, 2.4, 1.1, { y: h }, 16, 0.7).cylinder(0x8d949b, 0.7, 0.35, { y: h + 1.1 }, 10).box(DARK, 0.5, h, 0.12, { z: 2.36 })
  }
}

function henhouse(kit: Kit, labels: Label[]) {
  const { door } = HENHOUSE, z = 100, b = kit.solid.put({ x: door.x, z }), c = kit.clean.put({ x: door.x, z }), wall = 0xc99a5c, line: YZ[] = [[3.2, 3.5], [5.1, 0], [3.2, -3.5]]
  for (const x of [-3.6, 3.6]) for (const v of [-2, 2]) b.box(TIMBER, 0.3, 0.9, 0.3, { x, z: v })
  b.box(wall, 8.2, 2.6, 5, { y: 0.8 }).box(shade(wall, 0.8), 8.3, 0.2, 5.1, { y: 1.9 }); roof(b, wall, 8, up(line, -0.12), {}, wall); strips(b, 0x3f8f86, 9, 10, line)
  c.box(CREAM, 1.9, 1.7, 0.1, { y: 1, z: 2.52 }).box(0x3a2620, 1.4, 1.4, 0.14, { y: 1.05, z: 2.54 }).box(WOOD, 1.5, 0.12, 2.9, { y: 0.45, z: 3.7, rx: 0.36 })
  for (let i = 0; i < 5; i++) c.box(TIMBER, 1.5, 0.08, 0.1, { y: 0.9 - i * 0.2, z: 2.9 + i * 0.5 })
  labels.push(['HENS', '#fff6e4', 5.2, door.x, z + 1.85, 0, 4.2, Math.atan2(1.9, 3.5)])
  // Their run: wire, straw and the hens that stayed at home.
  const r = kit.solid.put({ x: 80.2, z }), G = kit.ground.put({ x: 80.2, z })
  G.quad(0xcbb179, 9.6, 9.6, 0, 0, 0.012); for (let i = 0; i < 26; i++) G.quad(shade(STRAW, 0.8 + kit.rand() * 0.35), 0.7, 0.08, (kit.rand() - 0.5) * 9, (kit.rand() - 0.5) * 9, 0.02, kit.rand() * 3)
  for (const s of [-1, 1]) for (const y of [0.5, 1, 1.45]) r.box(0xcfd4d6, 9.6, 0.05, 0.05, { y, z: s * 4.7 }).box(0xcfd4d6, 0.05, 0.05, 9.4, { x: s * 4.7, y })
  for (const [u, v] of [[-4.7, -4.7], [0, -4.7], [4.7, -4.7], [-4.7, 0], [-4.7, 4.7], [0, 4.7], [4.7, 4.7]]) r.box(TIMBER, 0.2, 1.7, 0.2, { x: u, z: v })
  ;[[-2.6, -1.8, 0.6], [1.4, 2.3, 2.8], [-1.4, 2.6, 4.4], [2.2, -2.4, -1]].forEach(([u, v, a], i) => { const h = kit.clean.put({ x: 80.2 + u, z: z + v }, a); hen(h, (i * 2 + 1) % FEATHERS.length, 1.5) })
  r.box(0x8a9aa0, 1.8, 0.35, 0.6, { x: -3, z: 1 }).box(0x6fb0c4, 1.6, 0.04, 0.44, { x: -3, y: 0.33, z: 1 })
}

/** Open at the front, with a tin roof and somebody's half-finished job outside. */
function workshop(kit: Kit, labels: Label[]) {
  const { x, z } = WORKSHOP, b = kit.solid.put({ x, z }), line: YZ[] = [[4.1, 4.9], [5.6, -4.7], [4.4, -4.8]], tin = 0x6d8790
  kit.ground.at(x, z).quad(0x5a534c, 26, 9.4, 0, 0.1, 0.02)
  b.box(tin, 26, 4.6, 0.3, { z: -4.4 }); for (const s of [-1, 1]) b.box(tin, 0.3, 4, 9, { x: s * 13 })
  for (const u of [-13, -4.4, 4.4, 13]) b.box(TIMBER, 0.4, 4, 0.4, { x: u, z: 4.4 })
  strips(b, tin, 27, 24, line)
  labels.push(['WORKSHOP', '#fff6e4', 14.5, x, z + 2.4, 0, 4.52, Math.atan2(1.5, 9.6)])
  for (let i = 0; i < 3; i++) b.cylinder(DARK, 0.85, 0.4, { x: 13.9, y: i * 0.4, z: 3.8 }, 12).cylinder(0x4a4d55, 0.4, 0.42, { x: 13.9, y: i * 0.4, z: 3.8 }, 10)
  b.box(0x3f7fb8, 1.4, 1.1, 0.7, { x: -11.6, z: 3.6 }).box(STEEL, 1.3, 0.08, 0.6, { x: -11.6, y: 1.1, z: 3.6 }) // a tool chest
}

/** Thatch, roses round the door and a line of washing. */
function farmhouse(kit: Kit) {
  const x = 145.4, z = 102, b = kit.solid.put({ x, z }), g = kit.glass.put({ x, z }), wall = 0xeadfc6, thatch = 0xb98d48, line: YZ[] = [[4, 5.4], [8.3, 0], [4, -5.4]], { rand } = kit
  b.box(STONE, 16.8, 0.6, 8.8).box(wall, 16.4, 4.6, 8.4); roof(b, wall, 16.2, up(line, -0.3), {}, wall)
  strips(b, thatch, 18, 24, line, {}, 0.07); strips(b, shade(thatch, 0.86).getHex(), 18, 24, [[4, 5.4], [3.5, 5.3]], {}, 0.07)
  for (let i = 0; i < 36; i++) b.box(shade(thatch, 0.82), 0.4, 0.12, 0.5, { x: -8.75 + i * 0.5, y: 8.2, ry: 0.5 * (i % 2 ? 1 : -1) }) // the ridge
  for (const u of [-6.2, 6.4]) b.box(BRICK, 1.5, 3.4, 1.3, { x: u, y: 6.6, z: 0.2 }).box(shade(BRICK, 0.8), 1.8, 0.3, 1.6, { x: u, y: 9.9, z: 0.2 }).cylinder(0xd98a5a, 0.24, 0.7, { x: u - 0.3, y: 10.2, z: 0.2 }, 8).cylinder(0xd98a5a, 0.24, 0.7, { x: u + 0.35, y: 10.2, z: 0.2 }, 8)
  for (const u of [-3, 3]) { b.box(wall, 2.2, 1.9, 2.6, { x: u, y: 4.7, z: 3.4 }).gable(thatch, wall, 3.4, 1.4, 3.2, { x: u, y: 6.5, z: 3.3, ry: Math.PI / 2 }); g.box(WINDOW, 1.4, 1.1, 0.1, { x: u, y: 5.2, z: 4.74 }) }
  for (const u of [-6, 6, -2.8, 2.8]) { g.box(WINDOW, 1.6, 1.4, 0.12, { x: u, y: 1.4, z: 4.24 }); for (const s of [-1, 1]) b.box(0x4f86a8, 0.5, 1.6, 0.14, { x: u + s * 1.1, y: 1.3, z: 4.26 }) }
  b.box(0x4f86a8, 1.4, 2.6, 0.16, { z: 4.26 }).gable(thatch, wall, 2.6, 0.9, 2, { y: 2.9, z: 4.9, ry: Math.PI / 2 }); for (const s of [-1, 1]) b.box(TIMBER, 0.16, 2.9, 0.16, { x: s * 1, z: 5.7 })
  // The garden: a path, flower beds, and Tuesday's washing.
  const y = kit.ground.put({ x, z }), G = 0x8ea552
  y.quad(G, 19, 20, 0, 3.2, 0.012).quad(0xcbb58f, 1.7, 8.2, 0, 8.6, 0.02)
  const s = kit.solid.put({ x, z: z + 8.6 })
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) y.quad(0x7a5b3e, 1.5, 1.6, k * (2 + i * 1.8), 5.7, 0.022)
  for (let i = 0; i < 34; i++) { const k = i % 2 ? 1 : -1; s.blob([0xe667a3, 0xf6f1e4, 0xffc94d, 0x8a5cc9, 0xf08a4b][i % 5], 0.24 + rand() * 0.12, { x: k * (1.4 + rand() * 7), y: 0.35, z: -2.9 + (rand() - 0.5) * 1.3 }, 0).box(0x6f8a45, 0.5, 0.25, 0.4, { x: k * (1.4 + rand() * 7), z: -2.9 + (rand() - 0.5) * 1.2, ry: rand() * 3 }) }
  for (const u of [2.2, 9]) s.box(TIMBER, 0.16, 2.3, 0.16, { x: u, z: 1.4 })
  s.box(0xf6f1e4, 6.8, 0.04, 0.04, { x: 5.6, y: 2.2, z: 1.4 })
  ;[0xf6f1e4, 0x5b86c4, 0xffc94d, 0xf6f1e4, 0x74b23c].forEach((c, i) => s.box(c, i === 0 || i === 3 ? 1.5 : 0.85, 0.05, 1.3, { x: 3.1 + i * 1.28, y: 1.62, z: 1.75, rx: 1.0 + (i % 2) * 0.14 }))
  for (let v = -3.6; v < 4.1; v += 0.62) for (const u of [-9.9]) s.box(0xf6f1e4, 0.1, 0.95, 0.4, { x: u, z: v }) // a picket fence
  tree(kit, x - 6.6, z + 9.4, 1.7)
}

/** By the road to the village. Honesty box. */
function shop(kit: Kit, labels: Label[]) {
  const x = 245, z = 70.6, b = kit.solid.put({ x, z }), wall = 0xb98a57
  b.box(wall, 17, 3.2, 6.6, { z: 0.6 }).box(shade(wall, 0.75), 17.6, 0.4, 7.2, { y: 3.1, z: 0.6 }).box(0x7a8a5a, 17, 0.1, 6.6, { y: 3.5, z: 0.6 })
  for (let i = 0; i < 14; i++) b.box(i % 2 ? CREAM : 0x4a9a52, 17.6 / 14, 0.12, 2.5, { x: -8.8 + (i + 0.5) * 17.6 / 14, y: 2.55, z: -3.7, rx: -0.28 })
  labels.push(['FARM SHOP', '#fff6e4', 13, x, z + 0.8, 0, 3.66])
  for (let i = 0; i < 6; i++) { const u = -7 + i * 2.8; b.box(TIMBER, 2.2, 0.5, 1, { x: u, y: 0.3, z: -4.6, rx: -0.2 }); for (let k = 0; k < 6; k++) b.blob([0xe88a35, 0x8fb56a, 0xd9493a, 0xf0c94d][i % 4], 0.26, { x: u - 0.8 + (k % 3) * 0.75, y: 0.95, z: -4.85 + Math.floor(k / 3) * 0.5 }, 0) }
}

function mill({ solid, glass, clean }: Kit) {
  const b = solid.put(MILL), c = clean.put(MILL), g = glass.put(MILL)
  b.cylinder(shade(STONE, 0.9), 4.4, 0.8, {}, 12).cylinder(0xf2e9d6, 4.1, 9, { y: 0.6 }, 12, 2.9)
  for (const y of [3.4, 6.4]) b.cylinder(0xd9cfb8, 4.16 - y * 0.133, 0.25, { y }, 12)
  for (let i = 0; i < 3; i++) g.box(WINDOW, 0.9, 1.2, 0.2, { y: 2 + i * 2.6, z: 3.85 - i * 0.36 })
  c.box(0x4f86a8, 1.5, 2.4, 0.3, { x: 2.4, y: 0.6, z: 3.3, ry: 0.6 })
  b.cylinder(0x5d6472, 3.4, 0.4, { y: 9.5 }, 12).cylinder(0x6b7480, 3.2, 2.6, { y: 9.8 }, 12, 0.5).cylinder(TIMBER, 0.35, 3, { y: 10.8, z: 1, rx: 1.0 }, 8)
}
/** The mill's sails, leaning back so that they show from above. Turn it about its own z. */
export function sails() {
  const b = new Batch().cylinder(DARK, 0.5, 0.6, { z: -0.1, rx: Math.PI / 2 }, 10)
  for (let i = 0; i < 4; i++) {
    const rz = i * Math.PI / 2, at = (u: number, v: number) => ({ x: Math.cos(rz) * u - Math.sin(rz) * v, y: Math.sin(rz) * u + Math.cos(rz) * v })
    b.box(TIMBER, 0.24, 8.4, 0.2, { ...at(0, 0), rz }).box(0xf6f1e4, 1.6, 6.2, 0.06, { ...at(0.92, 2), rz })
    for (let k = 0; k < 5; k++) b.box(TIMBER, 1.75, 0.12, 0.14, { ...at(0.9, 2 + k * 1.52), rz })
    b.box(TIMBER, 0.12, 6.2, 0.14, { ...at(1.72, 2), rz })
  }
  return b
}

/** What a farm has more of than anything else, with a fork in it. */
function heap({ solid, rand }: Kit) {
  const b = solid.at(HEAP.x, HEAP.z)
  b.cylinder(0x5f4229, 2, 0.9, {}, 9, 1.4).cylinder(0x6d4c30, 1.45, 0.7, { y: 0.8, ry: 0.4 }, 8, 0.6)
  for (let i = 0; i < 30; i++) { const a = rand() * 6.3, r = rand() * 1.8; b.box(shade(0xa98a4a, 0.7 + rand() * 0.6), 0.5, 0.06, 0.08, { x: Math.cos(a) * r, y: 1.6 - r * 0.62, z: Math.sin(a) * r, ry: a * 3, rz: 0.4 }) }
  b.box(WOOD, 0.1, 2, 0.1, { x: 0.5, y: 1.2, z: 0.6, rz: -0.35, rx: 0.2 }).box(STEEL, 0.6, 0.1, 0.1, { x: 0.5, y: 1.25, z: 0.6 })
}
function kennel({ solid, clean }: Kit, labels: Label[]) {
  const b = solid.at(KENNEL.x, KENNEL.z)
  b.box(WOOD, 1.7, 1.1, 1.5).gable(0x4f86a8, WOOD, 1.9, 0.8, 1.9, { y: 1.1 }); clean.at(KENNEL.x, KENNEL.z).box(0x2f2a2a, 0.7, 0.8, 0.06, { z: 0.76 })
  labels.push(['REX', '#fff6e4', 1.15, KENNEL.x, KENNEL.z + 0.5, 0, 1.58, 0.7])
}

export function tree({ solid, leaves, rand }: Kit, x: number, z: number, r = 1.6 + rand() * 0.9, fruit?: number) {
  solid.at(x, z).cylinder(0x6b5140, r > 1.9 ? 0.32 : 0.18, r * 1.3, {}, 7)
  const b = leaves.at(x, z), light = 0.74 + rand() * 0.16
  b.blob(shade(0xffffff, light * 0.66), r, { y: r * 1.5, sy: 0.75, ry: rand() * 6 })
  for (let i = 0, a = rand() * 6; i < 5; i++, a += 1.26 + rand() * 0.3) { // clumps round the crown, lighter towards the top
    const q = r * (0.42 + rand() * 0.16), high = rand()
    b.blob(shade(0xffffff, light * (0.8 + high * 0.24)), q, { x: Math.cos(a) * r * 0.62, y: r * (1.75 + high * 0.35), z: Math.sin(a) * r * 0.62, sy: 0.85, ry: rand() * 6, rx: rand() })
    if (fruit) for (let k = 0; k < 3; k++) { const t = a + (k - 1) * 0.5, d = r * (0.55 + k * 0.17); solid.at(x, z).blob(fruit, 0.2, { x: Math.cos(t) * d, y: r * (2.32 - k * 0.12), z: Math.sin(t) * d }, 0) }
  }
  b.blob(shade(0xffffff, light * 1.12), r * 0.5, { x: -r * 0.1, y: r * 2.2, z: -r * 0.1, sy: 0.8, ry: rand() * 6 })
}

/** Everything built, and the names to paint on it. */
export function buildings(kit: Kit): Label[] {
  const labels: Label[] = []
  barn(kit, labels); henhouse(kit, labels); workshop(kit, labels); farmhouse(kit); shop(kit, labels); mill(kit); heap(kit); kennel(kit, labels)
  return labels
}
