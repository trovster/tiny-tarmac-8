import { CanvasTexture, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace } from 'three'
import type { Material, Object3D } from 'three'
import { pool, Things } from '../game/Effects'
import { CREAM, DARK } from '../models'
import { APPLES, at, BARN, border, centre, COLS, COWS, DIRS, GATES, HENHOUSE, KERB, MILL, MUD, muddy, POND, ROWS, RUNS, sideAt, TILE, tiles, TREE, WORKSHOP } from './Farm'
import type { Farm, Gate, Tile } from './Farm'
import { buildings, sails, tree } from './Buildings'
import type { Kit, Label } from './Buildings'
import { Batch, flat, Grid, seeded, shade, snowy } from './Shapes'
import type { Colour } from './Shapes'

type XZ = [number, number]
const TRACK = 0xc2a271, COBBLES = 0xb7a68a, VERGE = 0x93a24f, PASTURE = 0x9aad55, ORCHARD = 0x8ea552, EARTH = 0x8f6844, SOIL = 0x7d5a3c, WHEAT = 0xe2b04a, STUBBLE = 0xdcbf77
const TIMBER = 0x7d5d43, WOOD = 0xa98660
const OUT = 4 // tiles of countryside drawn round the edge

/** Everything that stands still. Colours are neutral: the shift's light sets the mood. */
export class Scenery {
  readonly root = new Group()
  private leaves = snowy()
  private clean = flat()
  private names: MeshLambertMaterial[] = []
  private glow = 0
  private glass = new MeshLambertMaterial({ vertexColors: true })
  private pools: InstancedMesh
  private things: Things
  private sails = new Group()
  private gates: { gate: Gate; root: Group; t: number; v: number }[]

  constructor(farm: Farm, christmas: boolean) {
    const rand = seeded(4711), kit: Kit = { ground: new Grid(), mud: new Grid(), solid: new Grid(), clean: new Grid(), leaves: new Grid(), glass: new Grid(), rand }, { ground } = kit
    for (const t of tiles) ({ '.': track, y: yard, ',': pasture, o: orchard, w: wheat, s: stubble, p: ploughed, c: cabbages, k: pumpkins } as Record<string, typeof track>)[at(...t)](kit, t)
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (at(c, r) === '#') ground.at(c * TILE, r * TILE).quad(shade(COBBLES, 0.88), TILE, TILE, 0, 0, 0.004)
    for (const g of gateways) if (!g.yard) splodge(ground.at(g.x, g.z), shade(TRACK, 0.86), 0, 0, 5.4, 0.0085, rand, 40)
    for (const m of MUD) mud(kit, ...m)
    const labels = buildings(kit)
    borders(kit); pond(kit); cows(kit); countryside(kit)
    for (const p of APPLES) tree(kit, p.x, p.z, 2.1 + rand() * 0.35, 0xd9493a)
    const sail = sails().mesh(this.clean); this.sails.add(sail); this.sails.position.set(MILL.x, 12.4, MILL.z + 2.9); this.sails.rotation.x = -0.86
    this.gates = farm.gates.map(gate => { const root = new Group(); root.add(fiveBar(10.2).mesh(snowy())); root.position.set(gate.x, 0, gate.z); if (gate.along === 'z') root.rotation.y = Math.PI / 2; return { gate, root, t: 0, v: 0 } })
    this.pools = lights(); this.things = new Things(farm.things, board)
    this.root.add(...ground.meshes(snowy(), false), ...kit.mud.meshes(flat(), false), ...kit.solid.meshes(snowy()), ...kit.clean.meshes(this.clean), ...kit.leaves.meshes(this.leaves), ...kit.glass.meshes(this.glass, false), this.pools, this.things.root, this.sails, ...this.gates.map(g => g.root))
    if (christmas) this.root.add(christmasTree())
    void document.fonts.load('italic 900 100px Barlow').then(() => {
      const names = labels.map(l => words(...l))
      this.names = names.map(m => m.material); this.shine()
      this.root.add(...names)
    })
  }
  /** leaves: tint for every tree. glow: how brightly everything is lit, 0 to 1. */
  mood(leaves: number, glow: number) {
    this.leaves.color.set(leaves).multiplyScalar(1 + glow * 1.2)
    this.glass.color.set(glow ? 0x6b5a48 : 0xffffff); this.glass.emissive.set(0xffb04a).multiplyScalar(glow)
    this.pools.visible = glow > 0; (this.pools.material as MeshBasicMaterial).opacity = glow ** 2
    this.things.mood(glow); this.glow = glow; this.shine()
  }
  /** Names and the things they are on stand out after dark. */
  private shine() { this.clean.color.setRGB(1 + this.glow * 1.5, 1 + this.glow, 1 + this.glow * 0.5); for (const m of this.names) m.emissive.setScalar(this.glow * 0.75) }
  update(dt: number) {
    this.things.update(dt); this.sails.children[0].rotation.z -= dt * 0.55
    for (const g of this.gates) { // flat on its face, with a bounce
      if (!g.gate.down || g.t === 1.5 && !g.v) continue
      g.v += 16 * dt; g.t += g.v * dt
      if (g.t > 1.5) { g.t = 1.5; g.v = g.v > 1.5 ? -g.v * 0.3 : 0 }
      const way = g.gate.along === 'x' ? Math.sign(g.gate.dz) || 1 : Math.sign(g.gate.dx) || 1
      g.root.children[0].rotation.x = g.t * way
      g.root.position.y = 0.08
    }
  }
}

/** Painted lettering, lying flat or tilted towards the camera. */
function words(...[text, colour, width, x, z, ry, y, tilt = 0]: Label) {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')!, font = 'italic 900 150px Barlow, sans-serif'
  ctx.font = font
  canvas.width = Math.ceil(ctx.measureText(text).width) + 30; canvas.height = 150
  ctx.font = font; ctx.fillStyle = colour; ctx.textBaseline = 'middle'; ctx.fillText(text, 15, 80)
  const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace; map.anisotropy = 4
  const m = new Mesh(new PlaneGeometry(width, width * canvas.height / canvas.width).rotateX(-Math.PI / 2), new MeshLambertMaterial({ map, emissive: 0x000000, emissiveMap: map, transparent: true, depthWrite: false }))
  m.position.set(x, y + (tilt ? 0.08 : 0), z); m.rotation.set(tilt, ry, 0); m.receiveShadow = true
  return m
}
/** A wooden board on two legs, leaning back so that it can be read from above. */
function board(text: string) {
  const b = new Batch(), root = new Group(), w = 1 + text.length * 0.42
  for (const s of [-1, 1]) b.box(TIMBER, 0.16, 0.8, 0.16, { x: s * w * 0.35, z: -0.2 })
  b.box(TIMBER, w, 0.16, 1.4, { y: 0.85, rx: 0.5 }).box(WOOD, w - 0.16, 0.02, 1.24, { y: 1.01, rx: 0.5, z: 0.09 })
  root.add(b.mesh())
  void document.fonts.load('italic 900 100px Barlow').then(() => { const t = words(text, '#fff6e4', w - 0.5, 0, 0.12, 0, 1.0, 0.5); root.add(t) })
  return root
}

const tileOf = (g: Grid, t: Tile) => { const c = centre(t); return g.at(c.x, c.z) }
/** Trodden bare: gateways and mud, where nothing grows. */
const gateways = GATES.map(s => ({ ...sideAt(s), yard: at(s[0] + DIRS[s[2]][0], s[1] + DIRS[s[2]][1]) === 'y' }))
const bare = (x: number, z: number, r = 5.4) => muddy(x, z) || gateways.some(g => Math.hypot(g.x - x, g.z - z) < r)
/** A smooth, uneven patch of anything, in any colour. */
function splodge(b: Batch, colour: Colour, x: number, z: number, r: number, y: number, rand: () => number, n = 26, long = 1) {
  const wobble = rand() * 6, odd = rand() * 6
  b.poly(colour, Array.from({ length: n }, (_, i): XZ => { const a = i / n * Math.PI * 2, d = r * (0.9 + 0.09 * Math.sin(a * 2 + wobble) + 0.06 * Math.sin(a * 5 + odd)); return [Math.cos(a) * d * long, Math.sin(a) * d] }), { x, y, z })
}
function tufts(b: Batch, colour: Colour, rand: () => number, n: number, size = 9.4) { for (let i = 0; i < n; i++) b.quad(shade(colour, 0.8 + rand() * 0.42), 0.4 + rand() * 0.9, 0.14 + rand() * 0.2, (rand() - 0.5) * size, (rand() - 0.5) * size, 0.007, rand() * 3) }

/** A lane of packed earth and gravel: two ruts each way, grass creeping in from the verges. */
function track({ ground, rand }: Kit, t: Tile) {
  const b = tileOf(ground, t), ways = DIRS.map((_, d) => d).filter(d => !border(...t, d)), lanes = ways.filter(d => '.y'.includes(at(t[0] + DIRS[d][0], t[1] + DIRS[d][1]))), along = lanes.length === 2 && (lanes[0] + lanes[1]) % 2 === 0, ew = lanes.includes(0)
  b.quad(shade(VERGE, 0.96 + rand() * 0.08), TILE, TILE, 0, 0); tufts(b, VERGE, rand, 16)
  const tone = shade(TRACK, 0.98 + rand() * 0.04), y = 0.01
  b.disc(tone, KERB, 0, 0, y, 24)
  for (const d of ways) { const [x, z] = DIRS[d], field = !lanes.includes(d), w = (field ? 4.3 : KERB) * 2; b.quad(field ? shade(TRACK, 0.9) : tone, x ? 5 : w, x ? w : 5, x * 2.5, z * 2.5, field ? y - 0.003 : y) }
  for (const d of ways) if (ways.includes((d + 1) % 4)) { // round off the inside of each corner
    const [ax, az] = DIRS[d], [bx, bz] = DIRS[(d + 1) % 4], sx = ax + bx, sz = az + bz, a = Math.atan2(-sz, -sx), arc = Array.from({ length: 7 }, (_, i): XZ => { const q = a - Math.PI / 4 + i / 6 * Math.PI / 2; return [sx * 5 + Math.cos(q) * 1.5, sz * 5 + Math.sin(q) * 1.5] })
    b.poly(tone, [...arc, [sx * KERB, sz * KERB]], { y: y + 0.001 })
  }
  if (along) {
    const strip = (o: number, w: number, c: Colour, h: number, l = TILE, a = 0) => b.quad(c, ew ? l : w, ew ? w : l, ew ? a : o, ew ? o : a, h)
    for (const o of [-2.6, -1, 1, 2.6]) strip(o, 0.62, shade(TRACK, 0.93), y + 0.003)
    for (const o of [-2.6, -1, 1, 2.6]) strip(o, 0.3, shade(TRACK, 0.87), y + 0.004)
    const clump = (o: number, r: number, l: number) => { const u = (rand() - 0.5) * (TILE - l * 2), g = shade(VERGE, 0.92 + rand() * 0.14); splodge(b, g, ew ? u : o, ew ? o : u, ew ? r : l, y + 0.005 + rand() * 0.002, rand, 14, ew ? l / r : r / l) }
    for (let i = 0; i < 6; i++) clump((rand() - 0.5) * 0.3, 0.16 + rand() * 0.14, 0.4 + rand() * 0.7) // grass down the middle
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) clump(s * (KERB + 0.12), 0.22 + rand() * 0.26, 0.5 + rand() * 0.8)
  }
  for (let i = 0; i < 9; i++) b.disc(shade(TRACK, i % 2 ? 1.18 : 0.76), 0.08 + rand() * 0.09, (rand() - 0.5) * 6, (rand() - 0.5) * 6, y + 0.007, 5) // stones
}
/** Cobbles and concrete, swept on Sundays. */
function yard({ ground, rand }: Kit, t: Tile) {
  const b = tileOf(ground, t)
  for (const u of [-2.5, 2.5]) for (const v of [-2.5, 2.5]) b.quad(shade(COBBLES, 0.94 + rand() * 0.1), 5, 5, u, v)
  for (const o of [-5, 0]) b.quad(shade(COBBLES, 0.82), 0.08, TILE, o, 0, 0.004).quad(shade(COBBLES, 0.82), TILE, 0.08, 0, o, 0.004)
  for (let i = 0; i < 13; i++) b.quad(shade(COBBLES, 0.86 + rand() * 0.2), 0.5 + rand() * 0.4, 0.4, (rand() - 0.5) * 9, (rand() - 0.5) * 9, 0.006, 0)
  for (let i = 0; i < 9; i++) b.quad(shade(WHEAT, 0.85 + rand() * 0.3), 0.5 + rand() * 0.6, 0.07, (rand() - 0.5) * 9.4, (rand() - 0.5) * 9.4, 0.009, rand() * 3)
  if (rand() < 0.35) splodge(b, shade(COBBLES, 0.8), (rand() - 0.5) * 5, (rand() - 0.5) * 5, 0.8 + rand(), 0.007, rand)
}
function pasture({ ground, rand }: Kit, t: Tile) {
  const b = tileOf(ground, t)
  b.quad(shade(PASTURE, 0.97 + rand() * 0.06), TILE, TILE, 0, 0)
  for (let i = 0; i < 2; i++) splodge(b, shade(PASTURE, i ? 1.06 : 0.93), (rand() - 0.5) * 5, (rand() - 0.5) * 5, 1.4 + rand() * 1.1, 0.004 + i * 0.001, rand)
  tufts(b, PASTURE, rand, 20)
  for (let i = 0; i < 8; i++) b.disc([0xfdf8ea, 0xffdf6b, 0xfdf8ea][i % 3], 0.13, (rand() - 0.5) * 9, (rand() - 0.5) * 9, 0.011, 5) // daisies and buttercups
}
function orchard(kit: Kit, t: Tile) {
  const { ground, solid, rand } = kit, b = tileOf(ground, t), s = tileOf(solid, t)
  b.quad(shade(ORCHARD, 0.97 + rand() * 0.06), TILE, TILE, 0, 0); tufts(b, ORCHARD, rand, 18)
  for (let i = 0; i < 4; i++) { const a = rand() < 0.5 ? 1 : -1, q = rand() < 0.5 ? 1 : -1; s.blob([0xd9493a, 0xe8b23a][i % 2], 0.17, { x: a * (2.4 + rand() * 2), y: 0.14, z: q * (2.4 + rand() * 2) }, 0) } // windfalls
}
/** Standing corn in rows from east to west, high enough to lose a wheel in. */
function wheat(kit: Kit, t: Tile) {
  const { ground, solid, rand } = kit, b = tileOf(ground, t), s = tileOf(solid, t), c = centre(t)
  b.quad(shade(WHEAT, 0.72), TILE, TILE, 0, 0)
  for (let i = 0; i < 8; i++) for (let k = 0; k < 4; k++) {
    const x = -3.75 + k * 2.5, z = -4.4 + i * 1.25
    if (bare(c.x + x, c.z + z)) continue
    s.taper(shade(WHEAT, 0.92 + rand() * 0.16), 2.5, 0.42 + rand() * 0.12, 0.98, 2.44, 0.6, { x, z })
    if (rand() < 0.3) s.box(shade(WHEAT, 1.18), 0.5 + rand(), 0.06, 0.2, { x: x + (rand() - 0.5), y: 0.5, z })
  }
  if (rand() < 0.4) for (let i = 0; i < 4; i++) s.blob(0xe2583a, 0.13, { x: (rand() - 0.5) * 9, y: 0.55, z: (rand() - 0.5) * 9 }, 0) // poppies
}
function stubble({ ground, rand }: Kit, t: Tile) {
  const b = tileOf(ground, t)
  b.quad(shade(STUBBLE, 0.97 + rand() * 0.05), TILE, TILE, 0, 0)
  for (let i = 0; i < 8; i++) b.quad(shade(STUBBLE, i % 2 ? 0.9 : 1.08), TILE, 0.55, 0, -4.4 + i * 1.25, 0.004)
  for (let i = 0; i < 26; i++) b.quad(shade(STUBBLE, 0.74 + rand() * 0.5), 0.4 + rand() * 0.8, 0.09, (rand() - 0.5) * 9.2, (rand() - 0.5) * 9.4, 0.008, (rand() - 0.5) * 0.5)
}
function ploughed({ ground, solid, rand }: Kit, t: Tile) {
  const b = tileOf(ground, t), s = tileOf(solid, t), c = centre(t)
  b.quad(shade(SOIL, 0.92 + rand() * 0.04), TILE, TILE, 0, 0)
  for (let i = 0; i < 8; i++) for (let k = 0; k < 4; k++) { const x = -3.75 + k * 2.5, z = -4.4 + i * 1.25; if (!bare(c.x + x, c.z + z)) s.taper(shade(EARTH, 0.99 + ((i * 5 + t[1]) % 4) * 0.03), 2.5, 0.16, 0.72, 2.5, 0.28, { x, z }) }
  for (let i = 0; i < 10; i++) b.quad(shade(SOIL, 0.8 + rand() * 0.6), 0.3 + rand() * 0.5, 0.25, (rand() - 0.5) * 9.4, (rand() - 0.5) * 9.4, 0.006, rand() * 3)
}
function cabbages({ ground, solid, rand }: Kit, t: Tile) {
  const b = tileOf(ground, t), s = tileOf(solid, t), c = centre(t)
  b.quad(shade(EARTH, 0.92 + rand() * 0.04), TILE, TILE, 0, 0)
  for (let i = 0; i < 4; i++) b.quad(shade(EARTH, 1.12), TILE, 1.3, 0, -3.75 + i * 2.5, 0.004)
  for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) {
    const x = -4.1 + k * 1.66 + (rand() - 0.5) * 0.25, z = -3.75 + i * 2.5 + (rand() - 0.5) * 0.2, blue = i % 2 ? 0xa9c76c : 0x8fb98a
    if (bare(c.x + x, c.z + z)) continue
    s.blob(shade(blue, 0.78 + rand() * 0.1), 0.62, { x, y: 0.12, z, sy: 0.42, ry: rand() * 6 }, 0).blob(shade(blue, 1.05 + rand() * 0.12), 0.4, { x, y: 0.28, z, sy: 0.72, ry: rand() * 6 }, 0)
  }
}
function pumpkins({ ground, solid, rand }: Kit, t: Tile) {
  const b = tileOf(ground, t), s = tileOf(solid, t), c = centre(t)
  b.quad(shade(EARTH, 0.86 + rand() * 0.05), TILE, TILE, 0, 0)
  for (let i = 0; i < 5; i++) splodge(b, shade(0x7f9a48, 0.85 + rand() * 0.3), (rand() - 0.5) * 7.6, (rand() - 0.5) * 7.6, 1 + rand() * 0.9, 0.004 + i * 0.0012, rand, 9)
  for (let i = 0; i < 11; i++) {
    const x = (rand() - 0.5) * 9, z = (rand() - 0.5) * 9, r = 0.32 + rand() * 0.34
    if (bare(c.x + x, c.z + z)) continue
    s.blob(shade(0xec8a2f, 0.9 + rand() * 0.2), r, { x, y: r * 0.6, z, sy: 0.74 }).box(0x5f7a3a, 0.1, 0.18, 0.1, { x, y: r * 1.25, z, rz: 0.3 }).box(shade(0x7f9a48, 0.9), r * 1.5, 0.08, r * 1.2, { x: x + r, y: 0.06, z: z + r * 0.7, ry: rand() * 3 })
  }
}
/** Wet, brown and rutted, with the sky in it. */
function mud({ mud, rand }: Kit, x: number, z: number, r: number) {
  const b = mud.at(x, z)
  splodge(b, 0xa9855a, 0, 0, r * 1.2, 0.02, rand, 40); splodge(b, 0x8a6643, 0, 0, r * 1.05, 0.024, rand, 40); splodge(b, 0x71502f, 0, 0, r * 0.88, 0.028, rand, 40)
  const turn = rand() * 3, along = (u: number, v: number): XZ => [Math.cos(turn) * u - Math.sin(turn) * v, Math.sin(turn) * u + Math.cos(turn) * v]
  for (const v of [-1.35, -0.75, 0.7, 1.3]) { const bend = (rand() - 0.5) * 0.8, n = 9, edge = (w: number) => Array.from({ length: n }, (_, i): XZ => { const t = i / (n - 1) * 2 - 1; return along(t * r * 0.95, v + bend * t * t + w * (1 - t * t)) }); b.poly(0x5f4227, [...edge(0.17), ...edge(-0.17).reverse()], { y: 0.031 }) } // wheel tracks
  for (let i = 0; i < 4; i++) { const [u, v] = along((i - 1.5) * r * 0.42, (rand() - 0.5) * r * 0.9), q = 0.42 + rand() * 0.34; splodge(b, 0x8fa6ad, u, v, q, 0.036 + i * 0.002, rand, 20, 1.7); splodge(b, 0xc3d3d6, u - q * 0.25, v - q * 0.2, q * 0.42, 0.037 + i * 0.002, rand, 16, 2) } // puddles
  for (let i = 0; i < 14; i++) { const a = rand() * 6.3; b.disc(0x7c5838, 0.1 + rand() * 0.16, Math.cos(a) * r * (1.12 + rand() * 0.22), Math.sin(a) * r * (1.12 + rand() * 0.22), 0.02, 7) }
}

/** A gate `w` metres wide, lying along x with its foot at the origin. */
function fiveBar(w: number, b = new Batch(), at = { x: 0, z: 0 }, ry = 0) {
  const put = (c: Colour, l: number, h: number, u: number, y: number, rz = 0) => b.box(c, l, h, 0.1, { x: at.x + Math.cos(ry) * u, y, z: at.z - Math.sin(ry) * u, ry, rz })
  const n = w > 7 ? 2 : 1, l = w / n - 0.15
  for (let k = 0; k < n; k++) {
    const m = (k - (n - 1) / 2) * w / n
    for (let i = 0; i < 5; i++) put(CREAM, l, 0.12, m, 0.25 + i * 0.27)
    for (const s of [-1, 0, 1]) put(shade(CREAM, 0.88), 0.14, 1.35, m + s * (l / 2 - 0.06), 0.18)
    put(shade(CREAM, 0.88), Math.hypot(l / 2, 1.1), 0.1, m - l / 4, 0.75, 0.42 * 5 / l)
  }
  return b
}
/** Hedges, dry-stone walls and fences, with a gatepost each side of every way through. */
function borders(kit: Kit) {
  const { solid, leaves, rand } = kit
  for (const { kind, x0, z0, x1, z1 } of RUNS) {
    const l = Math.hypot(x1 - x0, z1 - z0), ew = z0 === z1, step = { hedge: 2, stone: 1.1, fence: 2.5, edge: 0, gate: 0 }[kind], n = Math.max(1, Math.round(l / (step || 1))), edge = [x0, x1].every(x => x <= 5 || x >= COLS * 10 - 15) || [z0, z1].every(z => z <= 5 || z >= ROWS * 10 - 15)
    if (!step) continue
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, d = l / n, box = (b: Batch, c: Colour, len: number, h: number, w: number, y: number, more = {}) => b.box(c, ew ? len : w, h, ew ? w : len, { y, ...more })
      if (kind === 'hedge') {
        const b = leaves.at(x, z), h = (edge ? 1.75 : 1.25) + rand() * 0.25, w = 1.1 + rand() * 0.15, c = shade(0xffffff, 0.56 + rand() * 0.1)
        b.taper(c, ew ? d + 0.1 : w, h, ew ? w : d + 0.1, ew ? d + 0.05 : w * 0.72, ew ? w * 0.72 : d + 0.05)
        for (let k = 0; k < 2; k++) { const u = (k - 0.5) * d * 0.6, v = (rand() - 0.5) * 0.45; b.blob(shade(0xffffff, 0.66 + rand() * 0.26), 0.44 + rand() * 0.2, { x: ew ? u : v, y: h - 0.05, z: ew ? v : u, sy: 0.6, ry: rand() * 6 }) }
        if (rand() < 0.2) solid.at(x, z).blob(rand() < 0.5 ? 0xfdf8ea : 0xe667a3, 0.13, { x: ew ? (rand() - 0.5) * d : 0.5, y: h * 0.8, z: ew ? 0.5 : (rand() - 0.5) * d }, 0)
        if (rand() < (edge ? 0.16 : 0.05)) tree(kit, x + (x < 5 ? -2.2 : x > COLS * 10 - 20 ? 2.2 : 0) * (ew ? 0 : 1), z + (ew && edge ? z < 10 ? -2.2 : 2.2 : 0), edge ? 1.7 + rand() * 0.7 : 1.35)
      } else if (kind === 'stone') {
        const b = solid.at(x, z), c = 0xb3aa95
        box(b, shade(c, 0.86 + rand() * 0.22), d + 0.02, 0.42, 0.74, 0); box(b, shade(c, 0.88 + rand() * 0.24), d * 0.62, 0.34, 0.62, 0.4, { x: ew ? -d * 0.18 : 0, z: ew ? 0 : -d * 0.18 }); box(b, shade(c, 0.84 + rand() * 0.24), d * 0.4, 0.3, 0.6, 0.4, { x: ew ? d * 0.3 : 0, z: ew ? 0 : d * 0.3 })
        for (let k = 0; k < 3; k++) { const u = (k - 1) * d / 3; box(b, shade(c, 0.98 + rand() * 0.22), 0.2, 0.34, 0.62, 0.72, { x: ew ? u : 0, z: ew ? 0 : u, rx: ew ? 0 : (rand() - 0.5) * 0.4, rz: ew ? (rand() - 0.5) * 0.4 : 0 }) }
      } else {
        const b = solid.at(x, z); for (const y of [0.4, 0.78, 1.12]) box(b, shade(WOOD, 0.95 + rand() * 0.15), d, 0.13, 0.09, y)
        b.box(shade(TIMBER, 1.1), 0.2, 1.4, 0.2, { x: ew ? -d / 2 : 0, z: ew ? 0 : -d / 2 }); if (i === n - 1) b.box(shade(TIMBER, 1.1), 0.2, 1.4, 0.2, { x: ew ? d / 2 : 0, z: ew ? 0 : d / 2 })
      }
    }
  }
  const ends = RUNS.filter(w => w.kind !== 'gate' && w.kind !== 'edge').flatMap(w => [[w.x0, w.z0, w.x1 - w.x0, w.z1 - w.z0], [w.x1, w.z1, w.x0 - w.x1, w.z0 - w.z1]])
  for (const [c, r, d] of GATES) {
    const p = sideAt([c, r, d]), [x, z] = DIRS[d], yard = at(c + x, r + z) === 'y', ew = d % 2 === 1
    let hung = yard
    for (const s of [1, -1]) {
      const [ex, ez, lx, lz] = ends.reduce((a, b) => { const off = ([u, v]: number[]) => ((ew ? u - p.x : v - p.z) * s < 3 || Math.abs(ew ? v - p.z : u - p.x) > 0.1 ? 99 : Math.abs(ew ? u - p.x : v - p.z)); return off(b) < off(a) ? b : a }), gap = Math.abs(ew ? ex - p.x : ez - p.z)
      if (gap > 7 || (ew ? ex - p.x : ez - p.z) * s < 3) continue
      const b = solid.at(ex, ez)
      if (yard) b.box(0xa89f8b, 0.95, 1.7, 0.95).box(0xc9c0aa, 1.15, 0.22, 1.15, { y: 1.7 }).blob(0xc9c0aa, 0.34, { y: 2.2 })
      else b.box(TIMBER, 0.34, 1.75, 0.34).taper(shade(TIMBER, 0.8), 0.4, 0.16, 0.4, 0.1, 0.1, { y: 1.75 })
      if (hung || gap < 5.9 || Math.hypot(lx, lz) < 6.4) continue
      hung = true // swung right back against the hedge, on the inside
      fiveBar(5.6, b, ew ? { x: s * 3, z: z * 0.95 } : { x: x * 0.95, z: s * 3 }, ew ? 0 : Math.PI / 2)
    }
  }
}
function pond({ ground, solid, rand }: Kit) {
  const { x0, x1, z, r } = POND, x = (x0 + x1) / 2, g = ground.at(x, z), h = (x1 - x0) / 2
  const shape = (d: number, k: number): XZ[] => Array.from({ length: 28 }, (_, i) => { const a = i / 28 * Math.PI * 2, q = d * (1 + Math.sin(a * 3 + 1) * 0.03 + Math.sin(a * 5) * 0.02 * k); return [Math.cos(a) * q + Math.sign(Math.cos(a)) * h * Math.min(1, Math.abs(Math.cos(a)) * 2), Math.sin(a) * q] })
  g.poly(0x8a7a4a, shape(r + 0.5, 1), { y: 0.012 }).poly(0x4f8595, shape(r - 0.3, 1), { y: 0.016 }).poly(0x5f9dad, shape(r - 1.3, 0.6), { y: 0.02 }).poly(0x71b1bf, shape(r - 3, 0.4), { y: 0.024, x: -0.6, z: -0.5 })
  for (let i = 0; i < 5; i++) { const a = 0.4 + i * 1.3; g.disc(0x74a04e, 0.5, Math.cos(a) * (h + 4.4), Math.sin(a) * 5.2, 0.03, 9).disc(0xf3a9c4, 0.18, Math.cos(a) * (h + 4.4) + 0.1, Math.sin(a) * 5.2, 0.034, 6) }
  for (let i = 0; i < 46; i++) { // reeds round the edge, except by the jetty
    const a = rand() * Math.PI * 2, u = Math.cos(a) * (r + 0.1) + Math.sign(Math.cos(a)) * h, v = Math.sin(a) * (r + 0.1)
    if (u > 8) continue
    const s = solid.at(x + u, z + v); s.box(shade(0x7f9a48, 0.85 + rand() * 0.4), 0.1, 0.9 + rand() * 0.7, 0.1, { rz: (rand() - 0.5) * 0.3, rx: (rand() - 0.5) * 0.3 }); if (i % 3 === 0) s.cylinder(0x6b4a30, 0.09, 0.4, { y: 1.2 }, 6)
  }
  const j = solid.at(x + h + r - 1.6, z)
  for (let i = 0; i < 8; i++) j.box(shade(WOOD, 0.9 + rand() * 0.2), 0.42, 0.1, 1.7, { x: -2 + i * 0.5, y: 0.42 })
  for (const u of [-2, 1.4]) for (const s of [-1, 1]) j.box(TIMBER, 0.18, 0.8, 0.18, { x: u, z: s * 0.75 })
}
/** Black and white, and not going anywhere. */
function cows({ solid, rand }: Kit) {
  for (const c of COWS) {
    const b = solid.put(c, c.yaw), W = 0xf6f1e8
    b.box(W, 1.35, 1.05, 2.5, { y: 0.85 }).taper(W, 1.35, 0.25, 2.5, 1, 2.2, { y: 1.9 }).box(DARK, 0.9, 0.95, 0.9, { x: 0.25, y: 1.02, z: 0.65 }).box(DARK, 1.0, 0.8, 0.8, { x: -0.22, y: 1.2, z: -0.7 }).box(DARK, 0.75, 0.06, 0.8, { x: 0.18, y: 2.12, z: 0.5 }).box(DARK, 0.6, 0.06, 0.95, { x: -0.18, y: 2.12, z: -0.6 })
    const low = rand() < 0.5 ? 0.75 : 1.5
    b.box(W, 0.6, 0.6, 0.9, { y: low + 0.1, z: 1.55, rx: 0.3 }).box(DARK, 0.62, 0.45, 0.5, { y: low + 0.32, z: 1.62 }).box(0xeaa9a0, 0.5, 0.34, 0.24, { y: low, z: 2 }).box(0xeaa9a0, 0.6, 0.3, 0.6, { y: 0.62, z: -0.6 }).box(W, 0.1, 0.1, 1.1, { y: 1.7, z: -1.5, rx: -1 })
    for (const s of [-1, 1]) { b.box(DARK, 0.34, 0.12, 0.2, { x: s * 0.44, y: low + 0.6, z: 1.45 }).box(0xe9dcc0, 0.09, 0.26, 0.09, { x: s * 0.22, y: low + 0.68, z: 1.4 }); for (const z of [-0.95, 0.95]) b.box(W, 0.3, 0.9, 0.3, { x: s * 0.46, z }) }
  }
}
/** The neighbours' fields, hedges, copses and sheep, on the other side of the outer hedge. */
function countryside(kit: Kit) {
  const { ground: g, solid, leaves, rand } = kit, hedge = (x: number, z: number, w: number, d: number) => leaves.at(x, z).box(shade(0xffffff, 0.56 + rand() * 0.18), w, 1.2 * (0.9 + rand() * 0.25), d)
  for (let r = -OUT; r < ROWS + OUT; r++) for (let c = -OUT; c < COLS + OUT; c++) {
    if (at(c, r) !== 'x') continue
    const x = c * TILE, z = r * TILE, b = g.at(x, z), edge = c >= 0 && r >= 0 && c < COLS && r < ROWS
    const f = ((Math.floor(c / 3) * 7 + Math.floor(r / 3) * 13) % 5 + 5) % 5, colour = edge ? VERGE : [PASTURE, 0xcaa654, 0xa3b05e, EARTH, 0x8a9c4e][f]
    b.quad(shade(colour, 0.95 + rand() * 0.08), TILE, TILE, 0, 0)
    if (edge) { tufts(b, VERGE, rand, 8); continue }
    if (f === 1 || f === 3) for (let i = 0; i < 5; i++) b.quad(shade(colour, 0.86), TILE, 0.7, 0, -4 + i * 2, 0.005)
    if (((c % 3) + 3) % 3 === 0) hedge(x - 5, z, 1.1, TILE)
    if (((r % 3) + 3) % 3 === 0) hedge(x, z - 5, TILE, 1.1)
    if (rand() < 0.3) tree(kit, x + (rand() - 0.5) * 8, z + (rand() - 0.5) * 8, 1.5 + rand() * 1.3)
    if (f === 0 && rand() < 0.5) { const s = solid.at(x, z); for (let i = 0; i < 3; i++) { const u = (rand() - 0.5) * 8, v = (rand() - 0.5) * 8, a = rand() * 6; s.blob(0xeee7d8, 0.55, { x: u, y: 0.75, z: v, sx: 1.5, ry: a }).blob(0x3b3836, 0.27, { x: u + Math.cos(a) * 0.85, y: 0.95, z: v - Math.sin(a) * 0.85 }) } }
  }
}

/** Pools of light over the doors and across the yard, after dark. The lamps by the lanes have their own. */
function lights() {
  const spots: [number, number, number, number][] = [
    [BARN.bay.x, BARN.bay.z - 1, 9, 0xffc27a], [HENHOUSE.bay.x, HENHOUSE.bay.z - 2, 8, 0xffc27a], [WORKSHOP.bay.x, WORKSHOP.bay.z - 2, 11, 0xffd9a0], [118, 92, 20, 0xffd9b0], [145, 109, 7, 0xffc27a], [245, 65, 9, 0xffc27a], [MILL.x, MILL.z + 6, 9, 0xffc27a],
  ]
  const pools = new InstancedMesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), pool(0xffffff), spots.length), m = new Matrix4()
  spots.forEach(([x, z, r, colour], i) => { pools.setMatrixAt(i, m.makeScale(r, 1, r).setPosition(x, 0.13 + i * 0.0002, z)); pools.setColorAt(i, new Color(colour).multiplyScalar(r > 12 ? 0.16 : 0.4)) })
  pools.frustumCulled = false
  return pools
}

/** The tree in the yard, for Christmas. */
function christmasTree() {
  const b = new Batch(), lit = new Batch(), root = new Group(), ring = (n: number, r: number, turn = 0) => Array.from({ length: n }, (_, i) => { const a = turn + i / n * Math.PI * 2; return { x: Math.cos(a) * r, z: Math.sin(a) * r } })
  b.cylinder(0x7d5d43, 1.15, 0.8, {}, 10).cylinder(0x5b4636, 0.25, 1.2, {}, 6)
  for (let i = 0; i < 4; i++) { // green branches with snow on top of each layer
    const r = 2 - i * 0.45, h = 2.2, y = 0.9 + i * 1.4
    b.cone(shade(0x2f6b45, 0.85 + i * 0.09), r, h, { y, ry: i * 0.4 }, 11).cone(0xeaf0ff, r * 0.86, h * 0.86, { y: y + h * 0.14 + 0.05, ry: i * 0.4 }, 11)
    ring(10 - i * 2, r * 0.93, i * 0.5).forEach((p, k) => lit.blob([0xffd27a, 0x7fd4ff, 0xff9ec0, 0xfff6e4][k % 4], 0.14, { ...p, y: y + 0.18 }))
  }
  lit.poly(0xffe08a, ring(10, 1).map(({ x, z }, i): XZ => i % 2 ? [x * 0.38, z * 0.38] : [x * 0.85, z * 0.85]), { y: 7.45 })
  root.add(b.mesh(), lit.mesh(new MeshBasicMaterial({ vertexColors: true }), false)); root.position.set(TREE.x, 0, TREE.z); root.scale.setScalar(1.15)
  return root
}
export function dispose(o: Object3D) {
  o.traverse(c => { const m = c as Mesh; m.geometry?.dispose(); (m as InstancedMesh).isInstancedMesh && (m as InstancedMesh).dispose(); for (const x of [m.material ?? []].flat() as Material[]) { (x as MeshBasicMaterial).map?.dispose(); x.dispose() } })
}
