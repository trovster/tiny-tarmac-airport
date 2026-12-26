import { AIRLINER, Airport, BAY, centre, exits, FREIGHTER, HANGARS, headingOf, roomy, RUNWAYS, START, TERMINALS, tileAt } from '../world/Airport'
import type { Bill, Point, Thing } from '../world/Airport'
import { angle, fits, Plane, RING } from './Tow'
import { Traffic } from './Traffic'
import { CAPACITY, TUNING, Vehicle } from './Vehicle'
import type { DriveInput } from './Vehicle'

export type JobKind = 'bags' | 'mail' | 'tow'
export type ShiftId = 'lost' | 'mail' | 'wing' | 'redeye' | 'christmas'
export interface ShiftDef { id: ShiftId; name: string; jobs: JobKind[]; traffic: number; seed: number; par: number }
/** par: the bot's time (s), checked by tests/sim.test.mjs. Beat it for the second star. */
export const SHIFTS: ShiftDef[] = [
  { id: 'lost', name: 'Lost Luggage', jobs: ['bags'], traffic: 2, seed: 11, par: 105 },
  { id: 'mail', name: 'Air Mail', jobs: ['mail', 'bags'], traffic: 4, seed: 23, par: 205 },
  { id: 'wing', name: 'Wing It', jobs: ['tow', 'mail', 'tow'], traffic: 4, seed: 35, par: 205 },
  { id: 'redeye', name: 'Red Eye', jobs: ['bags', 'tow', 'mail'], traffic: 5, seed: 61, par: 250 },
  { id: 'christmas', name: 'Christmas', jobs: ['mail', 'tow', 'bags', 'tow'], traffic: 6, seed: 6, par: 330 },
]
export const KNOCK_SPEED = 4 // a hit harder than this (m/s) loses what you are carrying
const GRACE = 1 // seconds before anything else can be lost
const LAND = 0.9 // seconds a dropped thing spends in the air
const FAR_APART = 50 // metres between one suitcase and the next
export const starsFor = (def: ShiftDef, time: number, lost: number) => [true, time <= def.par, lost === 0]

/** What you pay for hitting, how much (£), and why. */
export const BILLS: Record<Bill, { cost: number; why: string }> = {
  cone: { cost: 10, why: 'That was a cone' },
  sign: { cost: 100, why: 'That was a sign' },
  lamp: { cost: 250, why: 'Bill from the airport' },
  wing: { cost: 500, why: 'You owe the pilot' },
}

/** Something to carry. look: which suitcase it is, or for a package the terminal it is for (0 to 4). */
export interface Item { kind: 'bag' | 'mail'; look: number }
/** An item lying about. from: where it was thrown from. */
export interface Loose extends Point { id: number; age: number; item: Item; from?: Point }
export type TargetKind = 'item' | 'belt' | 'freighter' | 'terminal' | 'plane' | 'runway'
export interface ShiftEvent {
  type: 'job' | 'pickup' | 'full' | 'load' | 'loaded' | 'drop' | 'knock' | 'bill' | 'bump' | 'honk' | 'nose' | 'hitch' | 'adrift' | 'leave' | 'takeoff' | 'done'
  at: Point; power?: number; loose?: Loose; item?: Item; bill?: Bill; stop?: number; plane?: Plane
}

const random = (seed: number) => () => { // mulberry32
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
}
const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
/** Places a suitcase could have fallen: anywhere with room round it, out of the way of the bays. */
const SPOTS = roomy.map(centre).filter(p => [AIRLINER.bay, FREIGHTER.bay, ...TERMINALS.map(t => t.bay), ...HANGARS.map(h => h.ring), ...RUNWAYS].every(b => far(b, p) > 11))
/** Where five suitcases lie: always the same for a shift, and always a proper drive from the last one and to the belt. */
export function bagList(seed: number): Point[] {
  const next = random(seed), list: Point[] = []
  let last: Point = AIRLINER.bay
  for (let i = 0; i < CAPACITY; i++) {
    const choice = SPOTS.filter(p => far(p, last) >= FAR_APART && far(p, last) < 150 && list.every(q => far(p, q) > 25) && (i < CAPACITY - 1 || far(p, AIRLINER.bay) >= FAR_APART))
    list.push(last = choice[Math.floor(next() * choice.length)])
  }
  return list
}
/** The five terminals, in the order their packages are loaded: the last one on is the first one off. */
export function mailList(seed: number): number[] {
  const next = random(seed * 7 + 1), left = TERMINALS.map((_, i) => i), list: number[] = []
  while (left.length) list.push(...left.splice(Math.floor(next() * left.length), 1))
  return list
}

/** One shift: the whole game without any drawing. */
export class Shift {
  readonly def: ShiftDef
  readonly airport: Airport
  readonly vehicle = new Vehicle()
  readonly traffic: Traffic
  readonly planes = HANGARS.map((h, i) => new Plane(i, h))
  events: ShiftEvent[] = []
  time = 0
  running = false
  done = false
  /** Index of the job being done. */
  job = 0
  /** Standing in a bay while things are loaded or unloaded: the truck can't be driven. */
  busy = false
  /** On the truck, from the bottom up. The last is the first to come off, or to be lost. */
  stack: Item[] = []
  /** The suitcase to collect next. */
  bag?: Loose
  dropped: Loose[] = []
  /** The plane for this job. */
  plane?: Plane
  /** Things thrown off by hard hits, and planes that broke loose. */
  lost = 0
  /** How many of each thing you have hit and have to pay for. */
  readonly hits: Record<Bill, number> = { cone: 0, sign: 0, lamp: 0, wing: 0 }
  private bags: Point[] = []
  private mail: number[] = []
  private left = 0 // planes sent off so far
  private grace = 0
  private wait = 0
  private toppled = 0
  private told = false
  private ids = 0

  constructor(def: ShiftDef) {
    this.def = def
    this.airport = new Airport(def.id === 'christmas')
    this.traffic = new Traffic(def.traffic)
    this.vehicle.reset(START.x, START.z, START.yaw)
    this.begin()
  }
  get kind(): JobKind { return this.def.jobs[Math.min(this.job, this.def.jobs.length - 1)] }
  get onboard() { return this.stack.length }
  get towing() { return this.plane?.state === 'towed' }
  /** Everything you have to pay (£). */
  get owed() { return (Object.keys(BILLS) as Bill[]).reduce((sum, b) => sum + this.hits[b] * BILLS[b].cost, 0) }
  get runway() { return RUNWAYS[this.left % RUNWAYS.length] }
  /** Where the arrow points: something dropped first, then whatever the job needs next. */
  get target(): Point & { kind: TargetKind; stop?: number } {
    const p = this.dropped[0] ?? this.bag, top = this.stack[this.stack.length - 1]
    if (p) return { x: p.x, z: p.z, kind: 'item' }
    if (this.kind === 'bags') return { ...AIRLINER.bay, kind: 'belt' }
    if (this.kind === 'mail') return top && !this.mail.length ? { ...TERMINALS[top.look].bay, kind: 'terminal', stop: top.look } : { ...FREIGHTER.bay, kind: 'freighter' }
    return this.plane && !this.towing ? { ...this.plane.ring, kind: 'plane' } : { x: this.runway.x, z: this.runway.z, kind: 'runway' }
  }
  private emit(type: ShiftEvent['type'], more: Partial<ShiftEvent> = {}) { this.events.push({ type, at: { x: this.vehicle.position.x, z: this.vehicle.position.z }, ...more }) }
  private carry() { this.vehicle.setBoxes(this.stack.length) }

  /** Sets up the current job. */
  private begin() {
    const seed = this.def.seed + this.job * 101
    this.plane = undefined; this.told = false; this.wait = 0
    if (this.kind === 'bags') { this.bags = bagList(seed); this.next() }
    else if (this.kind === 'mail') this.mail = mailList(seed)
    else this.plane = this.planes[(this.def.seed + this.left) % this.planes.length]
  }
  private finish() {
    this.job++
    this.done = this.job === this.def.jobs.length
    if (!this.done) this.begin()
    this.emit(this.done ? 'done' : 'job')
  }
  private next() {
    const p = this.bags.shift()
    if (p) this.bag = { ...p, id: ++this.ids, age: 0, item: { kind: 'bag', look: CAPACITY - 1 - this.bags.length } }
  }
  /** Standing within `r` of a place. */
  private at(p: Point, r: number, slow = 1.3) { return far(this.vehicle.position, p) < r && this.vehicle.speed < slow }

  step(dt: number, input: DriveInput) {
    const v = this.vehicle, { airport, traffic } = this
    if (this.busy || this.done) input = { steer: 0, throttle: 0, brake: 0, handbrake: 1 }
    else if (input.throttle || input.brake) this.running = true
    if (this.running && !this.done) this.time += dt
    airport.movers = [...traffic.movers.map(m => m.wall), ...this.planes.flatMap(p => p.solid ? p.walls : [])]
    v.step(dt, input, airport)
    const towed = this.towing ? this.plane!.tow(v, dt, airport) : undefined
    if (towed) v.velocity.multiplyScalar(1 - 0.2 * dt) // the weight of the plane
    traffic.step(dt, v, this.planes.flatMap(p => p.state !== 'gone' && p.y < 1 ? p.walls : []))
    for (const p of this.planes) if (p.step(dt, v.position) === 'takeoff') this.emit('takeoff', { at: { x: p.x, z: p.z }, plane: p })
    for (const m of traffic.honks) this.emit('honk', { at: { x: m.x, z: m.z } })
    this.toppled = v.up.y < 0.4 ? this.toppled + dt : 0
    if (this.toppled > 1.5 || !Number.isFinite(v.position.x)) this.recover()
    this.grace -= dt
    for (const b of [this.bag, ...this.dropped]) if (b) b.age += dt
    if (this.done) return

    const { wall, bump, post } = v.events, felled = [...v.events.felled, ...towed?.felled ?? []] as Thing[]
    for (const p of felled) this.charge(p.kind, p)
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
    if (this.kind === 'bags') this.stow(dt)
    else if (this.kind === 'mail') this.post(dt)
    else this.pull(dt)
  }

  /** At the conveyor with all five: they go up the belt one at a time. */
  private stow(dt: number) {
    if (!this.busy && this.onboard === CAPACITY && this.at(AIRLINER.bay, BAY)) { this.busy = true; this.wait = 0.5 }
    if (!this.busy || (this.wait -= dt) > 0) return
    this.wait = 0.55
    const item = this.stack.pop()!
    this.carry(); this.emit('drop', { item })
    if (!this.onboard) { this.busy = false; this.finish() }
  }
  /** Behind the freighter the truck is filled; at each terminal the top package comes off. */
  private post(dt: number) {
    if (this.mail.length) {
      if (!this.busy && this.at(FREIGHTER.bay, BAY)) { this.busy = true; this.wait = 0.5 }
      if (!this.busy || (this.wait -= dt) > 0) return
      this.wait = 0.5
      const item: Item = { kind: 'mail', look: this.mail.shift()! }
      this.stack.push(item); this.carry(); this.emit('load', { item })
      if (!this.mail.length) { this.busy = false; this.wait = 0; this.emit('loaded') }
      return
    }
    const top = this.stack[this.onboard - 1]
    this.wait = top && this.at(TERMINALS[top.look].bay, BAY, 1.5) ? this.wait + dt : 0
    if (this.wait < 0.4) return
    this.wait = 0; this.stack.pop(); this.carry()
    this.emit('drop', { item: top, stop: top.look })
    if (!this.onboard && !this.dropped.length) this.finish()
  }
  /** Hitching up, and letting go on the runway. */
  private pull(dt: number) {
    const p = this.plane!, v = this.vehicle
    if (p.state === 'parked') {
      const here = this.at(p.ring, RING), faces = p.faces(v)
      if (here && !faces) { if (!this.told) this.emit('nose'); this.told = true } else if (far(v.position, p.ring) > RING * 2) this.told = false
      this.wait = here && faces ? this.wait + dt : 0
      if (this.wait > 0.35) { this.wait = 0; p.hitch(v); this.emit('hitch', { plane: p }) }
    } else if (p.state === 'towed') {
      this.wait = this.at(this.runway, BAY) ? this.wait + dt : 0
      if (this.wait < 0.4) return
      p.leave(this.runway.way, this.runway); this.left++
      this.emit('leave', { plane: p }); this.finish()
    }
  }
  private collect() {
    const v = this.vehicle, f = v.forward
    for (const b of [...this.dropped, this.bag]) {
      if (!b || b.from && b.age < LAND || this.onboard === CAPACITY || this.busy) continue
      const dx = b.x - v.position.x, dz = b.z - v.position.z
      if (Math.abs(dx * f.x + dz * f.z) > TUNING.halfLength + 0.9 || Math.abs(dx * f.z - dz * f.x) > TUNING.halfWidth + 0.9) continue
      if (b === this.bag) this.bag = undefined; else this.dropped.splice(this.dropped.indexOf(b), 1)
      this.stack.push(b.item); this.carry(); this.emit('pickup', { loose: b, item: b.item })
      if (this.kind !== 'bags') continue
      if (!this.bag) this.next()
      if (this.onboard === CAPACITY) this.emit('full')
    }
  }
  private charge(bill: Bill, { x, z }: Point) { this.hits[bill]++; this.emit('bill', { bill, at: { x, z } }) }
  /** Throws the top item on to a clear spot near by, away from the truck and from anything else lying about. */
  private knock() {
    if (this.grace > 0 || !this.onboard || this.busy) return
    const { x, z } = this.vehicle.position
    const spot = this.airport.clearNear(x, z, 7, p => ![this.bag, ...this.dropped].some(b => b && far(b, p) < 3))
    const loose: Loose = { ...spot, id: ++this.ids, age: 0, from: { x, z }, item: this.stack.pop()! }
    this.dropped.push(loose); this.carry()
    this.grace = GRACE; this.lost++
    this.emit('knock', { loose, item: loose.item })
  }
  /** The tow bar breaks. wing: it was the plane that hit something, not the truck. */
  private adrift(wing: boolean) {
    if (this.grace > 0) return
    const p = this.plane!
    this.grace = GRACE; this.lost++
    if (wing) this.charge('wing', p)
    p.breakLoose(this.vehicle, this.airport); this.emit('adrift', { plane: p, bill: wing ? 'wing' : undefined })
  }
  /** Puts the truck back in the middle of the nearest clear spot, facing a way it can go, with its plane straight behind it. */
  recover() {
    const v = this.vehicle, x = Number.isFinite(v.position.x) ? v.position.x : START.x, z = Number.isFinite(v.position.z) ? v.position.z : START.z, yaw = v.yaw || 0
    let ways: number[] = []
    const turn = (a: number) => Math.abs(angle(a - yaw)), p = this.airport.clearNear(x, z, 0, q => {
      const list = exits(tileAt(q.x, q.z)).map(headingOf).filter(a => !this.towing || fits({ x: q.x - Math.sin(a) * 9.1, z: q.z - Math.cos(a) * 9.1, yaw: a }, this.airport.walls))
      if (list.length) ways = list
      return list.length > 0
    })
    v.reset(p.x, p.z, ways.reduce((a, b) => turn(b) < turn(a) ? b : a, ways[0] ?? START.yaw))
    if (this.towing) this.plane!.line(v)
    this.toppled = 0
  }
}
