// The figure's quality in the premium design (relay/w1/topics/lessons-premium.md B14 item 2, Talal 13 Dec 23:15; add-on
// 23:55 §3; add-on 00:15 §2 and §4): shared by the two companions (wudu/companion.js, prayer/companion.js) when the app
// passes opts.quality, which it does only in a build with VITE_POLISH_LESSONS=on (../lesson-host.tsx). Without it the
// companions are exactly as they were.
// What changes is the surface and the light, never a posture, a movement or the order of the steps (each posture is
// reviewed against its text): the same joints and the same 1.5 s moves draw a smoother body (more segments on the same
// shapes), a robe and cap of cloth with a light sheen, a warm light from the painting's side with a lower contrast so the
// figure sits in the painted scene, a soft shadow on the ground and a dark soft contact shadow under what touches it.
import * as THREE from 'three'

/** More segments on the same shapes: the outline and the shading smooth, the sizes the same. */
export const SMOOTH = { tube: 1.6, round: 1.7, cyl: 36 }
export const smoothTube = (rings, seg) => [Math.round(rings * SMOOTH.tube), Math.round(seg * SMOOTH.tube)]
export const smoothRound = (n) => Math.round(n * SMOOTH.round)

/** The robe and the cap (rough cloth): a soft sheen, as cotton catches the light; skin and hair a little less flat. */
export function qualityMat(color, rough = 0.86) {
  if (rough >= 0.88)
    return new THREE.MeshPhysicalMaterial({ color, roughness: Math.min(1, rough - 0.04), metalness: 0, sheen: 0.55, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xfff1d8) })
  return new THREE.MeshStandardMaterial({ color, roughness: Math.max(0.4, rough - 0.06), metalness: 0 })
}

/** The light of the painted scenes (warm, from the painting's light, a lower contrast), day and night. */
export const QUALITY_LOOK = {
  day: { robe: 0xfbf8f1, skin: 0xd2a985, ear: 0xc4926f, cap: 0xfffdf8, hemiSky: 0xfbf8f2, hemiGround: 0xe0d3bb, hemi: 1.5, key: 0xfff3e2, keyI: 2.3, fill: 0xe3e9f4, fillI: 0.35, rimI: 0.8, shadow: 0.3, exposure: 1.05 },
  night: { robe: 0xf3ecdd, skin: 0xc9a07e, ear: 0xba8868, cap: 0xfbf7ee, hemiSky: 0xbcc4de, hemiGround: 0x52452f, hemi: 1.3, key: 0xffe9c8, keyI: 2.3, fill: 0xffd59a, fillI: 0.5, rimI: 0.6, shadow: 0.36, exposure: 1.0 },
}
/** The key light from the figure's left, above and in front (the painting's light), so the robe is modelled across
 *  its width instead of lit flat from the camera's side; its shadow falls behind and to the figure's right. */
export const QUALITY_KEY = [1.7, 4.3, 2.4]

/** setTheme's colours and lights, then the quality look's over them. */
export function applyQualityLook(name, m) {
  const T = QUALITY_LOOK[name] || QUALITY_LOOK.day
  m.robeM.color.setHex(T.robe); m.skinM.color.setHex(T.skin); m.capM.color.setHex(T.cap); m.earM.color.setHex(T.ear)
  m.hemi.color.setHex(T.hemiSky); m.hemi.groundColor.setHex(T.hemiGround); m.hemi.intensity = T.hemi
  m.key.color.setHex(T.key); m.key.intensity = T.keyI
  m.key.position.set(...QUALITY_KEY)
  m.fill.color.setHex(T.fill); m.fill.intensity = T.fillI
  m.rim.intensity = T.rimI
  m.shadowCatch.material.opacity = T.shadow
  m.renderer.toneMappingExposure = T.exposure
}

/** The soft shadow on the ground: a softer filter and a finer map for the one light that casts it. */
export function softShadows(renderer, key) {
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.bias = -0.0004
  key.shadow.normalBias = 0.02
}

function blobTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64)
  gr.addColorStop(0, 'rgba(48,32,14,0.62)')
  gr.addColorStop(0.45, 'rgba(48,32,14,0.3)')
  gr.addColorStop(1, 'rgba(48,32,14,0)')
  g.fillStyle = gr
  g.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** The contact shadow (add-on 23:55 §3, 00:40 §4): dark and soft under what touches the ground (the feet, the knees,
 *  the hands, the forehead), so the figure stands on the floor and never floats. A flat disc on the ground, stretched
 *  over the touching points each frame; it follows the joints, so it moves as softly as the figure. */
export function contactShadow(scene) {
  const mat = new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, toneMapped: false })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = 0.0015
  mesh.renderOrder = 1
  scene.add(mesh)
  return {
    mesh,
    /** j: the companion's joints; hands: the palms' centres when they rest on the ground (or none) */
    update(j, hands = []) {
      const pts = [j.ballR, j.ballL, j.ankleR, j.ankleL]
      for (const P of [j.kneeR, j.kneeL, j.head, ...hands]) if (P && P.y < 0.16) pts.push(P)
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
      for (const P of pts) {
        x0 = Math.min(x0, P.x); x1 = Math.max(x1, P.x); z0 = Math.min(z0, P.z); z1 = Math.max(z1, P.z)
      }
      mesh.position.x = (x0 + x1) / 2
      mesh.position.z = (z0 + z1) / 2
      mesh.scale.set(x1 - x0 + 0.34, z1 - z0 + 0.3, 1)
    },
    dispose() {
      mat.map.dispose()
      mat.dispose()
      mesh.geometry.dispose()
    },
  }
}

/** The faint reflection on the courtyard's marble (add-on 23:55 §3, the wudu lesson only): the figure drawn first,
 *  mirrored under the ground, pale and see-through; the scene is then drawn over it (render). */
export function reflection() {
  const ghost = new THREE.MeshBasicMaterial({ color: 0xfff6e6, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
  return {
    /** the frame: the mirrored figure, then the scene over it */
    render(renderer, scene, camera, fig) {
      const hidden = []
      for (const o of scene.children) if (o !== fig && o.visible && !o.isLight) (o.visible = false, hidden.push(o))
      const was = scene.overrideMaterial, auto = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate
      renderer.autoClear = false
      renderer.setClearColor(0x000000, 0) // to nothing: three.js begins with opaque black, and the first frame, with reduced motion perhaps the only one, hid the painting
      renderer.clear()
      scene.overrideMaterial = ghost
      renderer.shadowMap.autoUpdate = false
      fig.scale.y = -1
      renderer.render(scene, camera)
      fig.scale.y = 1
      renderer.shadowMap.autoUpdate = shadows
      scene.overrideMaterial = was
      for (const o of hidden) o.visible = true
      renderer.clearDepth()
      renderer.render(scene, camera)
      renderer.autoClear = auto
    },
    dispose() {
      ghost.dispose()
    },
  }
}
