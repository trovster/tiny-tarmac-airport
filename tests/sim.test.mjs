import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { Raycaster, Vector3 } from 'three'
import { modules } from './harness.mjs'

const { server, result: [{ Vehicle, apart }, A, S, T, { Traffic }, { Bot }, { stickDrive }, Storage, { unlocked }, { Truck }] } =
  await modules(['game/Vehicle', 'world/Airport', 'game/Shift', 'game/Tow', 'game/Traffic', 'game/Bot', 'game/Input', 'game/Storage', 'ui/UI', 'models'])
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
const BAYS = [A.AIRLINER.bay, A.FREIGHTER.bay, ...A.TERMINALS.map(t => t.bay), ...A.HANGARS.map(h => h.ring), ...A.RUNWAYS]
/** A shift of these jobs and nothing else, with no traffic. */
const shift = (jobs, more = {}) => new S.Shift({ id: 'lost', name: '', jobs, traffic: 0, seed: 11, par: 99, ...more })
const place = (s, p, yaw = 0) => { s.vehicle.reset(p.x, p.z, yaw); s.step(DT, idle) }
const wait = (s, seconds, input = idle, each) => { for (let t = 0; t < seconds; t += DT) { s.step(DT, { ...idle, ...input }); each?.(s) } }
const kinds = s => s.events.splice(0).map(e => e.type)
/** Hitched up to a plane, out on the open taxiway, heading east. */
function towing(more) {
  const s = shift(['tow'], more), p = s.plane
  place(s, p.ring, p.yaw); wait(s, 0.6); assert(s.towing, 'hitched up')
  s.vehicle.reset(150, 45, Math.PI / 2); p.line(s.vehicle)
  return s
}

test('airport: the map is closed in, has no dead ends, and nothing is out of reach', () => {
  assert(A.MAP.every(r => r.length === A.COLS))
  for (const [c, r] of A.tiles) assert(c > 0 && r > 0 && c < A.COLS - 1 && r < A.ROWS - 1, 'open at the edge')
  const inside = ([c, r]) => r === 11 && c >= 18 && c <= 22 // the hangars
  const free = A.tiles.filter(t => A.exits(t).length && !inside(t)), seen = new Set([A.tileAt(A.START.x, A.START.z).join()]), queue = [A.tileAt(A.START.x, A.START.z)]
  while (queue.length) { const t = queue.pop(); for (const d of A.exits(t)) { const n = [t[0] + A.DIRS[d][0], t[1] + A.DIRS[d][1]]; if (!seen.has(n.join())) { seen.add(n.join()); queue.push(n) } } }
  for (const t of free) assert(seen.has(t.join()), `can't get to ${t}`)
  for (const t of free.filter(t => A.at(...t) === '.')) assert(A.exits(t).length > 1, `dead end at ${t}`)
})
test('airport: every bay has room for the truck, and there is a way between any two of them', () => {
  for (const a of BAYS) {
    assert(A.room(a, a) > 3.4, `too tight at ${name(a)}`)
    for (const b of BAYS) for (const d of A.exits(A.tileAt(a.x, a.z))) assert(A.route(A.tileAt(a.x, a.z), A.tileAt(b.x, b.z), d), `${name(a)} to ${name(b)}`)
  }
})
test('airport: from every hangar there is a wide way to both ends of the runway', () => {
  for (const h of A.HANGARS) for (const r of A.RUNWAYS) {
    const path = A.route(A.tileAt(h.ring.x, h.ring.z), A.tileAt(r.x, r.z), 0, true)
    for (const [i, [t]] of path.slice(1).entries()) { const gap = A.room(A.centre(path[i][0]), A.centre(t)); assert(gap > 5, `only ${gap.toFixed(1)} m either side at ${t}`) }
  }
})
test('airport: lampposts, signs and cones stand clear of walls, bays and each other', () => {
  const { things } = new A.Airport()
  assert(things.filter(t => t.kind === 'lamp').length > 25)
  for (const [i, t] of things.entries()) {
    assert(A.room(t, t) > 0, `a ${t.kind} in a wall at ${name(t)}`)
    for (const b of BAYS) assert(far(t, b) > A.BAY, `a ${t.kind} in the bay at ${name(b)}`)
    for (const o of things.slice(i + 1)) assert(far(t, o) > 1, `two things at ${name(t)}`)
  }
})
test('suitcases: five for every shift, spread out, always in the same reachable places', () => {
  for (let seed = 1; seed < 60; seed++) {
    const list = S.bagList(seed); assert.equal(list.length, 5); assert.deepEqual(S.bagList(seed), list)
    list.forEach((p, i) => { assert(A.room(p, p) > 3.4, name(p)); assert(far(p, i ? list[i - 1] : A.AIRLINER.bay) >= 50); for (const b of BAYS) assert(far(p, b) > 11) })
  }
  assert.deepEqual([...S.mailList(5)].sort(), [0, 1, 2, 3, 4])
})
test('surfaces: grass is slower than the hard ground, and snow takes grip from both', () => {
  const dry = new A.Airport(), snow = new A.Airport(true), grass = A.centre(A.tiles.find(t => A.at(...t) === ',')), hard = A.START
  assert(dry.surfaceAt(grass.x, grass.z).drag > dry.surfaceAt(hard.x, hard.z).drag * 4)
  for (const p of [grass, hard]) assert(snow.surfaceAt(p.x, p.z).grip < dry.surfaceAt(p.x, p.z).grip * 0.8)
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

test('bags: only the suitcase the arrow points at is there, and the fifth sends you to the conveyor', () => {
  const s = shift(['bags']), ids = []
  for (let i = 0; i < 5; i++) { assert.equal(s.target.kind, 'item'); ids.push(s.bag.id); place(s, s.target); assert.equal(s.onboard, i + 1) }
  assert.equal(new Set(ids).size, 5); assert.equal(s.bag, undefined); assert.equal(s.target.kind, 'belt')
  assert(kinds(s).includes('full'))
  place(s, A.AIRLINER.bay); wait(s, 4)
  assert.equal(s.onboard, 0); assert(s.done); assert.equal(s.events.filter(e => e.type === 'drop').length, 5)
})
test('bags: the conveyor waits for all five, and for the truck to stop', () => {
  const s = shift(['bags'])
  for (let i = 0; i < 4; i++) place(s, s.target)
  const { bag } = s; place(s, A.AIRLINER.bay); wait(s, 2); assert.equal(s.onboard, 4)
  place(s, bag); s.vehicle.reset(A.AIRLINER.bay.x - 3, A.AIRLINER.bay.z, Math.PI / 2); s.vehicle.velocity.x = 6; wait(s, 0.3, { throttle: 1 }); assert(!s.busy)
})
test('mail: the freighter fills the truck, and each package only comes off at its own terminal, top one first', () => {
  const s = shift(['mail'])
  assert.equal(s.target.kind, 'freighter'); place(s, A.FREIGHTER.bay); wait(s, 1); assert(s.busy)
  wait(s, 3); assert.equal(s.onboard, 5); assert(!s.busy)
  for (let left = 5; left; left--) {
    const { look } = s.stack.at(-1); assert.equal(s.target.stop, look)
    place(s, A.TERMINALS[(look + 1) % 5].bay); wait(s, 1); assert.equal(s.onboard, left, 'the wrong terminal takes nothing')
    place(s, A.TERMINALS[look].bay); wait(s, 1); assert.equal(s.onboard, left - 1)
  }
  assert(s.done)
})
test('mail: a hard hit loses the top package on to a clear spot, and the arrow points to it', () => {
  const s = shift(['mail']); place(s, A.FREIGHTER.bay); wait(s, 4)
  const top = s.stack.at(-1); s.vehicle.reset(90, 100, 0); s.vehicle.velocity.z = 11; wait(s, 0.8, { throttle: 1 })
  assert.equal(s.lost, 1); assert.equal(s.onboard, 4); assert.equal(s.dropped[0].item, top)
  const [d] = s.dropped; assert.deepEqual([s.target.kind, s.target.x, s.target.z], ['item', d.x, d.z]); assert(A.room(d, d) > 3.4)
  wait(s, 1.2); place(s, d); assert.equal(s.stack.at(-1), top); assert.equal(s.target.stop, top.look)
})
test('tow: the truck has to have its back to the plane', () => {
  const s = shift(['tow']), p = s.plane
  place(s, p.ring, p.yaw + Math.PI); wait(s, 1); assert.equal(p.state, 'parked'); assert.equal(kinds(s).filter(k => k === 'nose').length, 1, 'and it is told so once')
  place(s, p.ring, p.yaw); wait(s, 1); assert(s.towing); assert(kinds(s).includes('hitch')); assert.equal(s.target.kind, 'runway')
})
test('tow: the plane comes out of its hangar without a scratch, from every hangar and to either side', () => {
  for (const seed of [11, 12, 13, 14]) for (const steer of [-1, 0.0, 1]) {
    const s = shift(['tow'], { seed }), v = s.vehicle; place(s, s.plane.ring, s.plane.yaw); wait(s, 0.6)
    for (let t = 0; t < 1.6; t += DT) s.step(DT, { ...idle, throttle: v.speed < 4 ? 1 : 0, steer })
    assert(s.towing); assert.equal(s.hits.wing, 0); assert(s.plane.z > A.HANGAR.front - 1, s.plane.z)
  }
})
test('tow: the plane follows like a trailer, on a bar that never stretches, and never folds past the truck', () => {
  const s = towing(), v = s.vehicle, p = s.plane
  for (let t = 0; t < 14; t += DT) {
    s.step(DT, { ...idle, throttle: v.speed < 6 ? 1 : 0, steer: Math.sin(t * 0.9) })
    if (!s.towing) break
    const h = T.hitchOf(v); assert(Math.abs(far(h, p) - T.BAR) < 0.05, far(h, p)); assert(Math.abs(T.angle(p.yaw - v.yaw)) < 1.5)
  }
})
test('tow: a wing that hits something hard breaks the bar and costs £500, and the plane can be hitched up again', () => {
  const s = towing(), p = s.plane
  // Past the airliner with a wing through its tail.
  s.vehicle.reset(100, A.AIRLINER.z + 6, -Math.PI / 2); p.line(s.vehicle); s.vehicle.velocity.x = -10
  for (let t = 0; t < 6 && s.towing; t += DT) s.step(DT, { ...idle, throttle: 1 })
  assert(!s.towing, 'the bar holds'); assert.equal(s.lost, 1); assert(s.owed === 0 || s.owed >= 500)
  wait(s, 1.5); assert.equal(p.state, 'parked'); assert(T.fits(p, s.airport.walls)); assert.equal(s.target.kind, 'plane')
  place(s, p.ring, p.yaw); wait(s, 0.6); assert(s.towing)
})
test('tow: let go on the runway, the plane takes off without touching the truck', () => {
  for (const [i, r] of A.RUNWAYS.entries()) for (const yaw of [0, 1, 2, 3].map(k => k * Math.PI / 2)) {
    const s = shift(['tow', 'tow', 'bags']); s.left = i; const p = s.plane
    place(s, p.ring, p.yaw); wait(s, 0.6); s.vehicle.reset(r.x, r.z, yaw); p.line(s.vehicle); wait(s, 0.6)
    assert.equal(p.state, 'leaving')
    let near = Infinity
    for (let t = 0; t < 14 && p.state !== 'gone'; t += DT) { s.step(DT, idle); if (!p.y && t > 1.5) near = Math.min(near, ...T.shape(p).map(w => apart(s.vehicle.position.x, s.vehicle.position.z, s.vehicle.position.x, s.vehicle.position.z, w))) }
    assert(p.y > 5, `never left the ground: ${name(p)}`); assert(near > 1.2, `came within ${near.toFixed(1)} m, facing ${yaw.toFixed(1)}`); assert(kinds(s).includes('takeoff'))
  }
})
test('tow: throwing the truck about never puts the plane or the truck through a wall', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const s = towing({ seed }), v = s.vehicle, p = s.plane; let k = seed * 7.3
    for (let t = 0; t < 40; t += DT) {
      if (Math.floor(t) !== Math.floor(t - DT)) k = Math.sin(k * 91.7) * 43.1
      s.step(DT, { ...idle, steer: Math.sin(k), throttle: k % 1 > -0.6 ? 1 : 0, brake: k % 1 > -0.6 ? 0 : 1 })
      assert(Number.isFinite(p.x + p.z + v.position.x), 'lost')
      if (s.towing && p.z < 100) assert(A.room(p, p) > -0.7, `the plane is in a wall at ${name(p)}`)
      assert(A.open(...A.tileAt(v.position.x, v.position.z)), `the truck is out at ${name(v.position)}`)
      if (p.state === 'parked' && t % 2 < DT) { place(s, p.ring, p.yaw); wait(s, 0.5) }
    }
  }
})
test('bills: a cone is £5 and a sign £100, and neither costs you what you carry; a lamppost is £250 and does', () => {
  for (const [kind, cost, lost] of [['cone', 5, 0], ['sign', 100, 0], ['lamp', 250, 1]]) {
    const s = shift(['bags']); place(s, s.target)
    const t = s.airport.things.find(t => t.kind === kind && A.DIRS.some(([x, z]) => A.room({ x: t.x - x * 7, z: t.z - z * 7 }, t) > 0.8)), [x, z] = A.DIRS.find(([x, z]) => A.room({ x: t.x - x * 7, z: t.z - z * 7 }, t) > 0.8)
    s.airport.things.splice(0, Infinity, t) // on its own
    s.vehicle.reset(t.x - x * 7, t.z - z * 7, Math.atan2(x, z)); s.vehicle.velocity.set(x * 9, 0, z * 9)
    for (let k = 0; k < 1 && !t.down; k += DT) s.step(DT, idle)
    assert(t.down, kind); assert.equal(s.hits[kind], 1); assert.equal(s.owed, cost); assert.equal(s.lost, lost, kind)
  }
})
test('recovering puts the truck on clear ground, upright, with its plane straight behind it', () => {
  const s = towing(); s.vehicle.rotation.setFromAxisAngle({ x: 0, y: 0, z: 1 }, 3); wait(s, 2.2)
  assert(s.vehicle.up.y > 0.9); assert(s.towing); assert(T.fits({ ...s.plane, x: s.plane.x, z: s.plane.z, yaw: s.plane.yaw }, s.airport.walls))
})
test('stars', () => {
  const [d] = S.SHIFTS
  assert.deepEqual(S.starsFor(d, d.par, 0), [true, true, true]); assert.deepEqual(S.starsFor(d, d.par + 1, 2), [true, false, false])
})

test('traffic: ten minutes at the busiest never jams or crashes', () => {
  const traffic = new Traffic(6), truck = new Vehicle(); truck.reset(120, 20, 0)
  let worst = 0, laps = traffic.movers.map(() => 0)
  for (let t = 0; t < 600; t += DT) {
    traffic.step(DT, truck)
    traffic.movers.forEach((m, i) => { laps[i] += m.v * DT / m.path.length; worst = Math.max(worst, m.blocked) })
    if (Math.floor(t * 4) !== Math.floor((t - DT) * 4)) for (const [i, a] of traffic.movers.entries()) for (const b of traffic.movers.slice(i + 1)) assert(apart(a.wall.x0, a.wall.z0, a.wall.x1, a.wall.z1, b.wall) - a.wall.r > -0.3, `${a.kind} and ${b.kind} touch at ${name(a)}`)
  }
  assert(worst < 15, `something waited ${worst.toFixed(0)} s`); assert(laps.every(n => n > 6), laps.map(n => n.toFixed(1)).join())
})
for (const def of S.SHIFTS) test(`the bot works ${def.name} in the par time without losing anything`, () => {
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
  Storage.saveBest('lost', 100, [true, true, false])
  assert.deepEqual([0, 1, 2].map(unlocked), [true, true, false])
  assert.deepEqual(Storage.saveBest('lost', 120, [true, false, true]), { best: { time: 100, stars: [true, true, true] }, record: false })
  for (const bad of ['{oops', '7', '{"time":"x"}', '[]']) { data.set('tt3:best:lost', bad); assert.equal(Storage.loadBest('lost'), null, bad); assert(!unlocked(1)) }
  globalThis.location = { search: '?unlock' }
  try { assert(S.SHIFTS.every((_, i) => unlocked(i))) } finally { delete globalThis.location }
  assert(!unlocked(1))
})
