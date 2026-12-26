import { CanvasTexture, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace } from 'three'
import type { Material, Object3D } from 'three'
import { pool, Things } from '../game/Effects'
import { DARK, STEEL } from '../models'
import { AIRLINER, at, centre, COLS, DIRS, FREIGHTER, HANGARS, KERB, KERB_HEIGHT, open, ROWS, TAKE_OFF, TERMINALS, TILE, tiles, TREE } from './Airport'
import type { Airport, Tile } from './Airport'
import { buildings, tree } from './Buildings'
import type { Kit } from './Buildings'
import { airliner, Belt, freighter } from './Planes'
import { Batch, flat, Grid, seeded, shade, snowy } from './Shapes'
import type { Colour } from './Shapes'

type XZ = [number, number]
const TARMAC = 0x4b4c57, RUNWAY = 0x44454f, TAXI = 0x62636b, CONCRETE = 0xaba79f, PAVING = 0xa39a90, KERBSTONE = 0xc4bbae, PAINT = 0xd8d2c4, GRASS = 0x87964f, HEDGE = 0x5f7440
/** Taxiway lines. Duller than the yellow that means "go here". */
const OCHRE = 0xb08a45
const OUT = 4 // tiles of countryside drawn round the edge

/** Everything that stands still. Colours are neutral: the shift's light sets the mood. */
export class Scenery {
  readonly root = new Group()
  readonly belt = new Belt()
  private leaves = snowy()
  private clean = flat()
  private names: MeshLambertMaterial[] = []
  private glow = 0
  private glass = new MeshLambertMaterial({ vertexColors: true })
  private bulbs = new MeshBasicMaterial({ vertexColors: true })
  private pools: InstancedMesh
  private things: Things

  constructor(airport: Airport, christmas: boolean) {
    const rand = seeded(4711), kit: Kit = { ground: new Grid(), solid: new Grid(), clean: new Grid(), leaves: new Grid(), glass: new Grid(), rand, pick: list => list[Math.floor(rand() * list.length)] }, { ground } = kit
    for (const t of tiles) ({ '.': road, ',': grass, '=': runway, '-': taxiway, a: apron } as Record<string, typeof road>)[at(...t)](ground, t, rand)
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (at(c, r) === '#') ground.at(c * TILE, r * TILE).quad(shade(PAVING, 0.9), TILE, TILE, 0, 0, KERB_HEIGHT)
    markings(ground)
    const labels = buildings(kit)
    airliner(kit.clean, kit.glass); freighter(kit.clean, kit.glass)
    fence(kit); countryside(kit)
    const { bulbs, pools } = lights()
    this.pools = pools; this.things = new Things(airport.things, sign)
    this.root.add(...ground.meshes(snowy(), false), ...kit.solid.meshes(snowy()), ...kit.clean.meshes(this.clean), ...kit.leaves.meshes(this.leaves), ...kit.glass.meshes(this.glass, false), ...bulbs.meshes(this.bulbs, false), pools, this.things.root, this.belt.mesh)
    if (christmas) this.root.add(christmasTree())
    void document.fonts.load('italic 900 100px Barlow').then(() => {
      const paint = '#d8d2c4', dull = '#b08a45', quarter = Math.PI / 2
      const names = [...labels.map(l => words(...l, 1)), words('AIR MAIL', '#f4ecd8', 8, FREIGHTER.x - 5.2, FREIGHTER.z, 0, 5.9, 1), words('TINY AIR', '#178a93', 11, AIRLINER.x - 5.6, AIRLINER.z, 0, 5.47, 1)]
      this.names = names.map(m => m.material); this.shine()
      this.root.add(...names,
        words('09', paint, 9, 24, 15, -quarter), words('27', paint, 9, 246, 15, quarter),
        words('MIND THE WINGS', dull, 15, 100, 48.5, 0), words('NO DAWDLING', dull, 12, 200, 48.5, 0), words('RUNWAY: LOOK UP', dull, 9, 135, 32.6, 0), words('LOOK UP', dull, 6, 245, 32.6, 0), words('LOOK UP', dull, 6, 15, 32.6, 0),
        words('SLOW', paint, 2.6, 8.3, 112, -quarter), words('SLOW', paint, 2.6, 121.7, 113, quarter), words('SLOW', paint, 2.6, 78.2, 147, -quarter), words('MIND THE LAMPPOST', paint, 9.4, 100, 101.9, 0), words('MIND THE LAMPPOST', paint, 9.4, 190, 161.9, 0),
        ...TERMINALS.map(({ colour, bay }, i) => words(`T${i + 1}`, '#' + new Color(colour).lerp(new Color(0xffffff), 0.35).getHexString(), 2.5, bay.x + 7, bay.z + 1.8, 0)),
        words('BAGS', paint, 3.2, AIRLINER.bay.x - 7.4, AIRLINER.bay.z, 0))
    })
  }
  /** leaves: tint for every tree. glow: how brightly everything is lit, 0 to 1. */
  mood(leaves: number, glow: number) {
    this.leaves.color.set(leaves).multiplyScalar(1 + glow * 1.2)
    this.glass.color.set(glow ? 0x6b5a48 : 0xffffff); this.glass.emissive.set(0xffb04a).multiplyScalar(glow)
    this.bulbs.color.setScalar(glow ? 1 : 0.8)
    this.pools.visible = glow > 0; (this.pools.material as MeshBasicMaterial).opacity = glow ** 2
    this.things.mood(glow); this.glow = glow; this.shine()
  }
  /** Names and the things they are on stand out after dark. */
  private shine() { this.clean.color.setRGB(1 + this.glow * 1.5, 1 + this.glow, 1 + this.glow * 0.5); for (const m of this.names) m.emissive.setScalar(this.glow * 0.75) }
  update(dt: number, belt: boolean) { this.things.update(dt); if (belt) this.belt.update(dt * 2.6) }
}

/** Painted lettering that lies flat, worn unless it is `fresh`. */
function words(text: string, colour: string, width: number, x: number, z: number, ry: number, y = 0.03, fresh = 0) {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')!, font = 'italic 900 150px Barlow, sans-serif'
  ctx.font = font
  canvas.width = Math.ceil(ctx.measureText(text).width) + 30; canvas.height = 150
  ctx.font = font; ctx.fillStyle = colour; ctx.textBaseline = 'middle'; ctx.fillText(text, 15, 80)
  ctx.globalCompositeOperation = 'destination-out'
  const rand = seeded(text.length * 97 + 5)
  if (!fresh) for (let i = 0; i < canvas.width / 5; i++) ctx.fillRect(rand() * canvas.width, rand() * 150, 3 + rand() * 16, 2 + rand() * 4)
  const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace; map.anisotropy = 4
  const m = new Mesh(new PlaneGeometry(width, width * canvas.height / canvas.width).rotateX(-Math.PI / 2), new MeshLambertMaterial({ map, emissive: 0x000000, emissiveMap: map, transparent: true, depthWrite: false, opacity: fresh ? 1 : 0.85 }))
  m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true
  return m
}
/** A taxiway sign, leaning back so that it can be read from above. */
function sign(text: string) {
  const b = new Batch(), root = new Group(), w = text.length > 1 ? 2.6 : 1.9
  for (const s of [-1, 1]) b.box(STEEL, 0.12, 0.7, 0.12, { x: s * w * 0.35, z: -0.2 })
  b.box(DARK, w, 0.16, 1.5, { y: 0.85, rx: 0.5 }).box(0xe9e4d8, w - 0.16, 0.02, 1.34, { y: 1.01, rx: 0.5, z: 0.09 }).box(DARK, w - 0.3, 0.02, 1.2, { y: 1.025, rx: 0.5, z: 0.1 })
  root.add(b.mesh())
  void document.fonts.load('italic 900 100px Barlow').then(() => { const t = words(text, '#fff6e4', text.length > 1 ? 1.75 : 0.95, 0, 0.12, 0, 1.06, 1); t.rotation.x = 0.5; root.add(t) })
  return root
}

/** Repairs, laid one way or the other, on any hard ground. */
function patches(b: Batch, colour: number, rand: () => number, n: number, along: boolean, deep = 0.18) {
  for (let i = 0; i < n; i++) {
    const l = 1.2 + rand() * 5.5, w = 0.5 + rand() * 2, x = (rand() - 0.5) * (TILE - (along ? l : w)), z = (rand() - 0.5) * (TILE - (along ? w : l))
    b.quad(shade(colour, 1 - deep + rand() * deep * 2), along ? l : w, along ? w : l, x, z, 0.003 + i * 0.0008)
  }
}
const tileOf = (g: Grid, t: Tile) => { const c = centre(t); return g.at(c.x, c.z) }
function grass(g: Grid, t: Tile, rand: () => number) {
  const b = tileOf(g, t)
  b.quad(shade(GRASS, 0.95 + rand() * 0.06), TILE, TILE, 0, 0)
  for (let i = 0; i < 2; i++) b.quad(shade(GRASS, 1.07), TILE, 2.5, 0, -3.75 + i * 5, 0.004) // mown stripes
  for (let i = 0; i < 9; i++) b.quad(shade(GRASS, 0.8 + rand() * 0.4), 0.5 + rand() * 1.2, 0.15 + rand() * 0.2, (rand() - 0.5) * 8.5, (rand() - 0.5) * 9.4, 0.007, rand() * 0.5)
  if (rand() < 0.5) for (let i = 0; i < 6; i++) b.disc([0xf0ead6, 0xe8d9a0][i % 2], 0.13, (rand() - 0.5) * 9, (rand() - 0.5) * 9, 0.01, 5)
}
function runway(g: Grid, t: Tile, rand: () => number) {
  const b = tileOf(g, t)
  b.quad(shade(RUNWAY, 0.98 + rand() * 0.04), TILE, TILE, 0, 0); patches(b, RUNWAY, rand, 6, true, 0.09)
  for (let i = 0; i < 5; i++) b.quad(shade(RUNWAY, 0.84), TILE, 0.05, 0, -5 + i * 2.5, 0.009) // grooves
}
function taxiway(g: Grid, t: Tile, rand: () => number) {
  const b = tileOf(g, t), along = open(t[0] - 1, t[1]) && open(t[0] + 1, t[1])
  b.quad(shade(TAXI, 0.98 + rand() * 0.04), TILE, TILE, 0, 0); patches(b, TAXI, rand, 6, along, 0.1)
  DIRS.forEach(([x, z], d) => { // a double line where the taxiway stops
    const n = at(t[0] + x, t[1] + z)
    if (n === ',' || n === '#' || n === 'x') for (const o of [4.35, 4.75]) b.quad(OCHRE, d % 2 ? TILE : 0.16, d % 2 ? 0.16 : TILE, x * o, z * o, 0.012)
  })
}
function apron(g: Grid, t: Tile, rand: () => number) {
  const b = tileOf(g, t)
  for (const u of [-2.5, 2.5]) for (const v of [-2.5, 2.5]) b.quad(shade(CONCRETE, 0.93 + rand() * 0.12), 5, 5, u, v)
  for (const o of [-5, 0]) b.quad(shade(CONCRETE, 0.76), 0.09, TILE, o, 0, 0.004).quad(shade(CONCRETE, 0.76), TILE, 0.09, 0, o, 0.004)
  if (rand() < 0.4) { const x = (rand() - 0.5) * 6, z = (rand() - 0.5) * 6, r = 0.4 + rand() * 0.9; b.disc(shade(CONCRETE, 0.8), r, x, z, 0.006, 9).disc(shade(CONCRETE, 0.7), r * 0.5, x + 0.2, z, 0.007, 8) } // oil
  if (rand() < 0.5) { const x = (rand() - 0.5) * 3, z = (rand() - 0.5) * 7; for (const o of [-0.9, 0.9]) b.quad(shade(CONCRETE, 0.85), 5 + rand() * 2, 0.22, x, z + o, 0.008, 0.06) } // tyres
}

/** Patched tarmac, kerbs, pavements and road markings for one tile of service road. */
function road(g: Grid, t: Tile, rand: () => number) {
  const b = tileOf(g, t), h = TILE / 2, side = (TILE - 2 * KERB) / 2, y = KERB_HEIGHT
  const beside = (d: number) => at(t[0] + DIRS[d][0], t[1] + DIRS[d][1]), all = [0, 1, 2, 3], ways = all.filter(d => beside(d) === '.'), shut = all.filter(d => !open(t[0] + DIRS[d][0], t[1] + DIRS[d][1]))
  const straight = ways.length === 2 && (ways[0] + ways[1]) % 2 === 0, eastWest = ways.includes(0) && ways.includes(2)
  b.quad(shade(TARMAC, 0.97 + rand() * 0.06), TILE, TILE, 0, 0); patches(b, TARMAC, rand, 9, eastWest)
  if (straight) for (const lane of [-2.55, -1.0, 1.0, 2.55]) for (let i = 0; i < 2; i++) { // old tyre streaks
    const l = 2 + rand() * 6, a = (rand() - 0.5) * (TILE - l), o = lane + (rand() - 0.5) * 0.3
    b.quad(shade(TARMAC, 0.72), eastWest ? l : 0.14, eastWest ? 0.14 : l, eastWest ? a : o, eastWest ? o : a, 0.011)
  }
  if (rand() < 0.3) { const x = (rand() - 0.5) * 4, z = (rand() - 0.5) * 4; b.disc(shade(TARMAC, 0.6), 0.48, x, z, 0.012).disc(shade(TARMAC, 1.25), 0.38, x, z, 0.0125).disc(shade(TARMAC, 0.75), 0.3, x, z, 0.013) }

  // Pavement along each closed side, a line along each open one, then each corner.
  for (const d of all) {
    const [dx, dz] = DIRS[d], across = dx !== 0, o = KERB + side / 2
    if (!shut.includes(d)) { if (beside(d) !== '.') b.quad(PAINT, across ? 0.2 : TILE, across ? TILE : 0.2, dx * 4.6, dz * 4.6, 0.014); continue }
    b.quad(shade(PAVING, 0.97 + rand() * 0.06), across ? side : 2 * KERB, across ? 2 * KERB : side, dx * o, dz * o, y)
    b.quad(KERBSTONE, across ? 0.22 : 2 * KERB, across ? 2 * KERB : 0.22, dx * (KERB + 0.11), dz * (KERB + 0.11), y + 0.004)
    for (let i = -3; i <= 3; i++) b.quad(shade(PAVING, 0.84), across ? side - 0.3 : 0.05, across ? 0.05 : side - 0.3, dx * (o + 0.13) + (across ? 0 : i), dz * (o + 0.13) + (across ? i : 0), y + 0.003)
    if (rand() < 0.4) b.quad(shade(TARMAC, 0.5), across ? 0.35 : 0.8, across ? 0.8 : 0.35, dx * (KERB - 0.22), dz * (KERB - 0.22), 0.014) // drain
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const ex = open(t[0] + sx, t[1]), ez = open(t[0], t[1] + sz), o = KERB + side / 2
    const arc = (cx: number, cz: number, r: number, from: number, to: number, n = 7): XZ[] => Array.from({ length: n + 1 }, (_, i) => { const a = from + (to - from) * i / n; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r] })
    if (ex && ez) {
      if (open(t[0] + sx, t[1] + sz)) continue
      const a = Math.atan2(-sz, -sx), edge = arc(sx * h, sz * h, side, a - Math.PI / 4, a + Math.PI / 4), inner = arc(sx * h, sz * h, side - 0.22, a + Math.PI / 4, a - Math.PI / 4)
      b.poly(KERBSTONE, [...edge, [sx * h, sz * h]], { y }).poly(PAVING, [...inner, [sx * h, sz * h]], { y: y + 0.004 })
      continue
    }
    b.quad(PAVING, side, side, sx * o, sz * o, y)
    if (ex || ez) b.quad(KERBSTONE, ex ? side : 0.22, ex ? 0.22 : side, ex ? sx * o : sx * (KERB + 0.11), ex ? sz * (KERB + 0.11) : sz * o, y + 0.004)
    else { // outside of a bend: round it off
      const r = 2.6, k = KERB - r, a = Math.atan2(sz, sx), edge = arc(sx * k, sz * k, r, a - Math.PI / 4, a + Math.PI / 4), outer = arc(sx * k, sz * k, r + 0.22, a + Math.PI / 4, a - Math.PI / 4)
      const far = KERB + 0.24, ends: XZ[] = [[sx * k, sz * far], [sx * far, sz * far], [sx * far, sz * k]] // wide enough to cover the straight kerbs
      b.poly(PAVING, [...edge, ...(sx === sz ? ends : ends.reverse())], { y: y + 0.006 }).poly(KERBSTONE, [...edge, ...outer], { y: y + 0.008 })
    }
  }

  const dash = (x: number, z: number, l: number, w: number, ew: boolean) => b.quad(shade(PAINT, 0.88 + rand() * 0.16), ew ? l : w, ew ? w : l, x, z, 0.016)
  if (straight) for (const o of [-2.5, 2.5]) dash(eastWest ? o : 0, eastWest ? 0 : o, 2.4, 0.16, eastWest)
  else if (ways.length > 2) for (const d of ways) { // a junction: give way from the side road
    if (ways.length === 3 ? ways.includes((d + 2) % 4) : d % 2 === 0) continue
    const [dx, dz] = DIRS[d]
    for (const row of [0, 0.32]) for (let i = 0; i < 4; i++) { const o = 0.55 + i * 0.85; dash(dx * (h - 0.5 + row) + dz * -o, dz * (h - 0.5 + row) + dx * o, 0.5, 0.14, dz !== 0) }
  }
}

/** A painted line through some points, with its corners rounded off. */
function stroke(g: Grid, colour: Colour, pts: XZ[], w = 0.3, y = 0.018, r = 5) {
  const line: XZ[] = [pts[0]]
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, pz] = pts[i], [a, b] = [pts[i - 1], pts[i + 1]].map(([x, z]): XZ => { const l = Math.hypot(x - px, z - pz); return [px + (x - px) / l * Math.min(r, l / 2), pz + (z - pz) / l * Math.min(r, l / 2)] })
    for (let k = 0; k <= 8; k++) { const t = k / 8, u = 1 - t; line.push([u * u * a[0] + 2 * u * t * px + t * t * b[0], u * u * a[1] + 2 * u * t * pz + t * t * b[1]]) }
  }
  line.push(pts[pts.length - 1])
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], l = Math.hypot(bx - ax, bz - az)
    if (l > 0.01) g.at((ax + bx) / 2, (az + bz) / 2).quad(colour, w, l + w * 0.5, 0, 0, y, Math.atan2(bx - ax, bz - az))
  }
}
/** Everything painted on the runway, taxiways and stands. */
function markings(g: Grid) {
  const bar = (x: number, z: number, w: number, d: number, colour: Colour = PAINT, y = 0.02) => g.at(x, z).quad(colour, w, d, 0, 0, y)
  for (let x = 10; x < 265; x += 10) { bar(x, 6.4, 10, 0.5); bar(x, 23.6, 10, 0.5) }
  for (let x = 38; x < 236; x += 11) bar(x, 15, 6.5, 0.5)
  for (const s of [-1, 1]) {
    const at = (d: number) => 135 + s * (130 - d) // metres in from the end of the runway
    for (const z of [8, 10, 12, 18, 20, 22]) bar(at(9), z, 9, 1.05)
    for (const z of [10, 20]) bar(at(48), z, 10, 1.8)
    for (const z of [9, 11, 19, 21]) bar(at(64), z, 7, 0.8)
    for (let i = 0; i < 16; i++) bar(at(38 + (i * 37 % 34)), 9.5 + (i * 7 % 12), 9 + i % 5, 0.35, shade(RUNWAY, 0.6), 0.011 + i * 0.0004) // rubber
  }
  for (let x = 40; x < 235; x += 14) bar(x, TAKE_OFF, 4, 0.12, OCHRE)
  stroke(g, OCHRE, [[15, 25], [15, 45], [245, 45], [245, 25]]); stroke(g, OCHRE, [[125, 45], [135, 45], [135, 25]]); stroke(g, OCHRE, [[145, 45], [135, 45], [135, 25]])
  stroke(g, OCHRE, [[235, 45], [245, 45], [245, 126], [172, 126]])
  for (const h of HANGARS) stroke(g, OCHRE, [[h.x, 113], [h.x, 126], [h.x + 10, 126]], 0.24)
  stroke(g, OCHRE, [[24, 45], [34, 45], [34, AIRLINER.z], [46, AIRLINER.z]]); stroke(g, OCHRE, [[242, 45], [231, 45], [231, FREIGHTER.z], [214, FREIGHTER.z]])
  for (const x of [15, 135, 245]) for (let u = -8; u <= 8; u += 2) { bar(x + u, 29.4, 2, 0.2, OCHRE); bar(x + u, 28.6, 1, 0.2, OCHRE) } // hold here
  // Bays: a box for each, in its terminal's colour, and hatching where nobody should stop.
  const bay = (x: number, z: number, colour: Colour) => { for (const s of [-1, 1]) { bar(x, z + s * 3, 9.2, 0.26, colour); for (const u of [-1, 1]) bar(x + u * 4.5, z + s * 2.1, 0.26, 1.8, colour) } }
  for (const t of TERMINALS) bay(t.bay.x, t.bay.z, new Color(t.colour).lerp(new Color(0xffffff), 0.2))
  bay(AIRLINER.bay.x, AIRLINER.bay.z, PAINT); bay(FREIGHTER.bay.x, FREIGHTER.bay.z, PAINT)
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) g.at(AIRLINER.foot.x, 80).quad(PAINT, 0.24, 1.9, s * 2.8, -3 + i * 1.6, 0.02, s * 0.8)
  const [w, k]: XZ[] = [[17, 18], [20, 17]] // a dashed box round each big plane
  for (const [p, a, d] of [[AIRLINER, w[0] + 3, w[1]], [FREIGHTER, k[0], k[1]]] as const) {
    for (let u = -a; u < a; u += 3) for (const s of [-1, 1]) bar(p.x + u + 0.8, p.z + s * d, 1.6, 0.18, PAINT)
    for (let v = -d; v < d; v += 3) for (const s of [-1, 1]) if (at(...[Math.round((p.x + s * a) / 10), Math.round((p.z + v) / 10)] as const) === 'a') bar(p.x + s * a, p.z + v + 0.8, 0.18, 1.6, PAINT)
  }
  g.at(FREIGHTER.bay.x, FREIGHTER.bay.z).disc(PAINT, 0.4, 0, 0, 0.02).disc(shade(CONCRETE, 1), 0.2, 0, 0, 0.022)
}

/** Posts and wire all the way round. */
function fence({ solid }: Kit) {
  for (const [c, r] of tiles) DIRS.forEach(([x, z], d) => {
    if (at(c + x, r + z) !== 'x') return
    const b = solid.at(c * TILE, r * TILE), o = 5.35, along = d % 2 === 1
    for (const y of [0.35, 0.85, 1.35, 1.8]) b.box(0xa9adb0, along ? TILE : 0.05, 0.05, along ? 0.05 : TILE, { x: x * o, y, z: z * o })
    for (let i = 0; i < 4; i++) { const u = -3.75 + i * 2.5; b.box(0x7e848a, 0.14, 2, 0.14, { x: x * o + (along ? u : 0), z: z * o + (along ? 0 : u) }).box(0x7e848a, 0.1, 0.5, 0.1, { x: x * (o + 0.15) + (along ? u : 0), y: 1.95, z: z * (o + 0.15) + (along ? 0 : u), rx: z * 0.6, rz: -x * 0.6 }) }
  })
}
/** Fields, hedges, copses and sheep on the other side of the fence, and the lights that lead in to the runway. */
function countryside(kit: Kit) {
  const { ground: g, solid, rand, pick } = kit, hedge = (x: number, z: number, w: number, d: number, h = 1.2) => solid.at(x, z).box(shade(HEDGE, 0.86 + rand() * 0.28), w, h * (0.9 + rand() * 0.2), d)
  for (let r = -OUT; r < ROWS + OUT; r++) for (let c = -OUT; c < COLS + OUT; c++) {
    if (at(c, r) !== 'x') continue
    const x = c * TILE, z = r * TILE, b = g.at(x, z), edge = c >= 0 && r >= 0 && c < COLS && r < ROWS, lead = r > 0 && r < 3
    const f = ((Math.floor(c / 3) * 7 + Math.floor(r / 3) * 13) % 5 + 5) % 5, colour = edge ? GRASS : [GRASS, 0xb7a05a, 0x99a35c, 0x8b7350, 0x7d8d4c][f]
    b.quad(shade(colour, 0.95 + rand() * 0.08), TILE, TILE, 0, 0, 0.05)
    if (edge) { if (rand() < 0.35 && !lead) tree(kit, x + (rand() - 0.5) * 5 * (r > 0 && r < ROWS - 1 ? 0.2 : 1) - (c === 0 ? 1.5 : c === COLS - 1 ? -1.5 : 0), z + (r === 0 ? -1.5 : r === ROWS - 1 ? 1.5 : 0), 1.3 + rand() * 0.8); continue }
    if (f === 1 || f === 3) for (let i = 0; i < 5; i++) b.quad(shade(colour, 0.86), TILE, 0.7, 0, -4 + i * 2, 0.055)
    if (lead) continue
    if (((c % 3) + 3) % 3 === 0) hedge(x - 5, z, 1.1, TILE)
    if (((r % 3) + 3) % 3 === 0) hedge(x, z - 5, TILE, 1.1)
    if (rand() < 0.3) tree(kit, x + (rand() - 0.5) * 8, z + (rand() - 0.5) * 8, 1.5 + rand() * 1.3)
    if (f === 0 && rand() < 0.5) { const s = solid.at(x, z); for (let i = 0; i < 3; i++) { const u = (rand() - 0.5) * 8, v = (rand() - 0.5) * 8, a = rand() * 6; s.blob(0xeee7d8, 0.55, { x: u, y: 0.75, z: v, sx: 1.5, ry: a }).blob(pick([0x3b3836, 0xdcd3c2]), 0.27, { x: u + Math.cos(a) * 0.85, y: 0.95, z: v - Math.sin(a) * 0.85 }) } } // sheep
  }
  // A windsock.
  const s = solid.at(100, 1.5)
  s.cylinder(0xd9d4c8, 0.14, 5, {}, 7)
  for (let i = 0; i < 5; i++) s.cylinder(i % 2 ? 0xf6f1e4 : 0xf07a22, 0.62 - i * 0.08, 0.95, { x: i * 0.93, y: 5 - i * 0.12, rz: -Math.PI / 2 - 0.12 }, 9, 0.54 - i * 0.08)
}

/** Small lamps along the runway and taxiways, and the pools of light that they and the floodlights make after dark. */
function lights() {
  const bulbs = new Grid(), spots: [number, number, number, number][] = [], add = (x: number, z: number, colour: number, r = 3) => { bulbs.at(x, z).box(colour, 0.4, 0.25, 0.4).box(0x3b4048, 0.6, 0.1, 0.6); spots.push([x, z, r, colour]) }
  for (let x = 10; x <= 260; x += 12.5) for (const z of [5.7, 24.3]) add(x, z, 0xfff0c8)
  for (const [x, colour] of [[5.7, 0x7dff9a], [264.3, 0x7dff9a]]) for (let z = 8; z <= 22; z += 3.5) add(x, z, colour)
  for (let c = 1; c < COLS; c++) { const x = c * TILE; if (at(c, 3) === ',') add(x, 34.5, 0x4f8dff, 2.4) }
  for (let r = 6; r < 13; r++) if (at(26, r) === ',') add(255.6, r * TILE, 0x4f8dff, 2.4)
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) for (const z of [12.5, 15, 17.5]) add(135 + s * (138 + i * 8), z, 0xfff6e4, 3.4)
  // Floodlights over the aprons, and lamps over the doors.
  for (const [x, z] of [[56, 90], [84, 92], [38, 60], [90, 72], [112, 66], [152, 68], [172, 72], [190, 88], [214, 84], [212, 56], [182, 54], [120, 88], [200, 118], [24, 92]]) spots.push([x, z, 21, 0xd8dcff])
  for (const t of TERMINALS) spots.push([t.bay.x, t.bay.z - 2, 9, 0xffc27a])
  spots.push([AIRLINER.door.x, AIRLINER.door.z + 3, 7, 0xffc27a], [FREIGHTER.ramp.x + 2, FREIGHTER.ramp.z, 8, 0xffc27a], ...HANGARS.map((h): [number, number, number, number] => [h.x, h.z + 4, 7.5, 0xffc27a]))
  const pools = new InstancedMesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), pool(0xffffff), spots.length), m = new Matrix4()
  spots.forEach(([x, z, r, colour], i) => { pools.setMatrixAt(i, m.makeScale(r, 1, r).setPosition(x, 0.13 + i * 0.0002, z)); pools.setColorAt(i, new Color(colour).multiplyScalar(r > 12 ? 0.17 : 0.6)) })
  pools.frustumCulled = false
  return { bulbs, pools }
}

/** The tree on the apron, for Christmas. */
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
