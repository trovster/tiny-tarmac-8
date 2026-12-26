import { Color, DirectionalLight, HemisphereLight, PCFShadowMap, Vector3 } from 'three'
import type { Scene, WebGLRenderer } from 'three'
import type { ShiftId } from './Shift'

interface Mood { sun: number; power: number; from: [number, number, number]; sky: number; earth: number; fill: number; back: number; leaves: number; glow: number; haze: string }
/** The light for each shift. `from` is where the sun is; `haze` tints the edges of the picture (style.css). */
const MOODS: Record<ShiftId, Mood> = {
  chores: { sun: 0xffe3b4, power: 3.4, from: [-0.74, 0.86, -0.3], sky: 0xc0c8dc, earth: 0x8f8868, fill: 1.5, back: 0x9aa862, leaves: 0x8fb04a, glow: 0, haze: '#f0c878' },
  hens: { sun: 0xfff3da, power: 3.1, from: [0.48, 1.15, -0.36], sky: 0xbcd6e4, earth: 0x888f6c, fill: 1.55, back: 0x9ab062, leaves: 0x7fae4c, glow: 0, haze: '#8fbf7a' },
  plough: { sun: 0xffc48c, power: 3.2, from: [-0.95, 0.52, -0.26], sky: 0xc3bcd6, earth: 0x8a7a72, fill: 1.55, back: 0xa8884e, leaves: 0xa7a048, glow: 0, haze: '#b0705a' },
  owl: { sun: 0x86a2dc, power: 1.2, from: [-0.5, 1.1, -0.5], sky: 0x5f78a6, earth: 0x30384c, fill: 1.4, back: 0x1a2a30, leaves: 0x5c7f58, glow: 1, haze: '#0c1630' },
  christmas: { sun: 0xffe4cc, power: 2, from: [0.66, 0.95, -0.42], sky: 0x9fb2ea, earth: 0x5a5f8c, fill: 1.6, back: 0xb4bbd8, leaves: 0x4f7a58, glow: 0.6, haze: '#3a4f8c' },
}

export class Light {
  private sun = new DirectionalLight()
  private sky = new HemisphereLight()
  private from = new Vector3()
  private scene: Scene
  current: Mood = MOODS.chores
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
