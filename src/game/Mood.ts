import { Color, DirectionalLight, HemisphereLight, PCFShadowMap, Vector3 } from 'three'
import type { Scene, WebGLRenderer } from 'three'
import type { ShiftId } from './Shift'

interface Mood { sun: number; power: number; from: [number, number, number]; sky: number; earth: number; fill: number; back: number; leaves: number; glow: number; haze: string }
/** The light for each shift. `from` is where the sun is; `haze` tints the edges of the picture (style.css). */
const MOODS: Record<ShiftId, Mood> = {
  lost: { sun: 0xffe6c4, power: 3.3, from: [-0.72, 0.9, -0.42], sky: 0xb9c0e0, earth: 0x8a8090, fill: 1.5, back: 0xd9c49a, leaves: 0xa3b24c, glow: 0, haze: '#e8bd78' },
  mail: { sun: 0xfff4e0, power: 3, from: [0.5, 1.15, -0.4], sky: 0xb9d4e6, earth: 0x7f8a86, fill: 1.5, back: 0x9cc3cf, leaves: 0x7fae5a, glow: 0, haze: '#5f9fbd' },
  wing: { sun: 0xffb27c, power: 3.1, from: [-0.95, 0.55, -0.32], sky: 0xb3a8d6, earth: 0x7a6c86, fill: 1.6, back: 0xc79a8c, leaves: 0xb0984c, glow: 0, haze: '#93608f' },
  redeye: { sun: 0x7f9fe0, power: 1.15, from: [-0.5, 1.1, -0.5], sky: 0x5a72a8, earth: 0x2f3458, fill: 1.35, back: 0x16243a, leaves: 0x5f7f6a, glow: 1, haze: '#0a1330' },
  christmas: { sun: 0xffe4cc, power: 2, from: [0.66, 0.95, -0.42], sky: 0x9fb2ea, earth: 0x5a5f8c, fill: 1.6, back: 0xb4bbd8, leaves: 0x4f7a58, glow: 0.6, haze: '#3a4f8c' },
}

export class Light {
  private sun = new DirectionalLight()
  private sky = new HemisphereLight()
  private from = new Vector3()
  private scene: Scene
  current: Mood = MOODS.lost
  constructor(scene: Scene, renderer: WebGLRenderer) {
    this.scene = scene
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap
    this.sun.castShadow = true; this.sun.shadow.mapSize.setScalar(2048)
    this.sun.shadow.normalBias = 0.05; this.sun.shadow.bias = -0.0004; this.sun.shadow.radius = 1
    this.sun.shadow.camera.near = 1; this.sun.shadow.camera.far = 170
    scene.add(this.sun, this.sun.target, this.sky)
  }
  set(id: ShiftId) {
    const m = this.current = MOODS[id]
    this.sun.color.set(m.sun); this.sun.intensity = m.power; this.from.set(...m.from).normalize()
    this.sky.color.set(m.sky); this.sky.groundColor.set(m.earth); this.sky.intensity = m.fill
    this.scene.background = new Color(m.back)
    document.documentElement.style.setProperty('--haze', m.haze); document.body.dataset.mood = id
    return m
  }
  /** Keeps the shadows sharp by covering only what can be seen. Moves in whole texels so edges don't crawl. */
  follow(focus: Vector3, reach: number) {
    const c = this.sun.shadow.camera, size = Math.ceil(reach / 4) * 4, texel = size * 2 / 2048
    if (c.right !== size) { c.right = c.top = size; c.left = c.bottom = -size; c.updateProjectionMatrix() }
    this.sun.target.position.set(Math.round(focus.x / texel) * texel, 0, Math.round(focus.z / texel) * texel)
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.from, 85)
  }
}
