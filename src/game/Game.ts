import { Group, Mesh, MeshBasicMaterial, Scene, Vector3, WebGLRenderer } from 'three'
import { boxSize, itemMesh, solid, TrafficModel, Truck, vehicleMood, wrapPackages } from '../models'
import { AIRLINER, BAY, FREIGHTER, KERB_HEIGHT, TERMINALS } from '../world/Airport'
import { PlaneModel, PLANES } from '../world/Planes'
import { dispose, Scenery } from '../world/Scenery'
import { Batch, snow } from '../world/Shapes'
import { billed, UI, unlocked } from '../ui/UI'
import { Bot } from './Bot'
import { Overhead } from './Camera'
import { headlights, Puffs, SkidMarks } from './Effects'
import { Input } from './Input'
import { Light } from './Mood'
import { SHIFTS, Shift, starsFor } from './Shift'
import type { Item, Loose, ShiftEvent } from './Shift'
import { Sound } from './Sound'
import { loadMuted, saveMuted, saveBest } from './Storage'
import { hitchOf, RING } from './Tow'
import { CAPACITY } from './Vehicle'

const STEP = 1 / 120, WHITE = 0xfff6e4, YELLOW = 0xffbe3d, INK = 0x24262c
const DUST = 0xcfc8bb
const ease = (t: number) => t * t * (3 - 2 * t)

interface Flight { mesh: Mesh; from: Vector3; to: () => Vector3; age: number; length: number; height: number; spin: number; size: [number, number]; done: () => void }

/** A dashed yellow ring on the ground, with a dark edge so it shows on concrete and snow. */
function ring(radius: number) {
  const g = new Batch(), n = Math.round(radius * 3) * 2, r = (a: number, d: number): [number, number] => [Math.cos(a) * d, Math.sin(a) * d]
  for (const [colour, grow, y] of [[INK, 0.1, 0], [YELLOW, 0, 0.012]]) for (let i = 0; i < n; i += 2) {
    const e = grow / radius, a = i / n * Math.PI * 2 - e, b = (i + 1.3) / n * Math.PI * 2 + e
    g.poly(colour, [r(a, radius - 0.42 - grow), r(b, radius - 0.42 - grow), r(b, radius + grow), r(a, radius + grow)], { y })
  }
  return new Mesh(g.geometry(), new MeshBasicMaterial({ vertexColors: true }))
}

/** The arrow round the truck, the marker over the target, and whatever is lying about. All drawn, never felt. */
class Pointers {
  readonly root = new Group()
  private arrow = new Group()
  private marker = new Group()
  private rings = { item: ring(2.4), plane: ring(RING), bay: ring(BAY) }
  private way: Mesh
  private tint = new MeshBasicMaterial({ color: WHITE, depthTest: false, transparent: true })
  private items = new Map<number, Mesh>()
  constructor() {
    const arrow = (grow: number): [number, number][] => [[0, 1.5 + grow * 1.5], [1.25 + grow * 1.3, -0.35 - grow * 0.4], [0.5 + grow, -0.35 - grow * 0.4], [0.5 + grow, -1.2 - grow], [-0.5 - grow, -1.2 - grow], [-0.5 - grow, -0.35 - grow * 0.4], [-1.25 - grow * 1.3, -0.35 - grow * 0.4]]
    const dark = new MeshBasicMaterial({ color: INK, depthTest: false, transparent: true })
    const outline = new Mesh(new Batch().poly(INK, arrow(0.24)).geometry(), dark), face = new Mesh(new Batch().poly(WHITE, arrow(0)).geometry(), this.tint)
    outline.renderOrder = 20; face.renderOrder = 21
    this.arrow.add(outline, face)
    const cone = new Mesh(new Batch().cone(WHITE, 1, 1.5, { y: 1.5, rx: Math.PI }, 4).geometry(), this.tint), shell = new Mesh(new Batch().cone(INK, 1.32, 1.95, { y: 1.72, rx: Math.PI }, 4).geometry(), dark)
    shell.renderOrder = 18; cone.renderOrder = 19
    this.marker.add(shell, cone)
    // Which way to point the truck to hitch up: away from the plane.
    const v = new Batch()
    for (const [colour, grow, y] of [[INK, 0.12, 0], [YELLOW, 0, 0.012]]) for (const z of [-1, 0.6]) v.poly(colour, [[0, z + 1.3 + grow * 1.6], [1.5 + grow, z - grow], [1.5 + grow, z - 0.7 - grow], [0, z + 0.55 - grow * 1.6], [-1.5 - grow, z - 0.7 - grow], [-1.5 - grow, z - grow]], { y })
    this.way = new Mesh(v.geometry(), new MeshBasicMaterial({ vertexColors: true }))
    this.root.add(this.arrow, this.marker, this.way, ...Object.values(this.rings))
  }
  update(run: Shift, truck: Vector3, time: number, visible: boolean) {
    const t = run.target, pick = t.kind === 'item' || t.kind === 'freighter' || t.kind === 'plane', bay = t.kind === 'item' || t.kind === 'plane' ? t.kind : 'bay'
    const distance = Math.hypot(t.x - truck.x, t.z - truck.z) || 1, dx = (t.x - truck.x) / distance, dz = (t.z - truck.z) / distance, near = distance < 11 || run.done
    this.arrow.visible = visible && !near; this.marker.visible = visible && !run.done && !run.busy
    this.tint.color.set(pick ? WHITE : YELLOW)
    this.arrow.position.set(truck.x + dx * 6.4, 4.4, truck.z + dz * 6.4)
    this.arrow.rotation.y = Math.atan2(dx, dz); this.arrow.scale.setScalar(1.05 + Math.sin(time * 6) * 0.06)
    this.marker.position.set(t.x, (pick ? 2.6 : 4.4) + Math.abs(Math.sin(time * 4)) * 0.9, t.z); this.marker.rotation.y = time * 2
    for (const [name, m] of Object.entries(this.rings)) {
      m.visible = visible && !run.done && name === bay // over the pavement, as a bay is wider than the road
      m.position.set(t.x, KERB_HEIGHT + 0.04, t.z); m.rotation.y = -time * (name === 'bay' ? 0.4 : 1); m.scale.setScalar(1 + Math.sin(time * 5) * 0.03)
    }
    this.way.visible = visible && !run.done && t.kind === 'plane'
    this.way.position.set(t.x, 0.06, t.z); this.way.rotation.y = run.plane?.yaw ?? 0; this.way.scale.setScalar(1 + Math.sin(time * 5) * 0.06)
    const live: Loose[] = [...run.dropped, ...run.bag ? [run.bag] : []]
    for (const [id, m] of this.items) if (!live.some(b => b.id === id)) { m.removeFromParent(); this.items.delete(id) }
    for (const b of live) {
      let m = this.items.get(b.id)
      if (!m) { this.items.set(b.id, m = itemMesh(b.item, LYING)); this.root.add(m) }
      m.visible = !b.from || b.age > 0.9
      const pop = b.from ? 1 : Math.min(1, b.age * 3)
      m.position.set(b.x, 0.02 + (1 - pop) * 3, b.z); m.scale.setScalar(ease(pop)); m.rotation.y = b.id * 1.3
    }
    return near || !visible ? null : { x: this.arrow.position.x + dx * 2.6, z: this.arrow.position.z + dz * 2.6, metres: Math.max(10, Math.round(distance / 10) * 10) }
  }
  clear() { for (const m of this.items.values()) m.removeFromParent(); this.items.clear() }
}
const LYING = 2 // how big a suitcase on the ground is drawn (m)

type Mode = 'title' | 'playing' | 'paused' | 'results'

export class Game {
  readonly renderer: WebGLRenderer
  readonly input = new Input()
  readonly ui: UI
  run!: Shift
  mode: Mode = 'title'
  private scene = new Scene()
  private view = new Overhead()
  private light: Light
  private scenery?: Scenery
  private truck = new Truck()
  private beams = headlights()
  private pointers = new Pointers()
  private skids = new SkidMarks()
  private puffs = new Puffs()
  private flights: Flight[] = []
  private dock = new Group()
  private planes = PLANES.map((_, i) => new PlaneModel(i))
  private bar = solid(new Batch().box(0x3b4048, 0.16, 0.12, 1).box(WHITE, 0.17, 0.125, 0.25, { z: 0.12 }).box(WHITE, 0.17, 0.125, 0.25, { z: -0.38 }))
  private traffic: TrafficModel[] = []
  /** Things on the conveyor. */
  private riding = 0
  private sound?: Sound
  private muted = loadMuted()
  private bot?: Bot
  private index = 0
  private shown = 0
  private accumulator = 0
  private last = 0
  private time = 0
  private ending = 0
  private ratio = Math.min(devicePixelRatio, 2)
  private slow = 0
  private controller = new AbortController()
  private canvas: HTMLCanvasElement

  constructor(canvas: HTMLCanvasElement, parent: HTMLElement) {
    this.canvas = canvas
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.light = new Light(this.scene, this.renderer)
    this.scene.add(this.truck.root, this.pointers.root, this.beams, this.skids.mesh, this.puffs.mesh, this.dock, this.bar, ...this.planes.map(p => p.root))
    this.ui = new UI(parent, this.input, {
      start: i => this.start(i), resume: () => this.pause(), restart: () => this.start(this.index), menu: () => this.title(), pause: () => this.pause(), mute: () => this.mute(), preview: i => this.mood(i),
    })
    this.ui.muted(this.muted)
    const { signal } = this.controller
    const sizer = new ResizeObserver(() => this.resize())
    sizer.observe(canvas); signal.addEventListener('abort', () => sizer.disconnect())
    addEventListener('blur', () => { if (this.mode === 'playing') this.pause() }, { signal })
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.mode === 'playing') this.pause() }, { signal })
    // Tapping the road sounds the horn.
    canvas.addEventListener('pointerdown', e => { if (this.mode === 'playing') this.input.press('horn', 'tap' + e.pointerId) }, { signal })
    for (const type of ['pointerup', 'pointercancel', 'pointerleave'] as const) canvas.addEventListener(type, e => this.input.release('horn', 'tap' + e.pointerId), { signal })
    // Sound needs a tap or key press first, which ?shift= skips.
    const wake = () => { if (this.mode === 'playing') this.wake() }
    addEventListener('pointerdown', wake, { signal }); addEventListener('keydown', wake, { signal })
    this.title()
    this.resize()
    this.renderer.setAnimationLoop(() => this.frame())
  }
  private resize() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1
    this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h, false)
    this.view.resize(w, h); this.view.update(this.run.vehicle, this.run.vehicle.position, 0, this.aside, true)
    this.draw()
  }
  private get aside() { return this.mode === 'title' ? innerWidth > innerHeight ? 0.2 : 0.0001 : 0 }
  private wake() {
    try { this.sound ??= new Sound(this.muted); this.sound.setActive(true) } catch { /* sound is optional */ }
  }
  /** The truck's headlamps. They come on by themselves after dark, and L switches them. */
  private lights(on: boolean) { this.beams.visible = on; this.truck.lights(on) }
  private mood(i: number) {
    const { id } = SHIFTS[i], m = this.light.set(id)
    this.scenery?.mood(m.leaves, m.glow); vehicleMood(m.glow)
    this.lights(m.glow > 0); this.beams.material.opacity = m.glow ? m.glow ** 2 : 0.6
    snow.value = id === 'christmas' ? 1 : 0
  }
  private load(run: Shift) {
    this.run = run; wrapPackages(run.def.id === 'christmas')
    if (this.scenery) { this.scenery.root.removeFromParent(); dispose(this.scenery.root) }
    this.scenery = new Scenery(run.airport, run.def.id === 'christmas')
    for (const m of this.traffic) m.root.removeFromParent()
    this.traffic = run.traffic.movers.map(m => new TrafficModel(m))
    this.scene.add(this.scenery.root, ...this.traffic.map(m => m.root))
    this.flights.forEach(f => f.mesh.removeFromParent()); this.flights = []
    this.dock.clear(); this.pointers.clear(); this.skids.clear()
    this.shown = run.onboard; this.riding = 0; this.accumulator = 0; this.ending = 0; this.last = performance.now()
    this.input.clear()
  }
  title() { this.mode = 'title'; this.sound?.setActive(false); this.demo(); this.ui.title() }
  /** The bot drives the latest shift behind the title, over and over. */
  private demo() {
    const i = Math.max(0, SHIFTS.findLastIndex((_, i) => unlocked(i)))
    this.load(new Shift(SHIFTS[i])); this.bot = new Bot(this.run)
    for (let t = 0; t < 12; t += STEP) this.run.step(STEP, this.bot.input(STEP)) // start somewhere along the way
    this.run.events = []; this.shown = this.run.onboard; this.mood(i)
    this.view.update(this.run.vehicle, this.run.vehicle.position, 0, this.aside, true)
  }
  start(i: number) {
    this.mode = 'playing'; this.index = i; this.bot = undefined
    this.wake(); this.sound?.play('tap')
    this.load(new Shift(SHIFTS[i])); this.mood(i); this.ui.play(this.run)
    this.view.update(this.run.vehicle, this.run.vehicle.position, 0, 0, true)
    setTimeout(() => { if (this.mode === 'playing' && this.run.time < 1) this.brief() }, 500)
  }
  pause() {
    if (this.mode === 'playing') { this.mode = 'paused'; this.ui.pause(); this.sound?.setActive(false) }
    else if (this.mode === 'paused') { this.mode = 'playing'; this.ui.play(this.run); this.sound?.setActive(true); this.last = performance.now() }
    this.input.clear()
  }
  private mute() { this.muted = !this.muted; saveMuted(this.muted); this.sound?.setMuted(this.muted); this.ui.muted(this.muted) }
  /** Says what the job is. */
  private brief() {
    const { kind, plane, job } = this.run
    this.ui.toast(kind === 'bags' ? 'Pick up the five fallen suitcases' : kind === 'mail' ? `Stop behind the mail plane for five ${this.ui.box}s` : `Hitch up the plane ${job ? 'at' : 'in'} hangar ${'ABCD'[plane!.index]}`)
  }
  private finish() {
    const { def, time, lost } = this.run, stars = starsFor(def, time, lost), { best, record } = saveBest(def.id, time, stars)
    this.mode = 'results'
    this.ui.results(this.index, this.run, stars, best, record, i => this.sound?.play('star', i))
    this.input.clear()
  }

  private fly(item: Item, size: number, from: Vector3, to: () => Vector3, length: number, height: number, done: () => void, end = size, spin = 0) {
    const mesh = itemMesh(item, size); mesh.position.copy(from); this.scene.add(mesh)
    this.flights.push({ mesh, from, to, age: 0, length, height, spin, size: [1, end / size], done })
  }
  private react(e: ShiftEvent) {
    const { x, z } = e.at, s = this.run, n = s.onboard, quiet = this.mode === 'title', near = Math.max(0, 1 - Math.hypot(x - s.vehicle.position.x, z - s.vehicle.position.z) / 60)
    const say = (text: string, warn = false) => { if (!quiet) this.ui.toast(text, warn) }, sound = (...a: Parameters<Sound['play']>) => { if (!quiet) this.sound?.play(...a) }
    const lands = (slot: number) => () => { this.shown = Math.max(this.shown, Math.min(slot + 1, s.onboard)) }
    if (['bump', 'done', 'honk', 'hitch', 'takeoff'].includes(e.type)) sound(e.type as 'bump', e.power, near)
    switch (e.type) {
      case 'job': if (s.def.jobs[s.job - 1] !== 'mail') this.later(s.def.jobs[s.job - 1] === 'tow' ? 2.4 : 1.6); else this.brief(); break
      case 'pickup': {
        const slot = n - 1
        this.fly(e.item!, LYING, new Vector3(e.loose!.x, 0.1, e.loose!.z), () => this.truck.slot(slot), 0.34, 2.6, lands(slot), boxSize(slot))
        this.puffs.burst(e.loose!.x, 0.6, e.loose!.z, [YELLOW, WHITE], 8, 0.2, 5)
        sound('pickup', n); break
      }
      case 'full': say('Full! Take them to the conveyor'); sound('full'); break
      case 'load': { // down the ramp, then a hop
        const slot = n - 1, size = boxSize(slot), { ramp, high } = FREIGHTER, foot = new Vector3(ramp.x + 2.4, 0.25, ramp.z)
        this.fly(e.item!, size, new Vector3(ramp.x + 9, high + 0.1, ramp.z), () => foot, 0.75, 0, () => this.fly(e.item!, size, foot, () => this.truck.slot(slot), 0.4, 2.8, () => { lands(slot)(); sound('pickup', slot + 1) }))
        break
      }
      case 'loaded': say(`Take each ${this.ui.box} to its terminal`); sound('full'); break
      case 'knock': {
        this.shown = Math.min(this.shown, n)
        const b = e.loose!
        this.fly(e.item!, boxSize(n), this.truck.slot(n), () => new Vector3(b.x, 0.05, b.z), 0.9, 6, () => { this.puffs.burst(b.x, 0.2, b.z, [DUST], 7, 0.4, 3, 0); sound('land') }, LYING, 9)
        sound('knock'); if (!quiet) this.view.shake(0.8)
        say(`You dropped a ${e.item!.kind === 'bag' ? 'suitcase' : this.ui.box}! Go back for it`, true); break
      }
      case 'bump': if (!quiet && e.power! > 2) this.view.shake(e.power! * 0.09); break
      case 'drop': {
        this.shown = n
        const item = e.item!, from = this.truck.slot(n)
        if (item.kind === 'bag') { // on to the belt, and up it into the hold
          const { foot, door, high } = AIRLINER, a = new Vector3(foot.x, 0.72, foot.z - 0.4), b = new Vector3(door.x, high + 0.3, door.z - 1.6)
          this.riding++
          this.fly(item, boxSize(n), from, () => a, 0.45, 2.4, () => { sound('drop', n); this.fly(item, 1.35, a, () => b, 2.9, 0, () => { this.riding--; sound('stow') }) }, 1.35, 0)
        } else {
          const { door } = TERMINALS[e.stop!], spot = new Vector3(door.x, 0.14, door.z)
          this.fly(item, boxSize(n), from, () => spot, 0.4, 3, () => { const m = itemMesh(item, 1.35); m.position.copy(spot); m.rotation.y = 0.2; this.dock.add(m); this.puffs.burst(spot.x, 1, spot.z, [TERMINALS[e.stop!].colour, WHITE], 10, 0.2, 5); sound('drop', n) }, 1.35, 4)
          if (n) say(`Delivered ${CAPACITY - n} of ${CAPACITY}`)
        }
        break
      }
      case 'bill': // a bent wing is announced when the plane breaks loose
        if (e.bill === 'wing') break
        this.puffs.burst(x, 1, z, e.bill === 'lamp' ? [0x8f949c, 0xffe3a6] : e.bill === 'sign' ? [WHITE, INK] : [0xf07a22, WHITE], e.bill === 'cone' ? 6 : 14, 0.2, 6)
        sound(e.bill === 'lamp' ? 'felled' : 'knock'); if (!quiet) this.view.shake(e.bill === 'cone' ? 0.15 : 0.5)
        say(billed(e.bill!), true); break
      case 'nose': say('Turn round: the tow bar is at the back', true); break
      case 'hitch': say('Pull it to the runway. Mind the wings!'); break
      case 'adrift': {
        const p = e.plane!
        this.puffs.burst(p.x, 1.4, p.z, [WHITE, PLANES[p.index], 0x8f949c], 16, 0.24, 7)
        sound('felled'); if (!quiet) this.view.shake(1)
        say(e.bill ? `${billed(e.bill)}. Hitch it up again` : 'The tow bar broke! Hitch it up again', true); break
      }
      case 'leave': say('Chocks away! Mind your head'); break
      case 'takeoff': this.puffs.burst(x, 0.3, z, [DUST], 10, 0.5, 4, 0); break
      case 'done':
        this.puffs.burst(x, 2, z, [YELLOW, WHITE, 0x4f9a8f, 0x3b86d8], 40, 0.28, 11)
        // Stay for the last plane to leave the ground, or the last suitcase to go up the belt.
        this.ending = s.kind === 'tow' ? 8.5 : s.kind === 'bags' ? 3.6 : 1.5
        break
    }
  }
  /** Gives the last thing that was said time to be read before the next job. */
  private later(seconds: number) { const s = this.run; setTimeout(() => { if (this.run === s && this.mode === 'playing' && !s.done) this.brief() }, seconds * 1000) }

  private frame() {
    const now = performance.now(), raw = (now - this.last) / 1000, dt = Math.min(0.1, raw)
    this.last = now
    if (this.input.consume('mute')) this.mute()
    if (this.input.consume('pause') && (this.mode === 'playing' || this.mode === 'paused')) this.pause()
    if (this.mode === 'paused' || document.hidden) return
    if (this.input.consume('lights') && this.mode === 'playing') { this.lights(!this.beams.visible); this.sound?.play('tap') }
    if (this.input.consume('reset') && this.mode === 'playing') { this.run.recover(); this.view.update(this.run.vehicle, this.run.vehicle.position, 0, 0, true) }
    const s = this.run, v = s.vehicle
    this.time += dt; this.accumulator += dt
    while (this.accumulator >= STEP) {
      this.input.update(STEP, v.yaw)
      s.step(STEP, this.bot ? this.bot.input(STEP) : this.input)
      this.accumulator -= STEP
    }
    for (const e of s.events.splice(0)) this.react(e)

    this.truck.update(v, this.accumulator / STEP, dt, s.stack.slice(0, this.shown), this.time)
    this.beams.position.set(this.truck.root.position.x, 0, this.truck.root.position.z); this.beams.rotation.y = v.yaw
    this.scenery!.update(dt, this.riding > 0)
    s.traffic.movers.forEach((m, i) => this.traffic[i].update(m, dt))
    s.planes.forEach((p, i) => this.planes[i].update(p, dt))
    this.hitched()
    this.skids.update(v)
    this.smoke(dt)
    this.puffs.update(dt)
    const landed: Flight[] = []
    this.flights = this.flights.filter(f => {
      f.age += dt
      const t = Math.min(1, f.age / f.length), to = f.to()
      f.mesh.position.lerpVectors(f.from, to, t); f.mesh.position.y += Math.sin(Math.PI * t) * f.height
      f.mesh.rotation.set(f.spin * t * 0.7, f.spin * t, 0); f.mesh.scale.setScalar(f.size[0] + (f.size[1] - f.size[0]) * t)
      if (t < 1) return true
      f.mesh.removeFromParent(); landed.push(f); return false
    })
    for (const f of landed) f.done() // which may send it off again
    // Watch the belt or the ramp while the truck waits, and the last plane as it goes.
    this.view.look = s.done && s.kind === 'tow' ? s.planes.find(p => p.state === 'leaving') : s.busy && s.kind === 'mail' ? { x: FREIGHTER.ramp.x - 3, y: 0, z: FREIGHTER.ramp.z } : s.busy || s.done && this.riding ? { x: AIRLINER.foot.x, y: 0, z: AIRLINER.foot.z - 4 } : undefined
    const at = this.truck.root.position
    this.view.update(v, at, dt, this.aside)
    const label = this.pointers.update(s, at, this.time, this.mode === 'playing')
    if (this.mode === 'playing') {
      this.sound?.update(v, this.input.throttle, this.input.isHeld('horn'), { belt: this.riding > 0, plane: this.buzz() })
      const p = label && new Vector3(label.x, 4, label.z).project(this.view.camera)
      this.ui.update(s, this.shown, p && { x: (p.x + 1) / 2 * this.canvas.clientWidth, y: (1 - p.y) / 2 * this.canvas.clientHeight, metres: label.metres })
      if (s.done && (this.ending -= dt) <= 0) this.finish()
    } else this.sound?.update(v, 0, false, { belt: false, plane: this.mode === 'results' ? this.buzz() : 0 })
    if (this.mode === 'title' && s.done && (this.ending -= dt) <= 0) this.demo()
    this.draw()
    this.adapt(raw)
  }
  /** The bar between the truck and its plane. */
  private hitched() {
    const s = this.run, p = s.plane
    this.bar.visible = s.towing
    if (!p || !s.towing) return
    const h = hitchOf(s.vehicle), nx = p.x + Math.sin(p.yaw) * 2.7, nz = p.z + Math.cos(p.yaw) * 2.7, dx = h.x - nx, dz = h.z - nz
    this.bar.position.set((h.x + nx) / 2, 0.42, (h.z + nz) / 2); this.bar.rotation.y = Math.atan2(dx, dz); this.bar.scale.set(1, 1, Math.hypot(dx, dz))
  }
  /** How loud the plane that is leaving should be, 0 to 1. */
  private buzz() {
    const { x, z } = this.run.vehicle.position
    return Math.max(0, ...this.run.planes.filter(p => p.state === 'leaving').map(p => (0.45 + Math.min(0.55, p.speed / 40)) * Math.max(0, 1 - Math.hypot(p.x - x, p.z - z, p.y) / 130)))
  }
  private smoke(dt: number) {
    const v = this.run.vehicle, f = v.forward, turf = snow.value ? 0xeaf0ff : 0x8f8a52
    v.wheels.forEach((w, i) => { if (w.grounded && w.surface.drag > 2 && v.speed > 3 && Math.random() < dt * v.speed * 0.9) this.puffs.add(w.point.x, 0.2, w.point.z, turf, 0.4 + Math.random() * 0.5, 0.9, v.velocity.x * 0.1, 0.6, v.velocity.z * 0.1)
      if (w.skid > 0.25 && w.grounded && Math.random() < dt * 26) this.puffs.add(w.point.x, 0.25, w.point.z, 0xf0ebe0, 0.32 + Math.random() * 0.4, 0.75, v.velocity.x * 0.18 + (i % 2 ? 1 : -1) * f.z * 0.6, 0.7, v.velocity.z * 0.18 - (i % 2 ? 1 : -1) * f.x * 0.6) })
    if (Math.random() < dt * (this.input.throttle && this.mode === 'playing' ? 9 : 2.5)) { // exhaust, from the stack behind the cab
      const x = v.position.x + f.x * 1.68 - f.z * 1.22, z = v.position.z + f.z * 1.68 + f.x * 1.22
      this.puffs.add(x, 3.3, z, 0x8d8a88, 0.2 + Math.random() * 0.14, 0.7, 0, 1.4, 0)
    }
  }
  private draw() { this.light.follow(this.view.focus, this.view.reach); this.renderer.render(this.scene, this.view.camera) }
  /** Lowers the resolution, a step at a time, if the device can't keep up. */
  private adapt(raw: number) {
    this.slow = raw > 0.2 ? this.slow : this.slow * 0.98 + raw * 0.02
    if (this.slow > 1 / 45 && this.ratio > 1) { this.ratio = Math.max(1, this.ratio - 0.25); this.slow = 1 / 60; this.renderer.setPixelRatio(this.ratio); this.draw() } // not resize(), which makes the camera jump
  }
  /** For development and artwork: puts this many things on board. */
  boxes(n: number, kind: Item['kind'] = 'bag') { this.run.stack = Array.from({ length: Math.min(CAPACITY, n) }, (_, look) => ({ kind, look })); this.run.vehicle.setBoxes(n); this.shown = this.run.onboard }
  dispose() { this.controller.abort(); this.renderer.setAnimationLoop(null); this.input.dispose(); this.sound?.dispose(); if (this.scenery) dispose(this.scenery.root); this.renderer.dispose(); this.ui.root.remove() }
}
