import { Group, Mesh, MeshBasicMaterial } from 'three'
import type { BufferGeometry, Object3D } from 'three'
import type { Item } from './game/Shift'
import { KINDS } from './game/Traffic'
import type { Kind, Mover } from './game/Traffic'
import { clamp, CAPACITY, TUNING } from './game/Vehicle'
import type { Vehicle } from './game/Vehicle'
import { TERMINALS } from './world/Airport'
import { Batch, flat, shade } from './world/Shapes'

const RED = 0xdf3b30
export const DARK = 0x26272d, STEEL = 0x8f949c, CREAM = 0xf3ead6, GLASS = 0x2c3f4d
/** How far the bed and cab stand above the chassis (m), and the underside of the bed in the body's own frame. */
const RAISE = 0.4, UNDER = 0.85, WHEEL = 0.52
const paint = flat() // shared by everything that moves
/** Moving things are lifted and warmed at night, so the truck and its boxes still stand out. */
export const vehicleMood = (glow: number) => { paint.color.setRGB(1 + glow * 2.4, 1 + glow * 1.5, 1 + glow * 0.5) }
const lamps = { head: new MeshBasicMaterial({ color: 0xfff2cf }), tail: new MeshBasicMaterial({ color: 0x7a1d1a }) }
export const solid = (b: Batch) => b.mesh(paint)

export function wheel(r: number, w: number, hub: number) {
  const b = new Batch()
  b.cylinder(DARK, r, w, { x: -w / 2, rz: -Math.PI / 2 }, 14).cylinder(hub, r * 0.55, w + 0.05, { x: -w / 2 - 0.025, rz: -Math.PI / 2 }, 8).box(STEEL, w + 0.08, r * 0.9, 0.12, { y: -r * 0.45 })
  return b.geometry()
}
/** Where each box sits on the bed: [x, y, z, size, turn]. Bigger ones at the bottom, so all five show from above. */
const SLOTS: [number, number, number, number, number][] = [
  [0, 1.12, -2.45, 2.15, 0.02], [0, 1.12, -0.15, 2.15, -0.03], [0.08, 2.3, -2.2, 1.72, 0.2], [-0.05, 2.3, -0.3, 1.66, -0.16], [0.02, 3.3, -1.25, 1.36, 0.42],
]
const LAYER = [0, 0, 1, 1, 2]
export const boxSize = (i: number) => SLOTS[clamp(i, 0, CAPACITY - 1)][3]

/** Numbers for the labels, five rows of three. */
const DIGITS = ['010110010010111', '110001010100111', '110001010001110', '101101111001001', '111100110001110']
const CASES = [0x1fa39b, 0x8a5cc9, 0x74b23c, 0x3b86d8, 0xe667a3]
const items = new Map<string, BufferGeometry>()
let wrapped = false
/** Turns every package into a present, or back into cardboard. Only affects what is made afterwards. */
export const wrapPackages = (on: boolean) => { wrapped = on }

function suitcase(b: Batch, look: number, w: number) {
  const c = CASES[look], h = w * 0.55, d = w * 0.76, dark = shade(c, 0.62), top = h + 0.012
  b.box(c, w, h * 0.94, d, { y: h * 0.03 }).box(dark, w + 0.04, h * 0.07, d + 0.04, { y: h * 0.52 })
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(dark, w * 0.13, h, w * 0.13, { x: x * w * 0.445, z: z * (d / 2 - w * 0.055) })
  b.box(DARK, w * 0.34, w * 0.07, w * 0.06, { y: h * 0.6, z: d / 2 + w * 0.13 }) // the handle
  for (const x of [-1, 1]) b.box(DARK, w * 0.05, w * 0.07, w * 0.15, { x: x * w * 0.15, y: h * 0.6, z: d / 2 + w * 0.06 })
  const strap = (x: number, colour: number) => b.box(colour, w * 0.1, h + 0.03, d + 0.05, { x: x * w }).box(STEEL, w * 0.13, 0.03, w * 0.1, { x: x * w, y: h + 0.02, z: d * 0.2 })
  if (look === 0) { strap(-0.24, 0x6d4a33); strap(0.24, 0x6d4a33) }
  else if (look === 1) for (let i = -3; i <= 3; i++) b.box(shade(c, 1.18), w * 0.05, 0.05, d * 0.9, { x: i * w * 0.115, y: h * 0.96 })
  else if (look === 2) { b.disc(CREAM, w * 0.15, -w * 0.22, d * 0.1, top).disc(0x3b86d8, w * 0.1, -w * 0.22, d * 0.1, top + 0.01).quad(CREAM, w * 0.32, w * 0.19, w * 0.16, -d * 0.16, top, 0.35).quad(0xe5772e, w * 0.24, w * 0.11, w * 0.16, -d * 0.16, top + 0.01, 0.35).quad(0x26272d, w * 0.2, w * 0.13, w * 0.22, d * 0.22, top, -0.3) }
  else if (look === 3) for (const x of [-0.3, 0.02, 0.32]) for (const z of [-0.24, 0.2]) b.disc(CREAM, w * 0.075, (x + z * 0.3) * w, z * d, top, 9)
  else { b.box(CREAM, w * 0.12, h + 0.015, d + 0.01, { x: -w * 0.1 }).box(CREAM, w * 0.12, h + 0.015, d + 0.01, { x: w * 0.12 }); strap(0.32, 0x26272d) }
}
/** Cardboard, or a present, with the number of its terminal in the terminal's colour. */
function parcel(b: Batch, look: number, w: number) {
  const c = TERMINALS[look].colour, h = w * 0.55, y = h + 0.03
  if (wrapped) {
    b.box(c, w, h, w).box(CREAM, w * 0.13, h + 0.02, w + 0.03, { x: -w * 0.3 }).box(CREAM, w + 0.03, h + 0.02, w * 0.13, { z: -w * 0.3 })
    for (const s of [-1, 1]) b.cone(0xffffff, w * 0.12, w * 0.26, { x: -w * 0.3 + s * w * 0.2, y: h + w * 0.08, z: -w * 0.3 - s * w * 0.08, rz: s * Math.PI / 2, ry: 0.4, sx: 0.6 }, 6)
  } else {
    b.box(0xb98a57, w, h, w).box(0xa67a4a, w * 0.02, 0.02, w, { y: h }).box(0xd9bd8c, w * 0.16, h + 0.02, w + 0.02)
    b.box(c, w + 0.03, h * 0.3, w + 0.03, { y: h * 0.32 })
  }
  const x = wrapped ? w * 0.13 : 0, z = wrapped ? w * 0.13 : 0, k = w * 0.09, l = w * (wrapped ? 0.62 : 0.72)
  b.quad(0xffffff, l, l, x, z, y).quad(c, l * 0.88, l * 0.88, x, z, y + 0.008)
  ;[...DIGITS[look]].forEach((on, i) => { if (+on) b.quad(0xffffff, k * 1.02, k * 1.02, x + (i % 3 - 1) * k, z + (Math.floor(i / 3) - 2) * k, y + 0.016) })
}
function itemGeometry({ kind, look }: Item, size: number) {
  const key = `${kind}${look},${size}${kind === 'mail' && wrapped}`
  let g = items.get(key)
  if (!g) { const b = new Batch(); (kind === 'bag' ? suitcase : parcel)(b, look, size); items.set(key, g = b.geometry()) }
  return g
}
/** A suitcase or a package, `size` across. */
export function itemMesh(item: Item, size: number) {
  const m = new Mesh(itemGeometry(item, size), paint)
  m.castShadow = m.receiveShadow = true
  return m
}

export class Truck {
  readonly root = new Group()
  private body = new Group()
  private wheels: Object3D[] = []
  private boxes: Mesh[]
  private beacons: Mesh
  private head: Mesh
  private tail: Mesh
  private spin = 0
  /** Extra lean of each layer of boxes (rad) and its speed: each follows the one below. */
  private stack = [0, 0, 0]
  private rate = [0, 0, 0]

  constructor() {
    const base = new Batch(), b = new Batch(), head = new Batch(), tail = new Batch(), lift = -0.92
    // Chassis: stays with the wheels while the body sways above it.
    base.box(DARK, 0.3, 0.16, 0.7, { y: 0.45, z: -3.8 }).box(DARK, 1.5, 0.3, 7, { y: 0.45 }).box(DARK, 2.7, 0.34, 0.3, { y: 0.4, z: 3.55 }).box(STEEL, 0.5, 0.45, 1.2, { x: 1.1, y: 0.35, z: 0.2 }).box(STEEL, 0.5, 0.45, 1.2, { x: -1.1, y: 0.35, z: 0.2 })
    // Bed: planks, side rails and a headboard.
    b.box(0x9b3029, 2.9, 0.22, 5.3, { y: 0.85, z: -1.1 })
    for (let i = 0; i < 9; i++) b.box(shade(0x9a7550, 0.9 + (i % 3) * 0.08), 0.29, 0.06, 5.1, { x: -1.24 + i * 0.31, y: 1.06, z: -1.1 })
    for (const s of [-1, 1]) {
      b.box(RED, 0.12, 0.5, 5.3, { x: s * 1.44, y: 1.05, z: -1.1 }).box(shade(RED, 0.72), 0.16, 0.08, 5.3, { x: s * 1.44, y: 1.55, z: -1.1 })
      for (let i = 0; i < 5; i++) b.box(shade(RED, 0.72), 0.17, 0.5, 0.14, { x: s * 1.45, y: 1.05, z: -3.6 + i * 1.25 })
    }
    b.box(RED, 2.9, 0.5, 0.12, { y: 1.05, z: -3.7 }).box(CREAM, 1.6, 0.26, 0.06, { y: 1.16, z: -3.78 })
    b.box(shade(RED, 0.8), 2.9, 1.5, 0.14, { y: 1.05, z: 1.5 })
    // Cab: a fat, round-shouldered box with a big windscreen.
    b.taper(RED, 2.94, 1.15, 2.1, 2.94, 2.1, { y: 0.7, z: 2.68 }).taper(GLASS, 2.84, 0.78, 2.1, 2.5, 1.0, { y: 1.85, z: 2.58 })
    b.taper(0x7fa3b0, 2.3, 0.64, 2.14, 2.06, 1.16, { y: 1.93, z: 2.62 }) // sky in the windscreen
    b.taper(RED, 2.58, 0.24, 1.24, 2.4, 1.02, { y: 2.6, z: 2.42 }).box(CREAM, 0.5, 0.03, 0.96, { y: 2.83, z: 2.42 }).box(CREAM, 2.96, 0.16, 2.12, { y: 1.5, z: 2.68 })
    for (const s of [-1, 1]) {
      b.box(RED, 0.12, 0.85, 0.12, { x: s * 1.32, y: 1.84, z: 3.52, rx: -0.6 }).box(RED, 0.12, 0.85, 0.12, { x: s * 1.3, y: 1.84, z: 1.75 })
      b.box(DARK, 0.4, 0.07, 0.07, { x: s * 1.62, y: 2.1, z: 3.3 }).box(DARK, 0.1, 0.5, 0.34, { x: s * 1.78, y: 1.8, z: 3.3 })
      head.box(0xffffff, 0.5, 0.3, 0.1, { x: s * 1.02, y: 0.98, z: 3.72 })
      tail.box(0xffffff, 0.42, 0.18, 0.08, { x: s * 1.15, y: 0.88, z: -3.78 })
    }
    b.box(DARK, 1.3, 0.42, 0.08, { y: 0.88, z: 3.73 }).cylinder(STEEL, 0.13, 2.1, { x: -1.22, y: 1.1, z: 1.68 }, 8).cylinder(DARK, 0.16, 0.2, { x: -1.22, y: 3.2, z: 1.68 }, 8)
    b.box(DARK, 1.5, 0.08, 0.34, { y: 2.84, z: 2.08 })
    b.box(DARK, 2, RAISE, 6.6, { y: UNDER - RAISE, z: -0.2 }) // the frame, never taller than the bed's floor
    const lights = new Batch()
    for (const s of [-1, 1]) lights.cylinder(0xff9d2e, 0.17, 0.2, { x: s * 0.55, y: 2.92, z: 2.08 }, 8)
    this.beacons = lights.mesh(new MeshBasicMaterial({ vertexColors: true }), false)
    this.head = head.mesh(lamps.head.clone(), false); this.tail = tail.mesh(lamps.tail.clone(), false)
    this.boxes = SLOTS.map(() => new Mesh(undefined, paint))
    for (const m of this.boxes) m.castShadow = m.receiveShadow = true
    this.body.add(solid(b), this.head, this.tail, this.beacons, ...this.boxes)
    const chassis = solid(base), g = wheel(WHEEL, 0.44, CREAM)
    this.wheels = [[-1, TUNING.rearAxle], [1, TUNING.rearAxle], [-1, TUNING.frontAxle], [1, TUNING.frontAxle]].map(([s, z]) => {
      const pivot = new Group(), m = new Mesh(g, paint)
      m.castShadow = true; pivot.add(m); pivot.position.set(s * TUNING.wheelX, 0, z); return pivot
    })
    chassis.position.y = lift; this.body.position.y = lift + RAISE
    this.root.add(chassis, this.body, ...this.wheels)
  }
  /** World position of a box slot, for boxes hopping on and off. */
  slot(i: number) {
    const [x, y, z] = SLOTS[clamp(i, 0, CAPACITY - 1)]
    this.root.updateMatrixWorld()
    return this.body.localToWorld(this.root.position.clone().set(x, y, z))
  }
  /** Headlamps on or off. */
  lights(on: boolean) { (this.head.material as MeshBasicMaterial).color.set(on ? 0xfff2cf : 0x8f8b80) }
  /**
   * The highest a wheel's middle can be drawn: just under the bed as it leans. A hard sway would carry the wheels up through
   * the planks, so past this they sink into the road instead, which can't be seen from above. See "wheels" in tests/sim.test.mjs.
   */
  private ceiling(x: number) {
    const a = this.body.rotation.z, low = x - Math.sign(a) * 0.25 // the edge of the tyre that the bed comes down on
    return this.body.position.y + UNDER * Math.cos(a) + (low + UNDER * Math.sin(a)) * Math.tan(a) - WHEEL - 0.02
  }
  update(v: Vehicle, alpha: number, dt: number, load: Item[], time: number) {
    const { position, rotation } = v.interpolated(alpha)
    this.root.position.copy(position); this.root.quaternion.copy(rotation)
    this.body.rotation.z = v.roll - v.lean
    this.stack.forEach((_, i) => { // each layer chases the one below: further, and a little later
      const goal = (i ? this.stack[i - 1] : 0) + v.lean * 0.3
      this.rate[i] += ((goal - this.stack[i]) * 90 - this.rate[i] * 7) * dt
      this.stack[i] += this.rate[i] * dt
    })
    this.boxes.forEach((m, i) => {
      const [x, y, z, , turn] = SLOTS[i], tilt = this.stack[LAYER[i]]
      m.visible = i < load.length
      if (m.visible) m.geometry = itemGeometry(load[i], SLOTS[i][3])
      m.position.set(x + Math.sin(tilt) * (0.5 + LAYER[i] * 1.1), y, z)
      m.rotation.set(0, turn, -tilt * 0.8)
    })
    this.spin += v.signedSpeed * dt / WHEEL
    this.wheels.forEach((w, i) => {
      w.position.y = Math.min(v.wheels[i].mount.y - v.wheels[i].length + 0.09, this.ceiling(w.position.x))
      w.rotation.set(0, i > 1 ? -v.steerAngle : 0, 0); w.children[0].rotation.x = this.spin
    })
    ;(this.tail.material as MeshBasicMaterial).color.set(v.reversing ? 0xffffff : v.braking ? 0xff4a3a : 0x7a1d1a)
    ;(this.beacons.material as MeshBasicMaterial).color.setScalar(v.boxes === CAPACITY || v.reversing ? 0.55 + 0.6 * Math.max(0, Math.sin(time * 9)) : 0.6)
  }
}

type Build = (b: Batch, colour: number) => void
const windows = (b: Batch, w: number, l: number, y: number, h: number) => { for (const s of [-1, 1]) for (let z = -l / 2 + 0.6; z < l / 2 - 0.3; z += 1.15) b.box(GLASS, 0.06, h, 0.85, { x: s * w / 2, y, z }) }
const BODIES: Record<Exclude<Kind, 'train'>, Build> = {
  bus(b, c) { // the low, wide kind that takes you to your plane
    b.box(c, 2.6, 1.1, 8.6, { y: 0.4 }).box(CREAM, 2.6, 1.5, 8.5, { y: 1.5 }).taper(shade(CREAM, 0.96), 2.6, 0.22, 8.5, 2.2, 8, { y: 3 })
    windows(b, 2.62, 8, 1.6, 1.05)
    b.box(GLASS, 2.3, 1.1, 0.08, { y: 1.6, z: 4.27 }).box(c, 2.2, 0.03, 1.4, { y: 3.22, z: 2.9 }).box(c, 2.2, 0.03, 0.4, { y: 3.22, z: -3.4 })
    for (const z of [-2, 0.4]) b.box(shade(CREAM, 0.8), 1.3, 0.14, 1.3, { y: 3.22, z }).box(shade(CREAM, 0.65), 0.9, 0.03, 0.9, { y: 3.36, z })
  },
  tanker(b, c) {
    b.box(CREAM, 2.4, 1.6, 1.8, { y: 0.5, z: 3.2 }).taper(GLASS, 2.3, 0.7, 1.6, 2, 1.1, { y: 2.1, z: 3.2 }).box(CREAM, 2.1, 0.14, 1.1, { y: 2.8, z: 3.2 }).box(DARK, 2.2, 0.4, 8.2, { y: 0.5, z: -0.1 })
    b.cylinder(c, 1.24, 6, { y: 1.9, z: -3.9, rx: Math.PI / 2 }, 14)
    for (const z of [-3.4, -1.9, -0.4, 1.1]) b.cylinder(shade(c, 0.8), 1.28, 0.14, { y: 1.9, z, rx: Math.PI / 2 }, 14)
    b.box(shade(c, 0.6), 0.7, 0.12, 5.4, { y: 3.08, z: -0.95 })
    for (const z of [-2.7, -1.1, 0.4]) b.cylinder(STEEL, 0.3, 0.14, { y: 3.16, z }, 9)
  },
  caterer(b, c) { // its box goes up on scissors to a plane's door
    b.box(c, 2.4, 1.5, 1.7, { y: 0.5, z: 2.4 }).taper(GLASS, 2.3, 0.7, 1.5, 2, 1.1, { y: 2, z: 2.4 }).box(shade(c, 1.15), 2.1, 0.14, 1.1, { y: 2.7, z: 2.4 })
    b.box(DARK, 2.2, 0.35, 6.4, { y: 0.55 }).box(CREAM, 2.5, 2.3, 4.5, { y: 1, z: -0.95 }).box(c, 2.52, 0.5, 4.52, { y: 1.5, z: -0.95 }).box(shade(CREAM, 0.85), 2.2, 0.05, 4.2, { y: 3.3, z: -0.95 })
    b.cylinder(c, 0.8, 0.05, { y: 3.35, z: -0.95 }, 14).cylinder(CREAM, 0.6, 0.06, { y: 3.36, z: -0.95 }, 14)
    for (const x of [-0.16, 0, 0.16]) b.box(c, 0.05, 0.03, 0.34, { x, y: 3.42, z: -1.15 }) // a fork
    b.box(c, 0.1, 0.03, 0.6, { y: 3.42, z: -0.75 }).box(c, 0.42, 0.03, 0.1, { y: 3.42, z: -0.98 })
  },
  car(b, c) { // FOLLOW ME, with checks
    b.taper(c, 2.1, 0.75, 3.9, 1.98, 3.7, { y: 0.35 }).taper(GLASS, 1.86, 0.55, 2.3, 1.45, 1.45, { y: 1.1, z: -0.25 }).taper(c, 1.5, 0.14, 1.5, 1.25, 1.2, { y: 1.64, z: -0.25 })
    for (let i = 0; i < 8; i++) b.box(DARK, 0.42, 0.02, 0.42, { x: -0.63 + (i % 4) * 0.42, y: 1.1, z: 1.05 + (i % 2) * 0.42 })
    b.box(STEEL, 2, 0.2, 0.16, { y: 0.4, z: 1.97 }).box(STEEL, 2, 0.2, 0.16, { y: 0.4, z: -1.97 }).box(DARK, 1.5, 0.34, 0.3, { y: 1.78, z: -0.3 }).box(0xff9d2e, 0.3, 0.12, 0.2, { x: -0.5, y: 2.12, z: -0.3 }).box(0xff9d2e, 0.3, 0.12, 0.2, { x: 0.5, y: 2.12, z: -0.3 })
  },
}
const TUG = 3.3, CARTS = [0.1, -3.2] // metres ahead of the middle of a baggage train
/** The other vehicles: oversized, and they sway too. */
export class TrafficModel {
  readonly root = new Group()
  private body = new Group()
  private wheels: Mesh[] = []
  private brakes: Mesh
  /** A baggage train's pieces, each following the road by itself: how far ahead of the middle, and half its wheelbase. */
  private cars: { m: Group; ahead: number; half: number }[] = []
  private spin = 0
  constructor(m: Mover) {
    const { length, width, axle } = KINDS[m.kind], head = new Batch(), tail = new Batch(), small = m.kind === 'car' || m.kind === 'train', r = small ? 0.4 : 0.48, g = wheel(r, 0.34, STEEL)
    const add = (to: Group, x: number, z: number) => { const w = new Mesh(g, paint); w.position.set(x, r, z); w.castShadow = true; this.wheels.push(w); to.add(w) }
    const lights = (w: number, l: number) => { for (const s of [-1, 1]) { head.box(0xffffff, 0.42, 0.24, 0.08, { x: s * (w / 2 - 0.36), y: 0.72, z: l / 2 + 0.02 }); tail.box(0xffffff, 0.34, 0.2, 0.08, { x: s * (w / 2 - 0.3), y: 0.75, z: -l / 2 - 0.02 }) } }
    if (m.kind === 'train') {
      const tug = new Batch(), group = new Group()
      tug.box(m.colour, 1.8, 0.8, 2.6, { y: 0.4 }).box(shade(m.colour, 1.15), 1.5, 0.2, 1, { y: 1.2, z: 0.7 }).box(DARK, 1.3, 0.3, 0.6, { y: 1.1, z: -0.5 }).box(DARK, 1.3, 0.6, 0.16, { y: 1.3, z: -0.85 })
      for (const x of [-0.75, 0.75]) for (const z of [-1.1, 0.15]) tug.box(DARK, 0.08, 1.2, 0.08, { x, y: 1.1, z })
      tug.box(CREAM, 1.75, 0.1, 1.7, { y: 2.3, z: -0.45 }).box(m.colour, 0.5, 0.03, 1.6, { y: 2.4, z: -0.45 })
      lights(1.8, 2.6)
      group.add(solid(tug)); for (const s of [-1, 1]) for (const z of [-0.85, 0.85]) add(group, s * 0.75, z)
      this.cars.push({ m: group, ahead: TUG, half: 0.85 })
      CARTS.forEach((ahead, k) => {
        const b = new Batch(), cart = new Group()
        b.box(STEEL, 1.8, 0.16, 2.7, { y: 0.62 }).box(DARK, 0.1, 0.1, 1, { y: 0.55, z: 1.7 })
        for (const z of [-1.3, 1.3]) b.box(shade(m.colour, 0.9), 1.8, 0.7, 0.1, { y: 0.75, z })
        for (let i = 0; i < 4; i++) { b.offset = { x: (i % 2 ? 0.42 : -0.42), y: 0.78, z: i < 2 ? -0.62 : 0.6, ry: Math.PI / 2 + (i - 1.5) * 0.08 }; suitcase(b, (i + k * 2 + m.colour) % 5, 1.05) }
        b.offset = undefined
        cart.add(solid(b)); for (const s of [-1, 1]) for (const z of [-0.8, 0.8]) add(cart, s * 0.75, z)
        this.cars.push({ m: cart, ahead, half: 0.8 })
      })
      this.root.add(...this.cars.map(c => c.m))
    } else {
      const b = new Batch()
      BODIES[m.kind](b, m.colour); lights(width, length)
      this.body.add(solid(b))
      for (const s of [-1, 1]) for (const z of [-axle, axle]) add(this.root, s * (width / 2 - 0.2), z)
      this.root.add(this.body)
    }
    this.brakes = tail.mesh(lamps.tail.clone(), false)
    ;(this.cars[0]?.m ?? this.body).add(head.mesh(lamps.head, false), this.brakes)
  }
  update(m: Mover, dt: number) {
    if (this.cars.length) for (const c of this.cars) {
      const a = m.path.at(m.s + c.ahead - c.half), b = m.path.at(m.s + c.ahead + c.half)
      c.m.position.set((a.x + b.x) / 2, 0, (a.z + b.z) / 2); c.m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z)
    } else { this.root.position.set(m.x, 0, m.z); this.root.rotation.y = m.yaw; this.body.rotation.z = -m.lean }
    this.spin += m.v * dt / 0.48
    for (const w of this.wheels) w.rotation.x = this.spin
    ;(this.brakes.material as MeshBasicMaterial).color.set(m.v < 0.3 ? 0xff4a3a : 0x7a1d1a)
  }
}
