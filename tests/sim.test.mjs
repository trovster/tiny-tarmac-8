import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { Raycaster, Vector3 } from 'three'
import { modules } from './harness.mjs'

const { server, result: [{ Vehicle, apart }, A, S, T, { Traffic }, { Bot }, { stickDrive }, Storage, { unlocked }, { Truck }, F] } =
  await modules(['game/Vehicle', 'world/Farm', 'game/Shift', 'game/Tow', 'game/Traffic', 'game/Bot', 'game/Input', 'game/Storage', 'ui/UI', 'models', 'game/Flock'])
after(() => server.close())
const DT = 1 / 120, idle = { steer: 0, throttle: 0, brake: 0, handbrake: 0 }
const open = { surfaceAt: () => ({ grip: 1, drag: 1 }), heightAt: () => 0, postsNear: () => [], wallsNear: () => [] }
function truck(boxes = 0, speed = 0) {
  const v = new Vehicle(); v.setBoxes(boxes); v.reset(0, 0, 0); drive(v, 1)
  while (v.speed < speed) v.step(DT, { ...idle, throttle: 1 }, open)
  return v
}
function drive(v, seconds, input = idle, world = open, each) {
  for (let t = 0; t < seconds; t += DT) { v.step(DT, { ...idle, ...(typeof input === 'function' ? input(t) : input) }, world); each?.(v) }
}
/** A swerve: hard one way, then hard the other. */
const flick = t => ({ steer: t < 0.7 ? 1 : t < 1.4 ? -1 : 0, throttle: 1 })
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), name = p => `${p.x.toFixed(0)},${p.z.toFixed(0)}`
const BAYS = [A.BARN.bay, A.HENHOUSE.bay, A.WORKSHOP.bay, ...A.HOMES.map((_, i) => new T.Tractor(i).ring)]
/** A shift of these jobs and nothing else: no traffic and no sheep. */
const shift = (jobs, more = {}) => new S.Shift({ id: 'chores', name: '', jobs, traffic: 0, flocks: 0, seed: 11, par: 99, ...more })
const place = (s, p, yaw = 0) => { s.vehicle.reset(p.x, p.z, yaw); s.step(DT, idle) }
const wait = (s, seconds, input = idle, each) => { for (let t = 0; t < seconds; t += DT) { s.step(DT, { ...idle, ...input }); each?.(s) } }
const kinds = s => s.events.splice(0).map(e => e.type)
/** On the lane in front of the barn, with a tractor in tow. */
const towing = (more = {}) => { const s = shift(['tractor'], more), p = s.tractor; place(s, p.ring, p.yaw); wait(s, 0.6); s.vehicle.reset(120, 60, Math.PI / 2); p.line(s.vehicle); s.events = []; return s }

test('farm: a full map with a hedge all round, every tile in reach and no dead ends', () => {
  assert(A.MAP.every(r => r.length === A.COLS))
  for (const [c, r] of A.tiles) for (let d = 0; d < 4; d++) if (A.at(c + A.DIRS[d][0], r + A.DIRS[d][1]) === 'x') assert(A.border(c, r, d), `the farm is open at ${c},${r}`)
  const start = A.tileAt(A.START.x, A.START.z), seen = new Set([start.join()]), queue = [start]
  while (queue.length) { const t = queue.pop(); for (const d of A.exits(t)) { const n = [t[0] + A.DIRS[d][0], t[1] + A.DIRS[d][1]]; if (!seen.has(n.join())) { seen.add(n.join()); queue.push(n) } } }
  for (const t of A.roomy) assert(seen.has(t.join()), `can't get to ${t}`)
  for (const t of A.tiles.filter(t => A.at(...t) === '.')) { assert(seen.has(t.join()), `can't get to ${t}`); assert(A.exits(t).length > 1, `dead end at ${t}`) }
})
test('farm: every bay has room for the truck, and there is a way between any two of them', () => {
  for (const a of BAYS) {
    assert(A.room(a, a) > 3.2, `too tight at ${name(a)}`)
    for (const b of BAYS) for (const d of A.exits(A.tileAt(a.x, a.z))) assert(A.route(A.tileAt(a.x, a.z), A.tileAt(b.x, b.z), d), `${name(a)} to ${name(b)}`)
  }
})
test('farm: a gap in the hedge wherever the map says there is a gate, and six shut ones that break', () => {
  for (const g of A.GATES) assert(!A.border(...g), `shut at ${g}`)
  const farm = new A.Farm(), { length } = farm.walls; assert.equal(farm.gates.length, 6)
  farm.smash(farm.gates[0], 1, 0); assert.equal(farm.walls.length, length - 1)
})
test('farm: lampposts, signs, scarecrows and churns stand clear of walls, bays, gateways and each other', () => {
  const { things } = new A.Farm()
  for (const kind of ['lamp', 'sign', 'scarecrow', 'churn']) assert(things.filter(t => t.kind === kind).length > 8, kind)
  for (const [i, t] of things.entries()) {
    assert(A.room(t, t) > -0.1, `a ${t.kind} in a wall at ${name(t)}`)
    for (const b of BAYS.slice(0, 3)) assert(far(t, b) > A.BAY - 0.4, `a ${t.kind} in the bay at ${name(b)}`)
    for (const g of A.GATES.map(A.sideAt)) assert(far(t, g) > 3, `a ${t.kind} in the gateway at ${name(g)}`)
    for (const o of things.slice(i + 1)) assert(far(t, o) > 0.9, `two things at ${name(t)}`)
  }
})
test('hay and hens: five for every shift, spread out, always in the same reachable places, and never in the mud', () => {
  for (const kind of ['hay', 'hens']) for (let seed = 1; seed < 60; seed++) {
    const list = S.spotList(kind, seed); assert.equal(list.length, 5); assert.deepEqual(S.spotList(kind, seed), list)
    list.forEach((p, i) => { assert(A.room(p, p) > 3.4, name(p)); assert(!A.muddy(p.x, p.z)); if (i) assert(far(p, list[i - 1]) >= 40) })
  }
})
test('surfaces: crops are slower than lanes, mud is slower than anything, and snow takes grip from all of them', () => {
  const dry = new A.Farm(), snow = new A.Farm(true), [x, z] = A.MUD[0], mud = { x, z }, hard = A.START, wheat = { x: 50, z: 30 }, drag = p => dry.surfaceAt(p.x, p.z).drag
  assert(drag(wheat) > drag(hard) * 4); assert(drag(mud) > drag(wheat) * 3)
  for (const p of [mud, hard, wheat]) assert(snow.surfaceAt(p.x, p.z).grip < dry.surfaceAt(p.x, p.z).grip * 0.8)
})
test('mud: a patch takes a good part of your speed, and never stops you dead', () => {
  const [x, z, r] = A.MUD.find(([x, z]) => x === 50 && z === 10), farm = new A.Farm(); farm.things.length = 0
  const run = world => { const v = new Vehicle(); v.reset(x - r - 6, z, Math.PI / 2); v.velocity.x = 11; let t = 0, slowest = 99; while (v.position.x < x + r + 2 && t < 20) { v.step(DT, { ...idle, throttle: 1 }, world); slowest = Math.min(slowest, v.speed); t += DT } return { t, slowest } }
  const wet = run(farm), dry = run(open)
  assert(wet.slowest < dry.slowest * 0.7, `${wet.slowest} / ${dry.slowest}`); assert(wet.slowest > 1.5, String(wet.slowest)); assert(wet.t > dry.t * 1.2)
})

test('truck: settles level and still', () => {
  for (const n of [0, 5]) { const v = truck(n); drive(v, 3); assert(v.up.y > 0.999); assert(v.speed < 0.02); assert.equal(v.grounded, 4) }
})
test('truck: steering right turns to the driver\'s right', () => {
  const v = truck(0, 5); drive(v, 1, { steer: 1 }) // heading south, so right is west
  assert(v.position.x < -0.5, String(v.position.x))
})
test('truck: bumps into round things with its nose, not only with its tail', () => {
  const v = truck(), wall = { x0: 0, z0: 14, x1: 0, z1: 14, r: 3 }; let hit = 0
  for (let t = 0; t < 4; t += DT) { v.step(DT, { ...idle, throttle: 1 }, { ...open, wallsNear: () => [wall] }); hit = Math.max(hit, v.events.wall) }
  assert(hit > 2); assert(v.position.z < 14 - 3 - 3.4, `the nose is ${(v.position.z + 3.75 - 11).toFixed(1)} m inside it`)
})
test('truck: a full load leans further, and neither ever topples', () => {
  const peak = n => { const v = truck(n, 10); let most = 0; drive(v, 4, flick, open, v => { most = Math.max(most, Math.abs(v.lean)); assert(v.up.y > 0.9) }); return most }
  const empty = peak(0), full = peak(5)
  assert(empty > 0.1 && full > empty * 1.2, `${empty} / ${full}`)
})
test('wheels: nothing shows through the bed, however hard the truck rocks', () => {
  const model = new Truck(), ray = new Raycaster(), down = new Vector3(), at = new Vector3()
  /** Looks straight down on an empty bed: the first thing to be seen has to be the planks. */
  const check = (v, what) => {
    model.update(v, 1, DT, [], 0); model.root.updateMatrixWorld(true)
    const bed = model.root.children[1]
    for (let x = -1.3; x <= 1.31; x += 0.2) for (const z of [-3.4, -2.7, -2.45, -2.2, -1.95, -1.7, -0.6, 0.6, 1.3]) {
      bed.localToWorld(at.set(x, 2.5, z)); down.set(0, -1, 0).transformDirection(bed.matrixWorld)
      ray.set(at, down)
      const [hit] = ray.intersectObject(model.root).filter(h => h.object.visible)
      assert(hit.object.parent === bed && Math.abs(bed.worldToLocal(hit.point).y - 1.12) < 0.02, `${what}: something shows through the bed at ${x.toFixed(2)}, ${z}`)
    }
  }
  for (const n of [0, 5]) {
    const v = truck(n, 12); let k = 0
    check(v, 'level')
    drive(v, 4, flick, open, v => { if (k++ % 6 === 0) check(v, `${n} boxes, lean ${v.lean.toFixed(2)}`) })
  }
})

test('hay: only the bale the arrow points at is there, and the fifth sends you to the barn', () => {
  const s = shift(['hay']), ids = []
  for (let i = 0; i < 5; i++) { assert.equal(s.target.kind, 'item'); ids.push(s.next.id); place(s, s.target); assert.equal(s.onboard, i + 1) }
  assert.equal(new Set(ids).size, 5); assert.equal(s.next, undefined); assert.equal(s.target.kind, 'barn')
  assert(kinds(s).includes('full'))
  place(s, A.BARN.bay); wait(s, 4)
  assert.equal(s.onboard, 0); assert(s.done); assert.equal(s.events.filter(e => e.type === 'drop').length, 5)
})
test('hay: the barn waits for all five, and for the truck to stop', () => {
  const s = shift(['hay'])
  for (let i = 0; i < 4; i++) place(s, s.target)
  const { next } = s; place(s, A.BARN.bay); wait(s, 2); assert.equal(s.onboard, 4)
  place(s, next); s.vehicle.reset(A.BARN.bay.x - 3, A.BARN.bay.z, Math.PI / 2); s.vehicle.velocity.x = 6; wait(s, 0.3, { throttle: 1 }); assert(!s.busy)
})
test('hay: a hard hit loses the top bale on to a clear spot, and the arrow points to it', () => {
  const s = shift(['hay']); for (let i = 0; i < 5; i++) place(s, s.target)
  const top = s.stack.at(-1); s.farm.things.length = 0; s.vehicle.reset(113, 88, Math.PI); s.vehicle.velocity.z = -11; wait(s, 0.8, { throttle: 1 })
  assert.equal(s.lost, 1); assert.equal(s.onboard, 4); assert.equal(s.dropped[0].item, top)
  const [d] = s.dropped; assert.deepEqual([s.target.kind, s.target.x, s.target.z], ['item', d.x, d.z]); assert(A.room(d, d) > 3.4)
  wait(s, 1.2); place(s, d); assert.equal(s.stack.at(-1), top); assert.equal(s.target.kind, 'barn')
})
/** Drives at the hen from 24 m away, at no more than this speed, for a few seconds. */
const approach = (s, speed, seconds) => {
  const { hen } = s.next, v = s.vehicle; s.farm.surfaceAt = () => ({ grip: 1, drag: 1 }); s.farm.wallsNear = () => []; s.farm.things.length = 0
  v.reset(hen.x - 24, hen.z, Math.PI / 2); v.velocity.x = speed
  for (let t = 0; t < seconds && !s.onboard; t += DT) { const turn = T.angle(Math.atan2(hen.x - v.position.x, hen.z - v.position.z) - v.yaw); s.step(DT, { ...idle, steer: Math.max(-1, Math.min(1, -turn * 2)), throttle: v.speed < speed ? 1 : 0 }) }
}
test('hens: one runs from a truck in a hurry, and hops aboard one that creeps up', () => {
  const s = shift(['hens']); approach(s, 4, 9)
  assert.equal(s.onboard, 1); assert(!kinds(s).includes('squawk'), 'crept up on, it never ran')
  const q = shift(['hens']), { x, z } = q.next; approach(q, 11, 1.6)
  assert(kinds(q).includes('squawk')); assert(q.onboard || far(q.next, { x, z }) > 3, 'it stayed where it was')
})
test('hens: five in the henhouse finish the job, a hard knock lets one off, and it can be caught again', () => {
  const s = shift(['hens']); for (let i = 0; i < 5; i++) place(s, s.target)
  assert.equal(s.onboard, 5); assert.equal(s.target.kind, 'henhouse')
  s.farm.things.length = 0; s.vehicle.reset(113, 88, Math.PI); s.vehicle.velocity.z = -11; wait(s, 0.8, { throttle: 1 })
  assert.equal(s.lost, 1); assert(s.dropped[0].hen)
  wait(s, 1.2); place(s, s.dropped[0]); wait(s, 0.1); assert.equal(s.onboard, 5)
  place(s, A.HENHOUSE.bay); wait(s, 4); assert(s.done)
})
test('hens: one on the run never leaves the farm or stops where the truck can not go', () => {
  for (let seed = 1; seed < 12; seed++) {
    const s = shift(['hens'], { seed }), { hen } = s.next
    for (let k = 0; k < 3; k++) { s.vehicle.reset(hen.x - 9, hen.z + 2, 0); for (let t = 0; t < 4 && !s.onboard; t += DT) { s.vehicle.reset(s.vehicle.position.x, s.vehicle.position.z, 0); s.step(DT, { ...idle, horn: true }) } }
    if (!s.onboard) assert(A.room(hen, hen) > 0.4, `stuck at ${name(hen)}`)
  }
})
test('tractor: the truck has to have its back to it', () => {
  const s = shift(['tractor']), p = s.tractor
  place(s, p.ring, p.yaw + Math.PI); wait(s, 1); assert.equal(p.state, 'parked'); assert.equal(kinds(s).filter(k => k === 'nose').length, 1, 'and it is told so once')
  place(s, p.ring, p.yaw); wait(s, 1); assert(s.towing); assert(kinds(s).includes('hitch')); assert.equal(s.target.kind, 'workshop')
})
test('tractor: follows like a trailer, on a bar that never stretches, and never folds past the truck', () => {
  const s = towing(), v = s.vehicle, p = s.tractor; s.farm.wallsNear = () => []; s.farm.things.length = 0
  for (let t = 0; t < 14; t += DT) {
    s.step(DT, { ...idle, throttle: v.speed < 6 ? 1 : 0, steer: Math.sin(t * 0.9) })
    const h = T.hitchOf(v); assert(Math.abs(far(h, p) - T.BAR) < 0.05, far(h, p)); assert(Math.abs(T.angle(p.yaw - v.yaw)) < 1.5)
  }
  assert(s.towing)
})
test('tractor: hitting something hard breaks the bar and costs £500, and it can be hitched up again', () => {
  const s = towing(), p = s.tractor, v = s.vehicle; s.farm.things.length = 0
  v.reset(120, 60, Math.PI / 2); p.line(v); v.velocity.x = 10; wait(s, 0.3, { throttle: 1 })
  s.farm.walls.push({ x0: v.position.x - 4.8, z0: 60, x1: v.position.x - 4.8, z1: 60, r: 0.4 }) // a post, between the truck and the tractor
  wait(s, 0.5, { throttle: 1 })
  assert(!s.towing, 'the bar holds'); assert.equal(s.lost, 1); assert.equal(s.owed, 500)
  wait(s, 1.5); assert.equal(p.state, 'parked'); assert.equal(s.target.kind, 'tractor')
  place(s, p.ring, p.yaw); wait(s, 0.6); assert(s.towing)
})
test('tractor: let go outside the workshop, it drives itself in, whichever way it was facing', () => {
  for (const yaw of [0, 1, 2, 3].map(k => k * Math.PI / 2)) {
    const s = shift(['tractor', 'hay']), p = s.tractor
    place(s, p.ring, p.yaw); wait(s, 0.6); s.vehicle.reset(A.WORKSHOP.bay.x, A.WORKSHOP.bay.z, yaw); p.line(s.vehicle); wait(s, 0.6)
    assert.equal(p.state, 'leaving'); assert.equal(s.kind, 'hay'); wait(s, 16); assert.equal(p.state, 'home', `facing ${yaw.toFixed(1)}`); assert(p.z < 73)
  }
})
test('tractor: throwing the truck about never puts it or the truck off the farm', () => {
  for (const seed of [1, 2, 3, 4]) {
    const s = towing({ seed }), v = s.vehicle, p = s.tractor; let k = seed * 7.3
    for (let t = 0; t < 30; t += DT) {
      if (Math.floor(t) !== Math.floor(t - DT)) k = Math.sin(k * 91.7) * 43.1
      s.step(DT, { ...idle, steer: Math.sin(k), throttle: k % 1 > -0.6 ? 1 : 0, brake: k % 1 > -0.6 ? 0 : 1 })
      assert(Number.isFinite(p.x + p.z + v.position.x), 'lost')
      for (const q of [p, v.position]) assert.notEqual(A.at(...A.tileAt(q.x, q.z)), 'x', `out at ${name(q)}`)
      if (p.state === 'parked' && t % 2 < DT) { place(s, p.ring, p.yaw); wait(s, 0.5) }
    }
  }
})

/** The truck in the lane, 16 m short of a flock that has been standing there for a while. */
const meeting = () => { const s = shift(['hay'], { flocks: 3 }), f = s.flocks[2], v = s.vehicle; s.farm.things.length = 0; v.reset(f.x - 16, f.z, Math.PI / 2); wait(s, 1); s.events = []; return { s, f, v } }
const inLane = f => f.sheep.filter(o => Math.abs(o.z - f.z) < 4).length
test('sheep: a flock stands right across the lane, and there is no way round it', () => {
  const { s, f, v } = meeting(); assert.equal(s.ahead, f); assert(inLane(f) >= 7)
  for (let t = 0; t < 8; t += DT) s.step(DT, { ...idle, throttle: v.speed < 2.5 ? 1 : 0 })
  assert(v.position.x < f.x + 4, 'it drove through them'); assert(inLane(f) >= 5, 'they moved for a nudge'); assert(kinds(s).includes('baa')); assert.equal(s.lost, 0); assert.equal(s.owed, 0)
})
test('sheep: the horn clears the road, every time, and out of hearing it does nothing', () => {
  const { s, f, v } = meeting()
  v.reset(f.x - F.HEAR - 12, f.z, Math.PI / 2); s.step(DT, { ...idle, horn: true }); assert.equal(f.mode, 'stand', 'too far away to hear')
  v.reset(f.x - 14, f.z, Math.PI / 2); s.step(DT, { ...idle, horn: true }); assert.equal(f.mode, 'scatter'); assert(kinds(s).includes('scatter'))
  wait(s, 3); assert.equal(inLane(f), 0, 'some of them are still there'); assert.equal(s.ahead, undefined)
  for (let t = 0; t < 7; t += DT) s.step(DT, { ...idle, throttle: v.speed < 8 ? 1 : 0 })
  assert(v.position.x > f.x + 12, 'the way is not clear')
})
test('sheep: they come back to stand in the road when the truck has gone, and never end up inside a wall or the truck', () => {
  const s = shift(['hay'], { flocks: 6 }); let stood = new Set()
  for (let t = 0; t < 150; t += DT) { s.step(DT, { ...idle, horn: t % 20 < DT }); s.flocks.forEach((f, i) => { if (f.mode === 'stand') stood.add(i) }); for (const f of s.flocks) for (const o of f.sheep) assert(Number.isFinite(o.x + o.z) && far(o, f) < 26, `one wandered off to ${name(o)}`) }
  assert.equal(stood.size, 6)
})
test('bills: a churn is £5, a sign £40 and a scarecrow £100, and none costs you what you carry; a lamppost is £250 and does', () => {
  for (const [kind, cost, lost] of [['churn', 5, 0], ['sign', 40, 0], ['scarecrow', 100, 0], ['lamp', 250, 1]]) {
    const s = shift(['hay']); place(s, s.target)
    const clear = (t, [x, z]) => A.room({ x: t.x - x * 7, z: t.z - z * 7 }, t) > 0.3, t = s.farm.things.find(t => t.kind === kind && A.DIRS.some(d => clear(t, d))), [x, z] = A.DIRS.find(d => clear(t, d))
    s.farm.things.splice(0, Infinity, t); s.farm.wallsNear = () => [] // on its own
    s.vehicle.reset(t.x - x * 7, t.z - z * 7, Math.atan2(x, z)); s.vehicle.velocity.set(x * 9, 0, z * 9)
    for (let k = 0; k < 1.2 && !t.down; k += DT) s.step(DT, idle)
    assert(t.down, kind); assert.equal(s.hits[kind], 1); assert.equal(s.owed, cost); assert.equal(s.lost, lost, kind)
  }
})
test('bills: a shut gate breaks for £75 when you drive through it, and holds when you creep up to it', () => {
  const at = () => { const s = shift(['hay']), g = s.farm.gates.find(g => g.along === 'x' && g.z < 20); s.farm.things.length = 0; s.vehicle.reset(g.x, g.z - 6, 0); return { s, g, v: s.vehicle } }
  const a = at(); a.v.velocity.z = 9; wait(a.s, 1.2, { throttle: 1 }); assert(a.g.down); assert.equal(a.s.owed, 75); assert(a.v.position.z > a.g.z)
  const b = at(); for (let t = 0; t < 4; t += DT) b.s.step(DT, { ...idle, throttle: b.v.speed < 1.5 ? 1 : 0 }); assert(!b.g.down); assert(b.v.position.z < b.g.z)
})
test('recovering puts the truck on clear ground, upright, with its tractor straight behind it', () => {
  const s = towing(); s.vehicle.rotation.setFromAxisAngle({ x: 0, y: 0, z: 1 }, 3); wait(s, 2.2)
  assert(s.vehicle.up.y > 0.9); assert(s.towing); assert(T.fits(s.tractor, s.farm.walls))
})
test('stars', () => {
  const [d] = S.SHIFTS
  assert.deepEqual(S.starsFor(d, d.par, 0), [true, true, true]); assert.deepEqual(S.starsFor(d, d.par + 1, 2), [true, false, false])
})

test('traffic: ten minutes at the busiest never jams or crashes', () => {
  const traffic = new Traffic(6), truck = new Vehicle(); truck.reset(120, 90, 0)
  let worst = 0, laps = traffic.movers.map(() => 0)
  for (let t = 0; t < 600; t += DT) {
    traffic.step(DT, truck, [])
    traffic.movers.forEach((m, i) => { laps[i] += m.v * DT / m.path.length; worst = Math.max(worst, m.blocked) })
    if (Math.floor(t * 4) !== Math.floor((t - DT) * 4)) for (const [i, a] of traffic.movers.entries()) for (const b of traffic.movers.slice(i + 1)) assert(apart(a.wall.x0, a.wall.z0, a.wall.x1, a.wall.z1, b.wall) - a.wall.r > -0.3, `${a.kind} and ${b.kind} touch at ${name(a)}`)
  }
  assert(worst < 15, `something waited ${worst.toFixed(0)} s`); assert(laps.every(n => n > 4), laps.map(n => n.toFixed(1)).join())
})
for (const def of S.SHIFTS) test(`the bot works ${def.name} in the par time without losing anything, sheep and all`, () => {
  const s = new S.Shift(def), bot = new Bot(s)
  while (!s.done && s.time < def.par * 2) s.step(DT, bot.input(DT))
  assert(s.done, 'not finished'); assert.equal(s.lost, 0); assert.equal(s.owed, 0)
  assert(s.time <= def.par && s.time > def.par * 0.9, `par ${def.par} but the bot took ${s.time.toFixed(1)}`)
})

test('thumbstick: turns the short way round to the heading, and backs up when pulled behind', () => {
  assert.equal(stickDrive(0.1, 0, 0).throttle, 0)
  assert(stickDrive(1, 0, 0).steer < 0); assert(stickDrive(1, 0, Math.PI).steer > 0)
  const ahead = stickDrive(0, 1, 0); assert.equal(ahead.throttle, 1); assert(Math.abs(ahead.steer) < 1e-6)
  const back = stickDrive(0, -1, 0); assert.equal(back.throttle, 0); assert.equal(back.brake, 1)
})

test('progress: finishing a shift opens the next, stars are kept, and unreadable data starts fresh', () => {
  const data = new Map()
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) } })
  assert.deepEqual([0, 1, 2].map(unlocked), [true, false, false])
  Storage.saveBest('chores', 100, [true, true, false])
  assert.deepEqual([0, 1, 2].map(unlocked), [true, true, false])
  assert.deepEqual(Storage.saveBest('chores', 120, [true, false, true]), { best: { time: 100, stars: [true, true, true] }, record: false })
  for (const bad of ['{oops', '7', '{"time":"x"}', '[]']) { data.set('tt-farm:best:chores', bad); assert.equal(Storage.loadBest('chores'), null, bad); assert(!unlocked(1)) }
  globalThis.location = { search: '?unlock' }
  try { assert(S.SHIFTS.every((_, i) => unlocked(i))) } finally { delete globalThis.location }
  assert(!unlocked(1))
})
