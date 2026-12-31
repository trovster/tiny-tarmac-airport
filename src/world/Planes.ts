import { BoxGeometry, BufferAttribute, BufferGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial } from 'three'
import type { Plane } from '../game/Tow'
import { CREAM, DARK, GLASS, solid, STEEL } from '../models'
import { AIRLINER, FREIGHTER } from './Airport'
import type { Pose } from './Airport'
import { Batch, flat, shade } from './Shapes'
import type { Colour, Grid, Place } from './Shapes'

type XZ = [number, number]
const WHITE = 0xf4f3ee, TEAL = 0x178a93, NAVY = 0x2b4a7d, SAND = 0xe0b878
/** A flat slab of any outline, whichever way round its corners go: wings and tailplanes. */
const slab = (b: Batch, colour: Colour, corners: XZ[], h: number, place: Place = {}) => {
  const area = corners.reduce((s, [x, z], i) => { const [u, w] = corners[(i + 1) % corners.length]; return s + x * w - u * z }, 0)
  return b.prism(colour, area > 0 ? corners : [...corners].reverse(), h, place)
}
/** A slab standing up along x, its corners given as [along, up]: a fin. */
const fin = (b: Batch, colour: Colour, corners: XZ[], thick: number, place: Place = {}) => slab(b, colour, corners.map(([x, y]): XZ => [x, -y]), thick, { ...place, z: (place.z ?? 0) - thick / 2, rx: Math.PI / 2 })
/** A tube along x, from `x` on. */
const tube = (b: Batch, colour: Colour, r: number, l: number, place: Place, end = r, sides = 16) => b.cylinder(colour, r, l, { rz: -Math.PI / 2, ...place }, sides, end)
/** Panes of glass round a nose that points along +z until it's turned: a ball of radius `r`, `long` times as long as it's wide. */
const windscreen = (b: Batch, r: number, long: number, place: Place) => {
  const at = (deg: number, along: number) => { const a = deg * Math.PI / 180, w = r * 1.03 * Math.sqrt(1 - along * along); return [Math.sin(a) * w, Math.cos(a) * w, r * long * along * 1.03] }
  for (const [from, to, back, front] of [[3, 29, 0.42, 0.72], [33, 62, 0.34, 0.66]]) for (const s of [-1, 1]) {
    const pos: number[] = [], n = 3
    for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
      const [p, q] = [i, i + 1].map(j => s * (from + (to - from) * j / n)), [u, v] = [k, k + 1].map(j => back + (front - back) * j / n), c = [at(p, u), at(p, v), at(q, v), at(q, u)]
      for (const j of s > 0 ? [0, 1, 2, 0, 2, 3] : [2, 1, 0, 3, 2, 0]) pos.push(...c[j])
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); b.add(g, GLASS, place)
  }
}

/** The airliner on its stand, with its hold open, and the conveyor up to it. */
export function airliner(solid: Grid, glass: Grid) {
  const { x, z, door, foot, high } = AIRLINER, b = solid.put({ x, z }), g = glass.put({ x, z }), R = 2.3, y = 3.1
  // Body: nose to the west.
  b.blob(WHITE, R, { x: -13.2, y, sx: 1.95 }, 2)
  tube(b, WHITE, R, 21.4, { x: -13.4, y }); tube(b, WHITE, R, 9.4, { x: 7.9, y, rz: -Math.PI / 2 + 0.07 }, 0.55)
  tube(b, TEAL, R + 0.03, 2.4, { x: 5.6, y }); tube(b, shade(TEAL, 1.25), R + 0.03, 0.7, { x: 4.6, y }); tube(b, TEAL, R + 0.04, 6.4, { x: 7.95, y, rz: -Math.PI / 2 + 0.07 }, 1.16)
  tube(b, shade(WHITE, 0.72), R * 0.97, 19, { x: -12, y: y - 0.22 })
  windscreen(g, R, 1.95, { x: -13.2, y, ry: -Math.PI / 2 })
  for (let i = 0; i < 22; i++) for (const s of [-1, 1]) if (s < 0 || Math.abs(-12 + i * 0.86 - (door.x - x)) > 1.2) g.box(0x3d5566, 0.42, 0.55, 0.12, { x: -12 + i * 0.86, y: y + 0.45, z: s * (R - 0.06), rx: s * -0.2 })
  for (const s of [-1, 1]) {
    slab(b, shade(WHITE, 0.9), [[-6.6, s * 1.6], [-0.9, s * 14.7], [0.9, s * 14.7], [1.6, s * 5], [2.6, s * 1.6]], 0.34, { y: 2.2 })
    slab(b, shade(WHITE, 0.76), [[0.7, s * 14.5], [0.1, s * 14.5], [0.7, s * 5.2], [1.4, s * 5]], 0.04, { y: 2.55 }); slab(b, shade(WHITE, 0.76), [[-0.6, s * 5.4], [-0.2, s * 5.4], [0.9, s * 2.4], [0.5, s * 2.4]], 0.04, { y: 2.55 }) // flaps
    b.box(TEAL, 2.1, 1, 0.16, { x: 0.1, y: 2.3, z: s * 14.7, rx: s * 0.2 })
    tube(b, 0xd9dcdc, 1.1, 3.6, { x: -8.6, y: 1.55, z: s * 7 }, 0.85, 12); tube(b, STEEL, 1.16, 0.45, { x: -8.75, y: 1.55, z: s * 7 }, 1.16, 12); tube(b, DARK, 0.95, 0.06, { x: -8.8, y: 1.55, z: s * 7 }, 0.95, 12); tube(b, TEAL, 1.12, 0.6, { x: -7.6, y: 1.55, z: s * 7 }, 1.08, 12)
    slab(b, shade(WHITE, 0.9), [[12.6, s * 0.5], [15.6, s * 5.8], [16.9, s * 5.8], [16.2, s * 0.5]], 0.24, { y: 3.8 })
    for (const o of [-0.35, 0.35]) b.cylinder(DARK, 0.6, 0.4, { x: 0.4, y: 0.6, z: s * 2.4 + o - 0.2, rx: Math.PI / 2 }, 10)
  }
  fin(b, TEAL, [[10.6, 4.6], [14.6, 9.4], [16.8, 9.4], [16.4, 4]], 0.36).box(shade(TEAL, 1.4), 2.4, 0.12, 0.4, { x: 15.6, y: 9.35 })
  b.box(DARK, 0.3, 1.5, 0.3, { x: -12.4 }).cylinder(DARK, 0.45, 0.6, { x: -12.4, y: 0.45, z: -0.3, rx: Math.PI / 2 }, 10)
  // The open hold.
  const at = door.x - x
  b.box(0x3a3f49, 2.1, 1.6, 0.3, { x: at, y: high - 0.35, z: R - 0.32 }).box(shade(WHITE, 0.8), 2.2, 0.12, 1.5, { x: at, y: high + 1.5, z: R + 0.5, rx: -0.5 })
  // The conveyor: a little lorry with a belt from the ground to the hold.
  const c = solid.put(foot), l = foot.z - door.z, rise = Math.atan2(high - 0.55, l)
  c.box(NAVY, 1.7, 0.7, 5.6, { y: 0.35, z: -5.2 }).box(shade(NAVY, 1.3), 0.6, 0.9, 1.3, { x: 1.1, y: 0.5, z: -3.4 }).box(DARK, 0.6, 0.5, 0.5, { x: 1.1, y: 1.2, z: -3.9 })
  for (const s of [-1, 1]) for (const v of [-3, -7.3]) c.cylinder(DARK, 0.42, 0.3, { x: s * 0.95 - 0.15, y: 0.42, z: v, rz: -Math.PI / 2 }, 10)
  c.box(0x3b3f49, 1.45, 0.16, l / Math.cos(rise), { y: 0.4 + (high - 0.55) / 2, z: -l / 2, rx: rise })
  for (const s of [-1, 1]) c.box(0x5b86c4, 0.14, 0.34, l / Math.cos(rise), { x: s * 0.78, y: 0.4 + (high - 0.55) / 2, z: -l / 2, rx: rise })
}
/** The ribs on the belt, which run while there is something on it. */
export class Belt {
  readonly mesh = new InstancedMesh(new BoxGeometry(1.25, 0.05, 0.12), flat(), 12)
  private roll = 0
  constructor() { this.mesh.material.vertexColors = false; this.mesh.material.color.set(0x7d8492); this.mesh.frustumCulled = false; this.update(0) }
  update(by: number) {
    const { foot, door, high } = AIRLINER, m = new Matrix4()
    this.roll = (this.roll + by) % 1
    for (let i = 0; i < 12; i++) { const t = (i + this.roll) / 12; this.mesh.setMatrixAt(i, m.makeRotationX(0.17).setPosition(foot.x, 0.62 + t * (high - 0.5), foot.z + (door.z - foot.z) * t)) }
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

/** The mail plane: fat, with its wing on top, four propellers and a ramp down behind. Nose to the east. */
export function freighter(solid: Grid, glass: Grid) {
  const { x, z, high } = FREIGHTER, b = solid.put({ x, z }), g = glass.put({ x, z }), R = 2.6, y = 3.15
  b.blob(NAVY, R, { x: 10.6, y, sx: 1.12, sy: 0.97 }, 2)
  tube(b, NAVY, R, 21.2, { x: -10.4, y }); tube(b, SAND, R + 0.03, 1.5, { x: 5.4, y }); tube(b, shade(SAND, 1.12), R + 0.03, 0.5, { x: 7.4, y })
  tube(b, 0xd8dce4, R * 0.97, 20, { x: -9.8, y: y - 0.24 })
  tube(b, NAVY, 0.9, 6.4, { x: -16.2, y: 5.25, rz: -Math.PI / 2 - 0.05 }, R * 0.72, 12) // the tail boom, over the ramp
  windscreen(g, R, 1.12, { x: 10.6, y, ry: Math.PI / 2 })
  slab(b, shade(NAVY, 1.18), [[2.9, -14.2], [3.4, -5], [3.4, 5], [2.9, 14.2], [0.5, 14.2], [-0.9, 5], [-0.9, -5], [0.5, -14.2]], 0.42, { y: 5.5 })
  slab(b, shade(NAVY, 0.9), [[0.9, -13.6], [0.1, -5.2], [-0.5, -5.2], [0.5, -13.6]], 0.05, { y: 5.93 }); slab(b, shade(NAVY, 0.9), [[0.9, 13.6], [0.1, 5.2], [-0.5, 5.2], [0.5, 13.6]], 0.05, { y: 5.93 })
  for (const s of [-1, 1]) {
    b.box(SAND, 2.4, 0.5, 0.9, { x: 1.7, y: 5.46, z: s * 13.8 })
    for (const v of [4.8, 9.4]) {
      tube(b, SAND, 0.72, 3.4, { x: 1.4, y: 5.15, z: s * v }, 0.55, 10).cone(DARK, 0.3, 0.7, { x: 4.8, y: 5.15, z: s * v, rz: -Math.PI / 2 })
      for (let i = 0; i < 2; i++) b.box(0x3a3c44, 0.1, 3.4, 0.28, { x: 4.95, y: 5.15 - 1.7 * Math.cos(i * 1.57 + v), z: s * v - 1.7 * Math.sin(i * 1.57 + v), rx: i * 1.57 + v })
    }
    slab(b, shade(NAVY, 1.18), [[-15, s * 0.3], [-14.4, s * 5.8], [-12.9, s * 5.8], [-11.8, s * 0.3]], 0.26, { y: 5.9 })
    b.box(SAND, 1.6, 0.3, 0.6, { x: -13.6, y: 5.88, z: s * 5.6 })
    for (const u of [-3, -1.6]) b.cylinder(DARK, 0.62, 0.7, { x: u, y: 0.62, z: s * 2.3 - 0.35, rx: Math.PI / 2 }, 10)
  }
  fin(b, SAND, [[-10.4, 6], [-13, 9.8], [-15.2, 9.8], [-16, 5.8]], 0.4).box(NAVY, 2.2, 0.12, 0.44, { x: -14.1, y: 9.75 })
  // The ramp, with rollers for the packages.
  const l = 7, rise = Math.atan2(high, l)
  b.box(0x363a44, 0.4, 3, 4.2, { x: -10.5, y: 1.5 }).box(STEEL, l / Math.cos(rise), 0.16, 3, { x: -14.6, y: high / 2, rz: rise })
  for (let i = 0; i < 11; i++) b.box(i % 2 ? 0x5d636e : 0x747b87, 0.22, 0.08, 2.4, { x: -17.8 + i * 0.62, y: 0.2 + i * 0.133, rz: rise })
}

/** Colours of the small planes, by hangar. */
export const PLANES = [0xee8a2c, 0x2f9e6e, 0x3a78c9, 0x8456b8]
/** A small plane, nose along +z and wheels on the ground, without its propeller. */
function light(b: Batch, c: number) {
  b.taper(WHITE, 1.24, 1.1, 3.1, 1.06, 2.9, { y: 0.75, z: 0.85 }).taper(WHITE, 1.1, 0.95, 0.9, 0.8, 0.7, { y: 0.8, z: 2.65 }).box(DARK, 0.7, 0.3, 0.1, { y: 1, z: 3.05 })
  b.add(new BoxGeometry(1, 1, 1).translate(0, 0, -0.5), WHITE, { sx: 0.86, sy: 0.72, sz: 2.8, y: 1.28, z: -0.6, rx: 0.05 }).box(c, 0.6, 0.62, 1.5, { y: 0.98, z: -2.4 })
  b.box(c, 1.28, 0.22, 3.12, { y: 1.05, z: 0.85 }).box(c, 1.12, 0.2, 0.9, { y: 1.12, z: 2.66 }).box(c, 0.5, 0.03, 0.9, { y: 1.77, z: 2.66 })
  b.taper(GLASS, 1.12, 0.62, 2, 0.92, 1.3, { y: 1.75, z: 0.75 }).taper(0x8fb9c6, 0.9, 0.4, 0.24, 0.76, 0.1, { y: 1.86, z: 1.72, rx: -0.3 })
  // The wing goes right over the cabin.
  slab(b, c, [[-4, 0.98], [4, 0.98], [4, 0.05], [1.2, -0.34], [-1.2, -0.34], [-4, 0.05]], 0.17, { y: 2.34 })
  for (const s of [-1, 1]) {
    b.box(WHITE, 0.62, 0.03, 0.98, { x: s * 2.75, y: 2.51, z: 0.44 }).box(WHITE, 0.24, 0.03, 0.96, { x: s * 3.5, y: 2.51, z: 0.5 }).box(shade(c, 0.7), 2.2, 0.03, 0.05, { x: s * 2.5, y: 2.51, z: 0.12 })
    b.box(STEEL, 0.09, 1.9, 0.12, { x: s * 1.28, y: 1.05, z: 0.6, rz: s * -0.86 }) // strut
    b.box(STEEL, 0.1, 0.7, 0.14, { x: s * 0.82, y: 0.35, z: 0.2, rz: s * 0.7 }).cylinder(DARK, 0.3, 0.22, { x: s * 1.1 - 0.11, y: 0.3, z: 0.2, rz: -Math.PI / 2 }, 9).box(WHITE, 0.3, 0.2, 0.7, { x: s * 1.1, y: 0.5, z: 0.2 })
  }
  b.box(STEEL, 0.1, 0.6, 0.1, { y: 0.3, z: 2.6 }).cylinder(DARK, 0.26, 0.2, { x: -0.1, y: 0.26, z: 2.6, rz: -Math.PI / 2 }, 9)
  slab(b, c, [[-1.6, -2.5], [1.6, -2.5], [1.6, -3.2], [-1.6, -3.2]], 0.12, { y: 1.42 }).box(WHITE, 0.34, 0.03, 0.7, { x: 1.2, y: 1.54, z: -2.85 }).box(WHITE, 0.34, 0.03, 0.7, { x: -1.2, y: 1.54, z: -2.85 })
  b.taper(c, 0.14, 1.35, 1.25, 0.12, 0.6, { y: 1.5, z: -2.8, rx: -0.18 }).box(WHITE, 0.16, 0.3, 0.7, { y: 2.45, z: -3.02 })
}
/** A small plane, wherever the shift has got it to. */
export class PlaneModel {
  readonly root = new Group()
  private prop = new Group()
  private disc: Mesh
  private spin = 0
  private turn = 0
  constructor(index: number) {
    const b = new Batch(), p = new Batch(), lamps = new Batch()
    light(b, PLANES[index])
    p.cone(PLANES[index], 0.2, 0.5, { rx: Math.PI / 2 }, 8).box(DARK, 0.17, 2.1, 0.06, { y: -1.05 }).box(CREAM, 0.18, 0.3, 0.07, { y: 0.76 }).box(CREAM, 0.18, 0.3, 0.07, { y: -1.05 })
    for (const s of [-1, 1]) lamps.box(0xffffff, 0.16, 0.12, 0.3, { x: s * 4.02, y: 2.37, z: 0.5 })
    this.disc = new Mesh(new Batch().cylinder(0xffffff, 1.05, 0.03, { rx: Math.PI / 2 }, 20).geometry(), new MeshBasicMaterial({ color: 0xe9edf2, transparent: true, opacity: 0.32, depthWrite: false }))
    this.prop.position.set(0, 1.3, 3.12); this.disc.position.copy(this.prop.position)
    this.prop.add(solid(p)); this.root.rotation.order = 'YXZ'
    this.root.add(solid(b), this.prop, this.disc, lamps.mesh(new MeshBasicMaterial({ color: 0xfff2cf }), false))
    this.prop.rotation.z = index
  }
  update(p: Plane, dt: number) {
    this.root.visible = p.state !== 'gone'
    this.root.position.set(p.x, p.y, p.z); this.root.rotation.set(-p.pitch, p.yaw, p.roll)
    this.turn += ((p.state === 'leaving' ? 26 : 0) - this.turn) * Math.min(1, dt * 2)
    this.spin += this.turn * dt; if (this.turn > 0.1) this.prop.rotation.z = this.spin
    this.disc.visible = this.turn > 9
  }
}

/** A small jet and a helicopter that never go anywhere, both pointing along +z. */
export function jet(solid: Grid, glass: Grid, p: Pose) {
  const b = solid.put(p, p.yaw), g = glass.put(p, p.yaw), c = 0x5a6b8c
  b.cylinder(WHITE, 1, 5, { y: 1.5, z: -2, rx: Math.PI / 2 }, 12).cylinder(WHITE, 0.3, 2.2, { y: 1.65, z: -4.1, rx: Math.PI / 2 }, 12, 1).cone(WHITE, 1, 1.9, { y: 1.5, z: 3, rx: Math.PI / 2 }, 12).cylinder(c, 1.02, 0.7, { y: 1.5, z: -1.6, rx: Math.PI / 2 }, 12)
  g.box(GLASS, 1.3, 0.35, 0.7, { y: 2, z: 2.9, rx: 0.5 })
  for (const s of [-1, 1]) { slab(b, shade(WHITE, 0.88), [[s * 0.8, 0.6], [s * 3, -1.5], [s * 3, -2.1], [s * 0.8, -1.2]], 0.16, { y: 1.1 }); b.cylinder(c, 0.42, 1.5, { x: s * 1.2, y: 2, z: -3.2, rx: Math.PI / 2 }, 9); slab(b, c, [[0, -3.6], [s * 1.5, -4.3], [s * 1.5, -4.8], [0, -4.4]], 0.12, { y: 3.2 }) }
  b.taper(c, 0.18, 1.6, 1.3, 0.16, 0.7, { y: 1.9, z: -3.9 }).box(DARK, 0.2, 0.6, 0.2, { z: 2 }).box(DARK, 2, 0.35, 0.3, { z: -1 })
}
export function helicopter(solid: Grid, glass: Grid, p: Pose) {
  const b = solid.put(p, p.yaw), g = glass.put(p, p.yaw), c = 0x3f8f86
  b.blob(c, 1.25, { y: 1.6, z: 0.2, sz: 1.35 }).box(c, 0.35, 0.35, 3.2, { y: 1.9, z: -2.4 }).taper(CREAM, 0.14, 1.2, 0.9, 0.1, 0.5, { y: 1.9, z: -3.8 }).cylinder(STEEL, 0.14, 0.7, { y: 2.7 }, 8)
  g.blob(GLASS, 1.05, { y: 1.75, z: 0.95, sz: 1.1 })
  for (let i = 0; i < 4; i++) b.box(i % 2 ? 0x4a4d55 : 0x5a5d66, 0.24, 0.05, 3.9, { x: Math.sin(i * 1.571 + 0.5) * 2, y: 3.35, z: Math.cos(i * 1.571 + 0.5) * 2, ry: i * 1.571 + 0.5 }).box(CREAM, 0.25, 0.055, 0.4, { x: Math.sin(i * 1.571 + 0.5) * 3.6, y: 3.35, z: Math.cos(i * 1.571 + 0.5) * 3.6, ry: i * 1.571 + 0.5 })
  for (const s of [-1, 1]) b.box(DARK, 0.12, 0.1, 3, { x: s * 0.95, y: 0.15, z: 0.2 }).box(DARK, 0.08, 0.8, 0.08, { x: s * 0.9, y: 0.2, z: 0.9 }).box(DARK, 0.08, 0.8, 0.08, { x: s * 0.9, y: 0.2, z: -0.5 })
}
