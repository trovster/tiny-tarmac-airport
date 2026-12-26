import { CREAM, DARK, GLASS, STEEL } from '../models'
import { HANGAR, HANGARS, KERB_HEIGHT, PARKED, SATELLITE, TERMINALS } from './Airport'
import { helicopter, jet, PLANES } from './Planes'
import { Batch, shade } from './Shapes'
import type { Colour, Grid } from './Shapes'

type Pick = <T>(list: readonly T[]) => T
/** clean: like solid, but no snow settles on it and it is lit up at night, for whatever has to be recognised. */
export interface Kit { ground: Grid; solid: Grid; clean: Grid; leaves: Grid; glass: Grid; rand: () => number; pick: Pick }
/** Lettering for Scenery.ts to paint: text, colour, width (m), x, z, turn and height. */
export type Label = [text: string, colour: string, width: number, x: number, z: number, ry: number, y: number]

const PAVING = 0xa39a90, WALL = 0xe2ddd2, WINDOW = 0x5f8494, ROOF = 0xb4b7bb
const Y = KERB_HEIGHT

/** Fans, vents and skylights, scattered over a flat roof. */
function clutter(b: Batch, g: Batch, { rand }: Kit, x: number, z: number, w: number, d: number, y: number, felt: Colour) {
  for (let i = 0; i < w * d / 14; i++) { const pw = 1 + rand() * 4, pd = 0.8 + rand() * 2.4; b.box(shade(felt, 0.88 + rand() * 0.22), pw, 0.02, pd, { x: x + (rand() - 0.5) * (w - pw), y: y + i * 0.003, z: z + (rand() - 0.5) * (d - pd) }) }
  for (let u = -w / 2 + 2.6; u <= w / 2 - 2; u += 4.6) for (let v = -d / 2 + 2; v <= d / 2 - 1.6; v += 4.2) {
    const what = rand(), p = { x: x + u + rand() - 0.5, z: z + v + rand() - 0.5 }
    if (what < 0.32) { b.box(0xc3c6c8, 1.9, 0.9, 1.7, { ...p, y }).cylinder(0x4a4d55, 0.65, 0.06, { ...p, y: y + 0.9 }, 12); for (const a of [0.4, 1.97]) b.box(0x8d9196, 1.15, 0.03, 0.16, { ...p, y: y + 0.97, ry: a }) }
    else if (what < 0.58) { b.box(0xd9d4c8, 2.6, 0.3, 1.6, { ...p, y }); g.box(0x6b97a6, 2.3, 0.1, 1.3, { ...p, y: y + 0.28 }) }
    else if (what < 0.74) b.box(0x9ea3a8, 3, 0.45, 0.5, { ...p, y, ry: Math.floor(rand() * 2) * Math.PI / 2 }).cylinder(0x8d9196, 0.3, 0.7, { x: p.x + 1.1, y, z: p.z }, 8)
    else if (what < 0.84) b.cylinder(0x8d9196, 0.26, 0.9, { ...p, y }, 8).cylinder(0x6b6e75, 0.38, 0.12, { ...p, y: y + 0.9 }, 8)
  }
}
/** Tall windows between white columns, along a wall that faces north or south. */
function windows(b: Batch, g: Batch, x: number, z: number, w: number, y: number, h: number) {
  g.box(WINDOW, w, h, 0.12, { x, y, z })
  const n = Math.round(w / 1.9)
  for (let i = 0; i <= n; i++) b.box(CREAM, 0.16, h, 0.24, { x: x - w / 2 + i * w / n, y, z })
}

type Style = 'vaults' | 'saw' | 'tents' | 'spine'
/** A terminal from x0 to x1 and z0 to z1, with its door on the south side and its number on the roof. */
function terminal(kit: Kit, labels: Label[], i: number, x0: number, x1: number, z0: number, z1: number, style: Style) {
  const { name, colour, door } = TERMINALS[i], w = x1 - x0 - 1.6, north = z0 + 1.4, south = z1 - 3.1, d = south - north, x = (x0 + x1) / 2, z = (north + south) / 2, H = 4.6, n = name.slice(-1)
  const b = kit.solid.put({ x, z }, 0, Y), c = kit.clean.put({ x, z }, 0, Y), g = kit.glass.put({ x, z }, 0, Y), dx = door.x - x
  b.box(WALL, w, H, d).box(shade(WALL, 0.86), w + 0.5, 0.5, d + 0.5, { y: H - 0.3 }).box(colour, w + 0.6, 0.34, d + 0.6, { y: H - 0.1 }).box(ROOF, w - 0.2, 0.3, d - 0.2, { y: H + 0.1 })
  for (const s of [-1, 1]) windows(b, g, 0, s * d / 2, w - 1.4, 0.7, 2.9)
  const top = H + 0.4
  if (style === 'vaults') { // a row of arches
    const k = Math.round(w / 6.4), a = w / k
    for (let j = 0; j < k; j++) {
      const u = -w / 2 + a * (j + 0.5)
      b.cylinder(j % 2 ? 0xc9ccce : 0xbcc0c4, a / 2, d + 0.9, { x: u, y: H, z: -d / 2 - 0.45, rx: Math.PI / 2, sz: 0.55 }, 14)
      for (let v = -d / 2 + 1.4; v < d / 2; v += 2.6) b.cylinder(shade(0xc9ccce, 0.82), a / 2 + 0.03, 0.14, { x: u, y: H, z: v, rx: Math.PI / 2, sz: 0.555 }, 14)
      g.box(0x86b1bf, 1, 0.12, d - 2.6, { x: u, y: H + a * 0.275 - 0.05 })
    }
  } else if (style === 'saw') {
    const k = Math.round(w / 5.4), a = w / k
    for (let j = 0; j < k; j++) {
      const u = -w / 2 + a * (j + 0.5), pitch = Math.atan2(1.7, a / 2)
      b.gable(j % 2 ? 0xb9a58c : 0xc4b197, WALL, d + 0.4, 1.7, a, { x: u, y: top - 0.1, ry: Math.PI / 2 })
      for (let v = -d / 2 + 1; v < d / 2 - 0.4; v += 2.05) g.box(0x86b1bf, a * 0.44, 0.06, 1.5, { x: u - a / 4, y: top + 0.78, z: v + 0.4, rz: pitch })
    }
  } else if (style === 'tents') { // white canvas peaks
    const k = Math.round(w / 6.6), a = w / k
    b.box(shade(ROOF, 0.8), w - 0.4, 0.1, d - 0.4, { y: top - 0.05 })
    for (let j = 0; j < k; j++) for (const v of [-d / 4, d / 4]) {
      const p = { x: -w / 2 + a * (j + 0.5), y: top, z: v }
      b.taper(0xf4f0e6, a - 0.15, 0.5, d / 2 - 0.15, a * 0.62, d * 0.3, p).taper(0xe9e4d8, a * 0.62, 0.8, d * 0.3, a * 0.2, d * 0.1, { ...p, y: top + 0.5 }).taper(0xfaf7f0, a * 0.2, 0.8, d * 0.1, 0.3, 0.3, { ...p, y: top + 1.3 }).cylinder(colour, 0.2, 0.5, { ...p, y: top + 2 }, 6)
    }
  } else { // a long glass spine with flat roofs either side
    const f = 0x9b9c9e
    b.box(f, w - 1, 0.1, d - 1, { y: top - 0.05 })
    for (const s of [-1, 1]) clutter(b, g, kit, 0, s * d * 0.33, w - 3, d * 0.28, top + 0.04, f)
    b.cylinder(CREAM, 2.5, w - 3, { x: -w / 2 + 1.5, y: top - 0.2, rz: -Math.PI / 2, sx: 0.62 }, 12)
    for (let u = -w / 2 + 3; u < w / 2 - 3; u += 2.6) g.cylinder(0x86b1bf, 2.55, 1.9, { x: u, y: top - 0.2, rz: -Math.PI / 2, sx: 0.62 }, 12)
  }
  // Its number, on a plate above everything else.
  const plate = style === 'tents' ? top + 2.1 : style === 'saw' ? top + 1.9 : top + 1.75
  c.cylinder(shade(colour, 0.7), 4.05, plate, {}, 24).cylinder(0xffffff, 3.9, 0.12, { y: plate }, 24).cylinder(colour, 3.5, 0.18, { y: plate }, 24)
  labels.push([n, '#ffffff', 4.6, x, z + 0.1, 0, Y + plate + 0.26])
  // The door, and a canopy that leaves room to see what has been delivered.
  const f = d / 2
  c.box(colour, 7.4, 3.9, 0.5, { x: dx, z: f + 0.1 }).box(colour, 8, 0.24, 1.7, { x: dx, y: 3.7, z: f + 0.85 }).box(shade(colour, 0.75), 8, 0.4, 0.14, { x: dx, y: 3.4, z: f + 1.64 })
  g.box(0xa9d0d8, 5.4, 2.7, 0.2, { x: dx, y: 0.2, z: f + 0.32 })
  b.box(DARK, 0.12, 2.7, 0.3, { x: dx, y: 0.2, z: f + 0.32 }).box(shade(colour, 0.85), 6, 0.04, 2.5, { x: dx, z: f + 1.75 })
  labels.push([`TERMINAL ${n}`, '#ffffff', 6.6, door.x, z + f + 1.1, 0, Y + 3.97])
  for (const s of [-1, 1]) for (let j = 0; j < 3; j++) { const p = { x: dx + s * (5.2 + j * 1.6), z: f + 1.8 }; if (Math.abs(p.x) < w / 2 - 0.5) b.box(0x8b8075, 1.2, 0.5, 0.7, p).box([0x7d9050, 0x93a35c, 0x6d8448][j], 1, 0.7, 0.5, p) } // planters
}

/** Terminal 3, in the middle of the apron. */
function satellite({ solid, clean, glass }: Kit, labels: Label[]) {
  const { colour, door } = TERMINALS[2], b = solid.put(SATELLITE), c = clean.put(SATELLITE), g = glass.put(SATELLITE), n = 24
  b.cylinder(shade(WALL, 0.8), 9, 0.7, {}, n).cylinder(WALL, 8.5, 4.5, {}, n); g.cylinder(WINDOW, 8.56, 2.5, { y: 1 }, n)
  for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2; b.box(CREAM, 0.2, 2.6, 0.3, { x: Math.sin(a) * 8.55, y: 1, z: Math.cos(a) * 8.55, ry: a }) }
  b.cylinder(colour, 9.1, 0.5, { y: 4.2 }, n).cylinder(0xc3c6ca, 8.9, 1.1, { y: 4.7 }, n, 5.4).cylinder(shade(0xc3c6ca, 0.9), 5.4, 0.3, { y: 5.8 }, n)
  for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * Math.PI * 2; g.box(0x86b1bf, 1, 0.1, 2.3, { x: Math.sin(a) * 7.1, y: 5.3, z: Math.cos(a) * 7.1, ry: a, rx: 0.3 }) }
  c.cylinder(shade(colour, 0.7), 4.05, 0.9, { y: 5.8 }, n).cylinder(0xffffff, 3.9, 0.12, { y: 6.7 }, n).cylinder(colour, 3.5, 0.18, { y: 6.7 }, n)
  labels.push(['3', '#ffffff', 4.6, SATELLITE.x, SATELLITE.z + 0.1, 0, 6.96])
  const z = door.z - SATELLITE.z - 0.9
  c.box(colour, 6.4, 3.5, 0.6, { z: z - 0.25 }).box(colour, 7, 0.24, 1.2, { y: 3.4, z }); g.box(0xa9d0d8, 4.6, 2.6, 0.2, { y: 0.2, z: z + 0.1 })
  b.box(DARK, 0.12, 2.6, 0.3, { y: 0.2, z: z + 0.1 }).box(shade(colour, 0.85), 5.4, 0.04, 1.7, { z: z + 0.95 })
  labels.push(['TERMINAL 3', '#ffffff', 5.8, door.x, door.z - 0.88, 0, 3.67])
}

/** Four barrel roofs, with the noses of the small planes looking out. */
function hangars({ solid, ground, glass }: Kit, labels: Label[]) {
  const { width: w, back, front } = HANGAR, lip = front - 1.3, d = lip - back, H = 3.3, z = (back + lip) / 2
  HANGARS.forEach(({ x }, i) => {
    const b = solid.put({ x, z }), roof = i % 2 ? 0x8b97a3 : 0x97a2ac, c = PLANES[i]
    ground.at(x, z).quad(0x5c5a5e, w, front - back, 0, (front - lip) / 2, 0.02)
    b.box(0x767d86, w, H + 1, 0.3, { z: -d / 2 + 0.15 })
    for (const s of [-1, 1]) b.box(0x7d848d, 0.3, H, front - back, { x: s * (w / 2 - 0.15), z: (front - lip) / 2 })
    b.cylinder(roof, w / 2, d, { y: H, z: -d / 2, rx: Math.PI / 2, sz: 0.36 }, 18)
    for (let v = -d / 2 + 0.05; v <= d / 2 - 0.1; v += 1.42) b.cylinder(shade(roof, 0.86), w / 2 + 0.03, 0.12, { y: H, z: v, rx: Math.PI / 2, sz: 0.364 }, 18)
    b.cylinder(c, w / 2 + 0.06, 0.5, { y: H, z: d / 2 - 0.4, rx: Math.PI / 2, sz: 0.37 }, 18)
    b.box(0x3a3d45, w - 0.7, 0.05, d, { y: 0.03 })
    glass.put({ x, z }).box(0xffe7b0, 4.2, 0.1, 0.3, { y: H - 0.2, z: d / 2 - 0.7 })
    labels.push(['ABCD'[i], '#ffffff', 2.6, x, z - 0.2, 0, H + 2.22])
  })
}

/** A tower with a glass room on top. */
function tower({ solid, glass }: Kit, x: number, z: number) {
  const b = solid.put({ x, z }, 0, Y), g = glass.put({ x, z }, 0, Y)
  b.box(PAVING, 9.4, 0.1, 9.4).box(WALL, 7.6, 3, 7.6).box(shade(ROOF, 0.85), 7.2, 0.2, 7.2, { y: 3 }).taper(shade(WALL, 1.02), 4, 9, 4, 3.2, 3.2, { y: 3 })
  for (let i = 0; i < 4; i++) g.box(WINDOW, 0.8, 1.2, 0.2, { y: 4 + i * 1.9, z: 1.92 - i * 0.08 })
  b.cylinder(shade(WALL, 0.85), 2.4, 0.9, { y: 11.6 }, 8, 3.7).cylinder(0x2b4a7d, 3.8, 0.3, { y: 12.5 }, 8); g.cylinder(0x7fb0bf, 3.2, 1.7, { y: 12.8 }, 8, 3.7)
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; b.box(CREAM, 0.16, 1.8, 0.16, { x: Math.sin(a) * 3.4, y: 12.8, z: Math.cos(a) * 3.4, ry: a, rx: 0.2 }) }
  b.cylinder(CREAM, 4.1, 0.35, { y: 14.5 }, 8).cylinder(0x2b4a7d, 3, 0.1, { y: 14.85 }, 8).cylinder(STEEL, 0.1, 2.4, { x: 1.2, y: 14.9 }, 6).box(STEEL, 2.6, 0.5, 0.16, { x: -0.6, y: 15.5, ry: 0.5 }).cylinder(STEEL, 0.18, 0.7, { x: -0.6, y: 14.9 }, 6)
}
function hotel(kit: Kit, labels: Label[], x: number, z: number) {
  const { solid, glass } = kit, b = solid.put({ x, z }, 0, Y), g = glass.put({ x, z }, 0, Y), wall = 0xd9b48c, H = 7
  b.box(wall, 18, H, 7.4, { z: -4.6 }).box(wall, 7.4, H, 9, { x: -5.3, z: 3 }).box(shade(wall, 0.7), 18.4, 0.4, 7.8, { y: H, z: -4.6 }).box(shade(wall, 0.7), 7.8, 0.4, 9.2, { x: -5.3, y: H, z: 3.1 })
  b.box(0x8b8378, 17.6, 0.1, 7, { y: H + 0.36, z: -4.6 }).box(0x8b8378, 7, 0.1, 9, { x: -5.3, y: H + 0.36, z: 3 })
  for (let y = 1; y < H - 1; y += 1.9) { for (let u = 0; u < 4; u++) g.box(WINDOW, 1.4, 1.1, 0.12, { x: 0.2 + u * 2.4, y, z: -0.88 }); for (const u of [-7.4, -5.3, -3.2]) g.box(WINDOW, 1.3, 1.1, 0.12, { x: u, y, z: 7.52 }) }
  b.box(CREAM, 5.6, 0.2, 3.6, { x: 4.6, y: H + 0.42, z: -4.6 }).box(0x6cc3d4, 4.8, 0.1, 2.8, { x: 4.6, y: H + 0.57, z: -4.6 }) // a pool on the roof
  for (let i = 0; i < 4; i++) b.box(i % 2 ? 0x3f8f86 : CREAM, 0.7, 0.2, 1.6, { x: -0.6 - i * 1.1, y: H + 0.46, z: -4 }).cylinder(i % 2 ? 0xe5772e : CREAM, 0.8, 0.12, { x: -0.6 - i * 1.1, y: H + 1.7, z: -5.6 }, 8)
  b.box(0x9b8f7f, 10.4, 0.05, 8.6, { x: 3.7, z: 4.4 })
  labels.push(['HOTEL', '#fff6e4', 5.6, x - 5.3, z + 3.6, Math.PI / 2, Y + H + 0.52])
  for (let i = 0; i < 3; i++) car(kit, x + 1.4 + i * 2.7, z + 4.6, Math.PI, Y, i)
  for (const u of [0, 8]) tree(kit, x + u, z + 8.2, 1)
}
const PAINTS = [0x5b86c4, 0xe7e2d8, 0x5f8f6a, 0x8f949c, 0xc98a3c, 0x6d5f96, 0x3f8f86, 0xd9cdb4]
function car({ solid, glass }: Kit, x: number, z: number, ry: number, y: number, i: number) {
  const b = solid.put({ x, z }, ry, y), c = PAINTS[i % PAINTS.length]
  b.taper(c, 1.8, 0.7, 3.7, 1.7, 3.5, { y: 0.3 }).taper(c, 1.35, 0.12, 1.4, 1.2, 1.1, { y: 1.5, z: -0.2 }); glass.put({ x, z }, ry, y).taper(GLASS, 1.6, 0.52, 2.2, 1.3, 1.4, { y: 1, z: -0.2 })
  for (const s of [-1, 1]) for (const v of [-1.2, 1.2]) b.box(DARK, 0.3, 0.6, 0.6, { x: s * 0.8, z: v })
}
/** Three floors of parked cars, with only the top one on show. */
function carPark(kit: Kit, labels: Label[], x: number, z: number) {
  const { solid, rand } = kit, b = solid.put({ x, z }, 0, Y), w = 27, d = 16.6, H = 4.4
  for (let y = 0; y <= H; y += 2.2) { b.box(0x8f8e92, w, 0.4, d, { y }); if (y) b.box(0xb9b6b0, w + 0.2, 0.75, 0.24, { y: y + 0.2, z: d / 2 }).box(0xb9b6b0, w + 0.2, 0.75, 0.24, { y: y + 0.2, z: -d / 2 }).box(0xb9b6b0, 0.24, 0.75, d, { x: w / 2, y: y + 0.2 }).box(0xb9b6b0, 0.24, 0.75, d, { x: -w / 2, y: y + 0.2 }) }
  b.box(0x3c3d45, w - 0.6, H, d - 0.8)
  for (let u = -w / 2 + 1; u < w / 2; u += 3) b.box(0xa9a6a2, 0.5, H, 0.5, { x: u, z: d / 2 - 0.3 })
  b.box(0x6d6e76, w - 0.5, 0.06, d - 0.5, { y: H + 0.38 })
  for (const s of [-1, 1]) for (let i = 0; i <= 8; i++) b.box(0xd8d2c4, 0.12, 0.03, 4.4, { x: -w / 2 + 3 + i * 2.7, y: H + 0.44, z: s * 5.8 })
  b.box(0xd8d2c4, 3.4, 0.03, 0.2, { x: -5, y: H + 0.44 }).box(0xd8d2c4, 3.4, 0.03, 0.2, { x: 5, y: H + 0.44 })
  labels.push(['P', '#fff6e4', 2.4, x, z, 0, Y + H + 0.5])
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) if (rand() < 0.72) car(kit, x - w / 2 + 4.35 + i * 2.7, z + s * 5.9, s > 0 ? Math.PI : 0, Y + H + 0.42, Math.floor(rand() * 8))
}
/** Airport fire engines are lime green, which suits: only the truck is red. */
function fireStation(kit: Kit, labels: Label[], x: number, z: number) {
  const { solid, glass } = kit, b = solid.put({ x, z }, 0, Y), g = glass.put({ x, z }, 0, Y), H = 4.2, brick = 0xb0765a, f = 3.6
  b.box(brick, 17.6, H, 11, { z: -3.4 }).box(CREAM, 18, 0.5, 11.4, { y: H - 0.2, z: -3.4 }).box(0x8a8379, 17.2, 0.1, 10.6, { y: H + 0.3, z: -3.4 })
  clutter(b, g, kit, -4, -4.6, 8, 6, H + 0.36, 0x8a8379)
  b.box(brick, 3.6, 7.2, 3.6, { x: 6.4, z: -6 }).taper(0x5d6472, 4.2, 1.5, 4.2, 0.4, 0.4, { x: 6.4, y: 7.2, z: -6 })
  for (const u of [-5.4, 0, 5.4]) b.box(0x54606c, 4.4, 3.2, 0.2, { x: u, z: 2.05 })
  b.box(0x7c7a7c, 17.6, 0.04, 6, { z: 5.2 })
  for (const u of [-5.4, 5.4]) {
    b.box(0xa7cf3a, 2.5, 1.7, 5.8, { x: u, y: 0.5, z: f + 0.9 }).box(CREAM, 2.52, 0.3, 5.82, { x: u, y: 1.1, z: f + 0.9 }).box(shade(0xa7cf3a, 0.85), 2.2, 0.3, 3.4, { x: u, y: 2.2, z: f - 0.2 }).cylinder(STEEL, 0.2, 2.4, { x: u, y: 2.7, z: f + 0.2, rx: Math.PI / 2 - 0.15 }, 8).box(0x3b86d8, 1.6, 0.2, 0.3, { x: u, y: 2.2, z: f + 2.6 })
    g.box(GLASS, 2.3, 0.8, 0.1, { x: u, y: 1.4, z: f + 3.82 }).box(GLASS, 2, 0.1, 0.8, { x: u, y: 2.18, z: f + 3.2 })
    for (const s of [-1, 1]) for (const v of [-1, 2.6]) b.cylinder(DARK, 0.55, 0.4, { x: u + s * 1.2 - 0.2, y: 0.55, z: f + v, rz: -Math.PI / 2 }, 10)
  }
  labels.push(['FIRE', '#fff6e4', 4.6, x - 2.6, z + 0.6, 0, Y + H + 0.42])
}
/** The kitchens that fill the catering lorries, and the control room. */
function kitchens(kit: Kit, labels: Label[], x: number, z: number) {
  const b = kit.solid.put({ x, z }, 0, Y), g = kit.glass.put({ x, z }, 0, Y), H = 4.2, wall = 0xcfd3d2, felt = 0x86888c
  b.box(wall, 28, H, 9.6, { z: -3.6 }).box(wall, 13, 3, 6.4, { x: -7.5, z: 4.4 }).box(shade(wall, 0.8), 28.4, 0.4, 10, { y: H - 0.1, z: -3.6 }).box(felt, 27.6, 0.1, 9.2, { y: H + 0.3, z: -3.6 }).box(shade(wall, 0.8), 13.4, 0.4, 6.8, { x: -7.5, y: 2.9, z: 4.4 }).box(shade(felt, 1.1), 12.6, 0.1, 6, { x: -7.5, y: 3.3, z: 4.4 })
  windows(b, g, 0, -8.4, 26, 1.2, 2); clutter(b, g, kit, 0, -3.6, 25, 8, H + 0.36, felt)
  for (let i = 0; i < 3; i++) b.box(0x4f5a66, 3, 2.6, 0.2, { x: 1.6 + i * 4.1, z: 1.26 }).box(0x8a6fae, 3.3, 0.2, 1.4, { x: 1.6 + i * 4.1, y: 2.8, z: 1.9 })
  b.box(0x8b8a8c, 13.6, 0.04, 6.6, { x: 6.8, z: 4.6 })
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) b.box(shade(0xa9b2b8, 0.9 + (i + j) * 0.07), 0.9, 1.5, 1.1, { x: 9 + i * 1.2, z: 5 + j * 1.6 })
  labels.push(['KITCHENS', '#fff6e4', 9, x - 7.5, z + 4.5, 0, Y + 3.42])
}

export function tree({ solid, leaves, rand }: Kit, x: number, z: number, r = 1.6 + rand() * 0.9) {
  solid.at(x, z).cylinder(0x6b5140, 0.18, r * 1.3, {}, 6)
  const b = leaves.at(x, z), light = 0.74 + rand() * 0.16
  b.blob(shade(0xffffff, light * 0.66), r, { y: r * 1.5, sy: 0.75, ry: rand() * 6 })
  for (let i = 0, a = rand() * 6; i < 5; i++, a += 1.26 + rand() * 0.3) { // clumps round the crown, lighter towards the top
    const q = r * (0.42 + rand() * 0.16), high = rand()
    b.blob(shade(0xffffff, light * (0.8 + high * 0.24)), q, { x: Math.cos(a) * r * 0.62, y: r * (1.75 + high * 0.35), z: Math.sin(a) * r * 0.62, sy: 0.85, ry: rand() * 6, rx: rand() })
  }
  b.blob(shade(0xffffff, light * 1.12), r * 0.5, { x: -r * 0.1, y: r * 2.2, z: -r * 0.1, sy: 0.8, ry: rand() * 6 })
}

/** Odds and ends left about the aprons, each pointing along its own +z. */
function parked({ solid, glass, rand, pick }: Kit) {
  for (const p of PARKED) {
    const b = solid.put(p, p.yaw)
    if (p.kind === 'jet') jet(solid, glass, p)
    else if (p.kind === 'helicopter') helicopter(solid, glass, p)
    else if (p.kind === 'stairs') {
      for (let i = 0; i < 8; i++) b.box(i % 2 ? 0xdfe3e4 : 0xc5cbce, 1.5, 0.3 + i * 0.3, 0.42, { z: -1.6 + i * 0.4 })
      for (const s of [-1, 1]) b.box(0x178a93, 0.12, 0.12, 3.6, { x: s * 0.82, y: 1.9, z: 0, rx: -0.62 }).cylinder(DARK, 0.3, 0.3, { x: s * 0.9 - 0.15, y: 0.3, z: 1, rz: -Math.PI / 2 }, 9)
      b.box(0xdfe3e4, 1.8, 0.16, 1, { y: 2.7, z: 1.9 })
    } else if (p.kind === 'containers') for (const [k, z] of [[0, -1.55], [1, 1.55]]) {
      const c = [0x5b86c4, 0xc9ccd2, 0x6f9a6a, 0xd9b48c][(k + Math.round(p.x)) % 4]
      b.box(c, 2.9, 2.3, 2.8, { z, y: 0.12 }).box(shade(c, 0.75), 2.7, 0.05, 2.6, { z, y: 2.42 }).box(shade(c, 1.15), 2.94, 0.18, 2.84, { z, y: 1.2 })
      for (let i = -2; i <= 2; i++) b.box(shade(c, 0.9), 0.1, 0.05, 2.6, { x: i * 0.55, y: 2.46, z })
    } else if (p.kind === 'carts') for (const z of [-2, 0, 2]) {
      b.box(STEEL, 1.7, 0.14, 1.75, { y: 0.5, z }).box(DARK, 0.08, 0.08, 0.6, { y: 0.45, z: z + 1.05 }).box(0x7d848d, 1.7, 1.2, 0.08, { y: 0.6, z: z - 0.84 }).box(0x5b86c4, 1.75, 0.08, 1.8, { y: 1.85, z }).box(0x7d848d, 1.7, 1.2, 0.08, { y: 0.6, z: z + 0.84 })
      for (const s of [-1, 1]) b.cylinder(DARK, 0.25, 0.2, { x: s * 0.75 - 0.1, y: 0.25, z, rz: -Math.PI / 2 }, 8)
    } else if (p.kind === 'pallets') for (let i = 0; i < 4; i++) {
      const u = i % 2 ? 0.75 : -0.75, v = i < 2 ? -0.8 : 0.8, h = 0.5 + rand() * 1
      b.box(0x9a774f, 1.35, 0.2, 1.4, { x: u, z: v }).box(pick([0xb98a57, 0xc7ccd1, 0x7f9fb8]), 1.15, h, 1.2, { x: u, y: 0.2, z: v, ry: rand() * 0.2 }).box(0x6d7480, 0.08, h + 0.02, 1.24, { x: u, y: 0.2, z: v })
    } else b.box(0xe9e4d8, 1.7, 0.8, 2.3, { y: 0.35 }).box(0x178a93, 1.72, 0.2, 2.32, { y: 0.6 }).box(DARK, 1.2, 0.35, 0.6, { y: 1.1, z: -0.5 }).box(0xdfe3e4, 1.5, 0.1, 1.4, { y: 2, z: -0.3 }).box(DARK, 0.08, 0.9, 0.08, { x: 0.6, y: 1.1, z: 0.3 }).box(DARK, 0.08, 0.9, 0.08, { x: -0.6, y: 1.1, z: 0.3 }) // a tug
  }
}

/** Everything built, and the names to paint on it. */
export function buildings(kit: Kit): Label[] {
  const labels: Label[] = []
  terminal(kit, labels, 0, 15, 55, 105, 125, 'vaults')
  terminal(kit, labels, 1, 65, 115, 105, 125, 'saw')
  terminal(kit, labels, 4, 85, 125, 135, 155, 'tents')
  terminal(kit, labels, 3, 175, 255, 135, 155, 'spine')
  satellite(kit, labels); hangars(kit, labels)
  tower(kit, 260, 70); hotel(kit, labels, 65, 145); carPark(kit, labels, 30, 145); fireStation(kit, labels, 145, 145); kitchens(kit, labels, 140, 115)
  parked(kit)
  return labels
}
