import { apart } from '../game/Vehicle'
import type { Ground, Post, Surface, Wall } from '../game/Vehicle'

/**
 * One character per 10 m tile, north up: `=` runway, `-` taxiway, `a` apron, `.` service road, `,` grass, `#` building,
 * `x` outside the fence. The big planes, the hangars and the round terminal stand on open tiles: see WALLS.
 */
export const MAP = [
  'xxxxxxxxxxxxxxxxxxxxxxxxxxxx',
  'x==========================x',
  'x==========================x',
  'x--,,,,,,,,,,--,,,,,,,,,--,x',
  'x--------------------------x',
  'x--------------------------x',
  'x.aaaaaaaaaaaaaaaaaaaaaa--,x',
  'x.aaaaaaaaaaaaaaaaaaaaaa--#x',
  'x.aaaaaaaaaaaaaaaaaaaaaa--,x',
  'x.aaaaaaaaaaaaaaaaaaaaaa--,x',
  'x.......................--,x',
  'x.####.#####.###.aaaaaaa--,x',
  'x.####.#####.###.---------,x',
  'x................----------x',
  'x.###.##.####.##.,########.x',
  'x.###.##.####.##.,########.x',
  'x..........................x',
  'xxxxxxxxxxxxxxxxxxxxxxxxxxxx',
]
export const TILE = 10
export const KERB = 3.5 // half the width of a carriageway (m); beyond it is pavement, on sides with a building or the fence
export const LANE = 1.75 // middle of the left-hand lane, from the centre line (m)
export const KERB_HEIGHT = 0.1
export const COLS = MAP[0].length, ROWS = MAP.length
export type Tile = readonly [col: number, row: number]
export interface Point { x: number; z: number }
export interface Pose extends Point { yaw: number }
/** East, south, west, north: turning right adds one. */
export const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const

export const at = (col: number, row: number) => MAP[row]?.[col] ?? 'x'
export const open = (col: number, row: number) => !'#x'.includes(at(col, row))
export const centre = ([col, row]: Tile): Point => ({ x: col * TILE, z: row * TILE })
export const tileAt = (x: number, z: number): Tile => [Math.round(x / TILE), Math.round(z / TILE)]
export const headingOf = (d: number) => Math.atan2(DIRS[d][0], DIRS[d][1])
/** Nearest compass direction to a heading (atan2(x, z)). */
export const dirOf = (yaw: number) => DIRS.reduce((best, [x, z], d) =>
  x * Math.sin(yaw) + z * Math.cos(yaw) > DIRS[best][0] * Math.sin(yaw) + DIRS[best][1] * Math.cos(yaw) ? d : best, 0)
export const tiles: Tile[] = MAP.flatMap((row, r) => [...row].flatMap((_, c) => open(c, r) ? [[c, r] as Tile] : []))

// Where things are.
export const START: Pose = { x: 120, z: 90, yaw: -Math.PI / 2 }
export const BAY = 4.6 // radius of a painted bay (m)
/** The airliner, nose to the west, and the conveyor into its hold: from `foot` on the ground up to `door`. */
export const AIRLINER = { x: 62, z: 71, bay: { x: 70, z: 90 }, foot: { x: 70, z: 84 }, door: { x: 70, z: 73.6 }, high: 2.3 }
/** The freighter, nose to the east, with its ramp down behind it. */
export const FREIGHTER = { x: 200, z: 70, bay: { x: 170, z: 70 }, ramp: { x: 179, z: 70 }, high: 1.5 }
export interface Terminal { name: string; colour: number; bay: Point; door: Point }
/** Each has the colour of the labels on its packages. */
export const TERMINALS: Terminal[] = [
  { name: 'Terminal 1', colour: 0x2f7fc1, bay: { x: 40, z: 130 }, door: { x: 40, z: 124.2 } },
  { name: 'Terminal 2', colour: 0x3f9a4f, bay: { x: 90, z: 130 }, door: { x: 90, z: 124.2 } },
  { name: 'Terminal 3', colour: 0x8a56b8, bay: { x: 130, z: 80 }, door: { x: 130, z: 73.6 } },
  { name: 'Terminal 4', colour: 0xe5772e, bay: { x: 220, z: 160 }, door: { x: 220, z: 154.2 } },
  { name: 'Terminal 5', colour: 0x1f9e96, bay: { x: 110, z: 160 }, door: { x: 110, z: 154.2 } },
]
/** The round one, Terminal 3. */
export const SATELLITE = { x: 130, z: 64, r: 9.4 }
export const HANGAR = { width: 12, back: 105.6, front: 112.5 }
/** The small planes at home, nose to the south, each with the spot to stop at to hitch up. */
export const HANGARS = [182, 194, 206, 218].map(x => ({ x, z: 110.2, ring: { x, z: 120 } }))
/** Where to leave a plane, and the way it then takes off (+1 east, -1 west). They use the clear side of the runway. */
export const RUNWAYS = [{ x: 240, z: 20, way: -1 }, { x: 30, z: 20, way: 1 }]
export const TAKE_OFF = 8.5 // z of the line they run along

/** Things parked about the place: solid, and drawn by Scenery.ts. `w` runs along x and `d` along z before turning. */
export type ParkedKind = 'containers' | 'stairs' | 'carts' | 'helicopter' | 'pallets' | 'tractor' | 'jet'
export const PARKED: { kind: ParkedKind; x: number; z: number; yaw: number; length: number; r: number }[] = [
  { kind: 'stairs', x: 50.5, z: 76.6, yaw: Math.PI, length: 3, r: 1 },
  { kind: 'carts', x: 84, z: 84, yaw: 0.5, length: 6, r: 1 },
  { kind: 'jet', x: 92, z: 63, yaw: 2.6, length: 8, r: 1.2 },
  { kind: 'containers', x: 150, z: 60, yaw: 0, length: 6, r: 1.5 },
  { kind: 'containers', x: 152, z: 78, yaw: Math.PI / 2, length: 6, r: 1.5 },
  { kind: 'pallets', x: 180, z: 83, yaw: 0.3, length: 3, r: 1.3 },
  { kind: 'tractor', x: 27, z: 63, yaw: 2.2, length: 1.6, r: 1.1 },
  { kind: 'helicopter', x: 224, z: 66, yaw: 0.7, length: 5, r: 1.5 },
  { kind: 'carts', x: 24, z: 84, yaw: 1.75, length: 6, r: 1 },
]
const bar = (x0: number, z0: number, x1: number, z1: number, r: number): Wall => ({ x0, z0, x1, z1, r })
const box = (x0: number, z0: number, x1: number, z1: number) => [bar(x0, z0, x1, z0, 0.05), bar(x1, z0, x1, z1, 0.05), bar(x1, z1, x0, z1, 0.05), bar(x0, z1, x0, z0, 0.05)]

function edges(): Wall[] {
  const walls: Wall[] = [], h = TILE / 2
  // Runs of closed tiles along each side of an open row (or column) become one long wall.
  for (const [across, length, width] of [[false, COLS, ROWS], [true, ROWS, COLS]] as const) {
    const free = (i: number, j: number) => across ? open(j, i) : open(i, j)
    for (let j = 0; j < width; j++) for (const s of [-1, 1]) {
      let start = -1
      for (let i = 0; i <= length; i++) {
        const edge = i < length && free(i, j) && !free(i, j + s)
        if (edge && start < 0) start = i
        if (!edge && start >= 0) {
          const a = start * TILE - h, b = i * TILE - h, k = j * TILE + s * h
          walls.push(across ? bar(k, a, k, b, 0.05) : bar(a, k, b, k, 0.05))
          start = -1
        }
      }
    }
  }
  return walls
}
const { x: ax, z: az, foot, door } = AIRLINER, { x: fx, z: fz } = FREIGHTER
/** Every solid thing that never moves. */
export const WALLS: Wall[] = [
  ...edges(),
  // The airliner: body, swept wings, engines, tailplane and conveyor.
  bar(ax - 15.5, az, ax + 15, az, 2.3), ...[-1, 1].flatMap(s => [bar(ax - 4, az + s * 2, ax, az + s * 13.6, 1.5), bar(ax - 8, az + s * 7, ax - 3, az + s * 7, 1.1), bar(ax + 14.6, az, ax + 16, az + s * 5, 0.9)]),
  bar(foot.x, foot.z, door.x, door.z, 0.9),
  // The freighter: body, straight wings, tailplane and ramp.
  bar(fx - 11, fz, fx + 11, fz, 2.6), bar(fx + 1, fz - 12.6, fx + 1, fz + 12.6, 1.7), bar(fx - 13, fz - 5, fx - 13, fz + 5, 1), bar(fx - 17, fz, fx - 12, fz, 1.5),
  bar(SATELLITE.x, SATELLITE.z, SATELLITE.x, SATELLITE.z, SATELLITE.r),
  ...box(HANGARS[0].x - HANGAR.width / 2, HANGAR.back, HANGARS[3].x + HANGAR.width / 2, HANGAR.front),
  ...PARKED.map(({ x, z, yaw, length, r }) => { const k = length / 2 - r, u = Math.sin(yaw) * k, v = Math.cos(yaw) * k; return bar(x - u, z - v, x + u, z + v, r) }),
]
/** Room between a line and the nearest of some walls (m). */
export const room = (a: Point, b: Point, walls: Wall[] = WALLS) => walls.reduce((d, w) => Math.min(d, apart(a.x, a.z, b.x, b.z, w)), Infinity)

/** Room either side of the way from the middle of each tile to the middle of the next, in each direction. Negative if it is shut. */
const gaps = new Map(tiles.map(t => [t[1] * COLS + t[0], DIRS.map(([x, z]) => { const n: Tile = [t[0] + x, t[1] + z]; return open(...n) ? room(centre(t), centre(n)) : -1 })]))
const NARROW = 2.1 // the truck needs this much each side
/** Ways out of a tile for the truck. */
export const exits = (t: Tile) => (gaps.get(t[1] * COLS + t[0]) ?? []).flatMap((g, d) => g > NARROW ? [d] : [])
/** Tiles with room to stop, turn and be found in: where dropped things land. */
export const roomy = tiles.filter(t => room(centre(t), centre(t)) > 3.4 && exits(t).length > 1)

/** Best way from one tile to another without turning round. `dir` is the way the driver is facing. Keeps to the hard ground, and with a plane in tow to the wide open. `not`: a way it mustn't arrive. */
export function route(from: Tile, to: Tile, dir: number, tow = false, not = -1): [Tile, number][] | undefined {
  interface State { tile: Tile; dir: number; cost: number; last?: State }
  const key = (t: Tile, d: number) => (t[1] * COLS + t[0]) * 4 + d, best = new Map<number, number>([[key(from, dir), 0]]), edge: State[] = [{ tile: from, dir, cost: 0 }]
  while (edge.length) {
    let k = 0
    for (let i = 1; i < edge.length; i++) if (edge[i].cost < edge[k].cost) k = i
    const [s] = edge.splice(k, 1), { tile: t, dir: d } = s
    if (s.cost > best.get(key(t, d))!) continue
    if (t[0] === to[0] && t[1] === to[1] && d !== not) {
      const path: [Tile, number][] = []
      for (let q: State | undefined = s; q; q = q.last) path.unshift([q.tile, q.dir])
      return path
    }
    const gap = gaps.get(t[1] * COLS + t[0])
    for (const n of exits(t)) {
      if (n === (d + 2) % 4) continue
      const next: Tile = [t[0] + DIRS[n][0], t[1] + DIRS[n][1]], g = gap![n]
      const cost = s.cost + (at(...next) === ',' ? tow ? 4 : 2.5 : 1) + (n === d ? 0 : tow ? 1.5 : 0.4) + (tow ? g < 6 ? 12 : 0 : g < 3.6 ? 1.5 : 0)
      if (cost < (best.get(key(next, n)) ?? Infinity)) { best.set(key(next, n), cost); edge.push({ tile: next, dir: n, cost, last: s }) }
    }
  }
}

/** A smooth line through a list of [tile, direction entered], `off` metres left of the middle of the road. */
export function lane(path: [Tile, number][], off: number, loop = false): Point[] {
  const points: Point[] = [], last = path.length - 1
  path.forEach(([tile, into], i) => {
    const out = i < last ? path[i + 1][1] : loop ? path[0][1] : into, c = centre(tile)
    const [ix, iz] = DIRS[into], [ox, oz] = DIRS[out], h = TILE / 2
    // Left of a direction (x, z) is (z, -x).
    const a = { x: c.x - ix * h + iz * off, z: c.z - iz * h - ix * off }, b = { x: c.x + ox * h + oz * off, z: c.z + oz * h - ox * off }
    const m = into === out ? { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 } : { x: c.x + (iz + oz) * off, z: c.z - (ix + ox) * off }
    for (let k = 0; k < 6; k++) {
      const t = k / 6, u = 1 - t
      points.push({ x: u * u * a.x + 2 * u * t * m.x + t * t * b.x, z: u * u * a.z + 2 * u * t * m.z + t * t * b.z })
    }
    if (i === last && !loop) points.push(b)
  })
  return points
}

/** True on the flat, false on the pavement beside a service road. */
export function flatAt(x: number, z: number) {
  const [c, r] = tileAt(x, z)
  if (at(c, r) !== '.') return open(c, r)
  const dx = x - c * TILE, dz = z - r * TILE, ex = Math.abs(dx) > KERB ? Math.sign(dx) : 0, ez = Math.abs(dz) > KERB ? Math.sign(dz) : 0
  if (ex && ez) return open(c + ex, r) && open(c, r + ez) && open(c + ex, r + ez)
  return open(c + ex, r + ez)
}

export type Bill = 'lamp' | 'sign' | 'cone' | 'wing'
/** Something that gives way when it is hit. `facing`: the way a lamp's arm or a sign points. */
export interface Thing extends Post { kind: Exclude<Bill, 'wing'>; facing: number; text?: string }
const thing = (kind: Thing['kind'], x: number, z: number, facing = 0, text?: string): Thing => ({ kind, x, z, facing, text, r: kind === 'cone' ? 0.3 : kind === 'sign' ? 0.5 : 0.12, dx: 0, dz: 0, down: false, wobble: 0, soft: kind !== 'lamp' })
/** Beside every other stretch of road that has a building or the fence along it, half a metre behind the kerb. */
const lamps = () => tiles.filter(([c, r]) => at(c, r) === '.').flatMap(([c, r], i) => {
  const sides = DIRS.map((_, d) => d).filter(d => !open(c + DIRS[d][0], r + DIRS[d][1]))
  if (i % 2 || !sides.length || sides.length > 2 || sides.length === 2 && (sides[0] + sides[1]) % 2) return []
  const d = sides[(i / 2) % sides.length], [x, z] = DIRS[d]
  // Not where a truck has to swing in or out of a bay.
  return [AIRLINER.bay, ...TERMINALS.map(t => t.bay)].some((b, k) => Math.hypot(b.x - c * TILE, b.z - r * TILE) < (k ? 8 : 16)) ? [] : [thing('lamp', c * TILE + x * (KERB + 0.5), r * TILE + z * (KERB + 0.5), Math.atan2(-x, -z))]
})
const SIGNS: [number, number, string][] = [[27, 31.5, 'A'], [123, 31.5, 'B'], [147, 31.5, 'B'], [233, 31.5, 'C'], [257.5, 57, 'C'], [257.5, 92, 'C'], [72, 30, '09'], [198, 30, '27'], [167, 137.5, 'T4'], [257.5, 118, 'T4']]
const CONES: [number, number][] = [
  [67.4, 81.5], [72.6, 81.5], [72.6, 78.5], [42.4, 71], [45.5, 74.4], [45.5, 67.6], // round the airliner
  [178.5, 66.4], [178.5, 73.6], [181.5, 65.4], [181.5, 74.6], [201, 85.8], [201, 54.6], [214.6, 70], // and the freighter
  [145.5, 57.6], [145.5, 62.4], [218.6, 69.6], [218.4, 62.4],
  [176, 113.4], [188, 113.4], [200, 113.4], [212, 113.4], [224, 113.4], // between the hangars
  [23.6, 67.4], [30.6, 66.4], [31, 60.6], [99.5, 60], [99.5, 63.4],
]

/** The airport as the truck feels it. `movers` holds whatever is solid and moves: other vehicles and small planes. */
export class Airport implements Ground {
  readonly things: Thing[] = [...lamps(), ...SIGNS.map(([x, z, t]) => thing('sign', x, z, 0, t)), ...CONES.map(([x, z]) => thing('cone', x, z))]
  movers: Wall[] = []
  readonly walls: Wall[] = [...WALLS]
  private hard: Surface
  private grass: Surface
  constructor(snow = false) {
    if (snow) this.walls.push(bar(TREE.x, TREE.z, TREE.x, TREE.z, TREE.r))
    const grip = snow ? 0.75 : 1, drag = snow ? 1.15 : 1
    this.hard = { grip, drag }; this.grass = { grip: 0.75 * grip, drag: 9 * drag }
  }
  surfaceAt(x: number, z: number) { return at(...tileAt(x, z)) === ',' ? this.grass : this.hard }
  heightAt(x: number, z: number) { return flatAt(x, z) ? 0 : KERB_HEIGHT }
  postsNear(x: number, z: number) { return this.things.filter(p => !p.down && Math.abs(p.x - x) < 7 && Math.abs(p.z - z) < 7) }
  wallsNear(x: number, z: number, reach = 5) {
    const near = (w: Wall) => x > Math.min(w.x0, w.x1) - w.r - reach && x < Math.max(w.x0, w.x1) + w.r + reach && z > Math.min(w.z0, w.z1) - w.r - reach && z < Math.max(w.z0, w.z1) + w.r + reach
    return [...this.walls, ...this.movers].filter(near)
  }
  /** Middle of the closest roomy tile that is at least `min` metres away and passes the test. */
  clearNear(x: number, z: number, min = 0, ok: (p: Point) => boolean = () => true): Point {
    let best: Point = START, distance = Infinity
    for (const t of roomy) {
      const p = centre(t), d = Math.hypot(p.x - x, p.z - z)
      if (d >= min && d < distance && ok(p)) { best = p; distance = d }
    }
    return best
  }
}
/** The Christmas tree, on the apron between the two big planes. */
export const TREE = { x: 105, z: 75, r: 1.9 }
