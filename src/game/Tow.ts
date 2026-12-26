import { centre, HANGAR, room, roomy, TAKE_OFF, WALLS } from '../world/Airport'
import type { Airport, Point, Pose, Thing } from '../world/Airport'
import { clamp, closestOnSegments } from './Vehicle'
import type { Vehicle, Wall } from './Vehicle'

/** The hitch is this far behind the middle of the truck, and the plane's wheels this far behind the hitch (m). */
export const HITCH = 4.1, BAR = 5
const FOLD = 1.48 // the furthest the plane can fold round towards the side of the truck (rad)
const NOSE = 3.2, TAIL = 3.4, SPAN = 4, THICK = 0.55 // half sizes of a small plane (m), from its wheels
const OUT = HANGAR.front + 5.2 // z where a plane is clear of its hangar
export const RING = 3.4 // radius of the ring to stop in (m)
export const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const ahead = (p: Pose, d: number): Point => ({ x: p.x + Math.sin(p.yaw) * d, z: p.z + Math.cos(p.yaw) * d })

/** A plane's body and wings, as walls. */
export function shape(p: Pose): Wall[] {
  const f = ahead(p, NOSE), b = ahead(p, -TAIL), w = ahead(p, 0.5), sx = Math.cos(p.yaw) * SPAN, sz = -Math.sin(p.yaw) * SPAN
  return [{ x0: b.x, z0: b.z, x1: f.x, z1: f.z, r: THICK }, { x0: w.x - sx, z0: w.z - sz, x1: w.x + sx, z1: w.z + sz, r: THICK }]
}
/** parked: waiting to be hitched up. adrift: rolling to a stop after breaking loose. */
export type PlaneState = 'parked' | 'towed' | 'adrift' | 'leaving' | 'gone'

/** A small plane: at home in its hangar, behind the truck, or on its way into the air. No forces, only geometry. */
export class Plane implements Pose {
  x: number
  z: number
  y = 0
  /** Nose up (rad), while climbing. */
  pitch = 0
  /** Roll (rad), positive to its left: it rocks a little on its wheels. */
  roll = 0
  yaw = 0
  state: PlaneState = 'parked'
  speed = 0
  readonly index: number
  /** Still coming out of the hangar, which it can't touch. */
  private inside = true
  private bar = BAR
  private age = 0
  /** Where it broke loose, and where it is rolling to. */
  private drift: [from: Pose, to: Pose] = [{ x: 0, z: 0, yaw: 0 }, { x: 0, z: 0, yaw: 0 }]
  private way = 1
  private way1?: Point
  constructor(index: number, home: Point) { this.index = index; this.x = home.x; this.z = home.z }

  get walls() { return shape(this) }
  get solid() { return this.state === 'parked' || this.state === 'leaving' && this.y < 1 }
  /** Where to stop the truck to hitch up. */
  get ring(): Point { return ahead(this, 9.8) }
  /** True if the back of the truck is towards the plane, or at least its side. */
  faces(v: Vehicle) {
    const dx = v.position.x - this.x, dz = v.position.z - this.z, d = Math.hypot(dx, dz) || 1, f = v.forward
    return (f.x * dx + f.z * dz) / d > -0.65
  }
  hitch(v: Vehicle) {
    const h = hitchOf(v)
    this.state = 'towed'; this.bar = Math.max(1, Math.hypot(h.x - this.x, h.z - this.z)); this.follow(v, 0)
  }
  private follow(v: Vehicle, dt: number) {
    const h = hitchOf(v), old = this.yaw
    this.bar += clamp(BAR - this.bar, -4.5 * dt, 4.5 * dt)
    if (this.inside) { // straight out of the hangar, turning its nose to the truck as it comes
      const dx = h.x - this.x, reach = Math.sqrt(Math.max(0, this.bar ** 2 - dx * dx))
      this.z = Math.max(this.z, h.z - reach)
      const want = Math.atan2(dx, Math.max(0.5, h.z - this.z))
      this.yaw += angle(want - this.yaw) * Math.min(1, dt * 6)
      if (this.z > OUT || Math.abs(dx) > this.bar) this.inside = false
      return
    }
    // A trailer: the wheels keep their distance from the hitch and never slip sideways.
    let yaw = Math.atan2(h.x - this.x, h.z - this.z)
    const fold = angle(yaw - v.yaw)
    if (Math.abs(fold) > FOLD) yaw = v.yaw + Math.sign(fold) * FOLD
    this.yaw = yaw; this.x = h.x - Math.sin(yaw) * this.bar; this.z = h.z - Math.cos(yaw) * this.bar
    if (dt) this.roll += (clamp(angle(yaw - old) / dt * v.speed * -0.02, -0.12, 0.12) - this.roll) * Math.min(1, dt * 5)
  }
  /**
   * One step behind the truck. Returns how hard the plane hit something solid (m/s), after moving the truck back out of it,
   * and anything its wings knocked over.
   */
  tow(v: Vehicle, dt: number, airport: Airport): { hit: number; felled: Thing[] } {
    const before = { x: this.x, z: this.z, yaw: this.yaw }
    this.follow(v, dt)
    if (this.inside) return { hit: 0, felled: [] }
    let hit = 0
    const felled: Thing[] = [], walls = airport.wallsNear(this.x, this.z, 6)
    for (let pass = 0; pass < 3; pass++) {
      let clear = true
      for (const w of walls) for (const part of shape(this)) {
        const [a, b] = closestOnSegments(part.x0, part.z0, part.x1, part.z1, w.x0, w.z0, w.x1, w.z1)
        let nx = a[0] - b[0], nz = a[1] - b[1]
        const d = Math.hypot(nx, nz), depth = part.r + w.r - d
        if (depth <= 0) continue
        clear = false
        if (d > 1e-4) { nx /= d; nz /= d } else { const l = Math.hypot(this.x - b[0], this.z - b[1]) || 1; nx = (this.x - b[0]) / l; nz = (this.z - b[1]) / l }
        // How fast the part that touched was moving: with the plane, and round its wheels.
        const spin = angle(this.yaw - before.yaw) / dt, rx = a[0] - this.x, rz = a[1] - this.z
        hit = Math.max(hit, -(((this.x - before.x) / dt + spin * rz) * nx + ((this.z - before.z) / dt - spin * rx) * nz))
        // Swing the plane clear if the bar allows it; the truck gives way for the rest.
        this.x += nx * depth; this.z += nz * depth
        const h = hitchOf(v), l = Math.hypot(h.x - this.x, h.z - this.z) || 1, give = l - this.bar
        v.position.x -= (h.x - this.x) / l * give; v.position.z -= (h.z - this.z) / l * give
        this.yaw = Math.atan2(h.x - this.x, h.z - this.z)
        const into = v.velocity.x * nx + v.velocity.z * nz
        if (into < 0) { v.velocity.x -= nx * into; v.velocity.z -= nz * into; v.velocity.x *= 0.985; v.velocity.z *= 0.985 }
      }
      if (clear) break
    }
    for (const p of airport.things) {
      if (p.down || Math.abs(p.x - this.x) > 6 || Math.abs(p.z - this.z) > 6) continue
      if (!shape(this).some(w => { const [a, b] = closestOnSegments(p.x, p.z, p.x, p.z, w.x0, w.z0, w.x1, w.z1); return Math.hypot(a[0] - b[0], a[1] - b[1]) < w.r + p.r })) continue
      const s = v.speed || 1
      p.down = true; p.dx = v.velocity.x / s; p.dz = v.velocity.z / s; felled.push(p)
      if (!p.soft) { v.velocity.x *= 0.6; v.velocity.z *= 0.6 }
    }
    return { hit, felled }
  }
  /** The bar breaks: it rolls to a clear spot near by. */
  breakLoose(v: Vehicle, airport: Airport) {
    this.drift = [{ x: this.x, z: this.z, yaw: this.yaw }, resting(this, v, airport)]
    this.state = 'adrift'; this.age = 0; this.inside = false
  }
  /** Puts it straight behind the truck, after the truck has been moved. */
  line(v: Vehicle) { const h = hitchOf(v); this.inside = false; this.bar = BAR; this.yaw = v.yaw; this.x = h.x - Math.sin(v.yaw) * BAR; this.z = h.z - Math.cos(v.yaw) * BAR }
  /** Lets go on the runway: it finds the clear side, runs up and takes off. `way` is +1 for east. */
  leave(way: number, bay: Point) { this.state = 'leaving'; this.way = way; this.way1 = { x: bay.x + way * 15, z: bay.z - 1 }; this.speed = 2 }

  step(dt: number, truck: Point): 'takeoff' | undefined {
    this.age += dt
    if (this.state === 'adrift') {
      const t = Math.min(1, this.age / 1.1), k = t * (2 - t), [a, b] = this.drift
      this.x = a.x + (b.x - a.x) * k; this.z = a.z + (b.z - a.z) * k; this.yaw = a.yaw + angle(b.yaw - a.yaw) * k; this.roll = Math.sin(t * 14) * 0.12 * (1 - t)
      if (t === 1) { this.state = 'parked'; this.roll = 0 }
    }
    if (this.state !== 'leaving') return
    // Round the truck to a point down the runway, then on to the line and away.
    if (this.way1 && (this.x - this.way1.x) * this.way > -3) this.way1 = undefined
    const aim = this.way1 ?? { x: this.x + this.way * 11, z: TAKE_OFF }, turn = angle(Math.atan2(aim.x - this.x, aim.z - this.z) - this.yaw), was = this.y
    this.yaw += clamp(turn, -1.8 * dt, 1.8 * dt)
    const lined = !this.way1 && Math.abs(this.z - TAKE_OFF) < 1.5 && Math.abs(turn) < 0.2
    this.speed += lined ? 9 * dt : clamp(7 - this.speed, -4 * dt, 5 * dt)
    this.roll += (clamp(turn * -0.12, -0.1, 0.1) - this.roll) * Math.min(1, dt * 4)
    this.x += Math.sin(this.yaw) * this.speed * dt; this.z += Math.cos(this.yaw) * this.speed * dt
    if (!this.y) { // keep off the truck on the way round it
      const dx = this.x - truck.x, dz = this.z - truck.z, d = Math.hypot(dx, dz) || 1
      if (d < 9) { this.x += dx / d * (9 - d) * 1.4 * dt; this.z += dz / d * (9 - d) * 1.4 * dt }
    }
    if (this.speed > 21) { this.pitch = Math.min(0.24, this.pitch + 0.3 * dt); this.y += this.speed * Math.sin(this.pitch) * dt }
    if (this.y > 34 || Math.abs(this.x - 135) > 230) this.state = 'gone'
    if (this.y && !was) return 'takeoff'
  }
}
export function hitchOf(v: Vehicle): Point { const s = Math.sin(v.yaw), c = Math.cos(v.yaw); return { x: v.position.x - s * HITCH, z: v.position.z - c * HITCH } }

/** Can a plane stand here, with room for the truck to get to its nose? */
export const fits = (p: Pose, walls: Wall[] = WALLS) => {
  const ring = ahead(p, 9.8)
  return shape(p).every(w => room({ x: w.x0, z: w.z0 }, { x: w.x1, z: w.z1 }, walls) > w.r + 0.6) && room({ x: ring.x - 4, z: ring.z }, { x: ring.x + 4, z: ring.z }, walls) > 1.8 && room({ x: ring.x, z: ring.z - 4 }, { x: ring.x, z: ring.z + 4 }, walls) > 1.8
}
/** The nearest place for a plane to stand, clear of the truck, turned as little as possible. */
function resting(p: Pose, v: Vehicle, airport: Airport): Pose {
  const { x, z } = v.position, off = (q: Point) => Math.hypot(q.x - p.x, q.z - p.z)
  for (const q of roomy.map(centre).sort((a, b) => off(a) - off(b))) for (const yaw of [0, 1, 2, 3].map(k => k * Math.PI / 2).sort((a, b) => Math.abs(angle(a - p.yaw)) - Math.abs(angle(b - p.yaw)))) {
    const pose = { ...q, yaw }
    if (fits(pose, airport.walls) && shape(pose).every(w => room({ x, z }, { x, z }, [w]) > 5)) return pose
  }
  return { x: p.x, z: p.z, yaw: p.yaw }
}
