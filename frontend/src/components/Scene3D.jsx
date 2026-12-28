
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'

const SKILLS = ['Excel', 'SQL', 'Python', 'Statistics', 'Power BI', 'HTML & CSS', 'JavaScript', 'React']

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const damp = (cur, target, lambda, dt) => cur + (target - cur) * (1 - Math.exp(-lambda * dt))
const smooth = (t) => t * t * (3 - 2 * t)

function pillTexture(text, lit) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 128
  const g = c.getContext('2d')
  g.font = '700 52px "Plus Jakarta Sans", system-ui, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'

  const w = Math.min(496, g.measureText(text).width + 78)
  const x = 256 - w / 2
  const y = 16
  const h = 96
  const r = 48

  g.beginPath()
  g.moveTo(x + r, y)
  g.arcTo(x + w, y, x + w, y + h, r)
  g.arcTo(x + w, y + h, x, y + h, r)
  g.arcTo(x, y + h, x, y, r)
  g.arcTo(x, y, x + w, y, r)
  g.closePath()

  g.fillStyle = lit ? 'rgba(124,58,237,0.95)' : 'rgba(24,12,60,0.82)'
  g.fill()
  g.lineWidth = 3
  g.strokeStyle = lit ? 'rgba(233,221,255,0.95)' : 'rgba(167,139,250,0.55)'
  g.stroke()
  g.fillStyle = lit ? '#ffffff' : '#c9bdf0'
  g.fillText(text, 256, 68)

  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

function glowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64)

  gr.addColorStop(0, 'rgba(255,255,255,1)')
  gr.addColorStop(0.25, 'rgba(196,181,253,0.55)')
  gr.addColorStop(1, 'rgba(124,58,237,0)')

  g.fillStyle = gr
  g.fillRect(0, 0, 128, 128)

  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function backgroundTexture() {
  const c = document.createElement('canvas')
  c.width = 4
  c.height = 512
  const g = c.getContext('2d')
  const gr = g.createLinearGradient(0, 0, 0, 512)

  gr.addColorStop(0, '#34127a')
  gr.addColorStop(0.55, '#1f0c4d')
  gr.addColorStop(1, '#10051f')

  g.fillStyle = gr
  g.fillRect(0, 0, 4, 512)

  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function starShape(outer, inner) {
  const s = new THREE.Shape()

  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r

    if (i === 0) s.moveTo(x, y)
    else s.lineTo(x, y)
  }

  s.closePath()
  return s
}

export default function Scene3D({ onProgress }) {
  const host = useRef(null)
  const cb = useRef(onProgress)
  cb.current = onProgress

  useEffect(() => {
    const el = host.current
    let renderer

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance'
      })
    } catch (e) {
      console.warn('WebGL is not available - showing the gradient background only.', e)
      return
    }

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const small = window.innerWidth < 768
    const pr = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75)

    let W = window.innerWidth
    let H = window.innerHeight

    renderer.setPixelRatio(pr)
    renderer.setSize(W, H)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.1
    renderer.domElement.style.display = 'block'
    el.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    scene.background = backgroundTexture()
    scene.fog = new THREE.FogExp2('#1a0a3d', 0.024)

    const camera = new THREE.PerspectiveCamera(55, W / H, 0.1, 220)

    const pmrem = new THREE.PMREMGenerator(renderer)
    const room = new RoomEnvironment()
    const envTex = pmrem.fromScene(room, 0.04).texture

    scene.environment = envTex
    scene.environmentIntensity = 0.75

    if (room.dispose) room.dispose()

    scene.add(new THREE.AmbientLight('#b79cff', 0.3))

    const sun = new THREE.DirectionalLight('#eadfff', 1.5)
    sun.position.set(6, 10, 7)
    scene.add(sun)

    // Career roadmap path
    const pts = []

    for (let i = 0; i <= 10; i++) {
      pts.push(new THREE.Vector3(
        Math.sin(i * 1.15) * 5.2,
        (i / 10) * 13 + Math.sin(i * 0.9) * 0.8,
        -i * 9
      ))
    }

    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5)
    const SEG = 500

    const dimGeo = new THREE.TubeGeometry(curve, SEG, 0.08, 10, false)
    const litGeo = new THREE.TubeGeometry(curve, SEG, 0.12, 10, false)

    const dimMat = new THREE.MeshStandardMaterial({
      color: '#2b1763',
      emissive: '#5b21b6',
      emissiveIntensity: 0.55,
      roughness: 0.4,
      metalness: 0.3
    })

    const litMat = new THREE.MeshStandardMaterial({
      color: '#7c3aed',
      emissive: '#a78bfa',
      emissiveIntensity: 2.4,
      roughness: 0.3
    })

    scene.add(new THREE.Mesh(dimGeo, dimMat))

    const litTube = new THREE.Mesh(litGeo, litMat)
    scene.add(litTube)
    litGeo.setDrawRange(0, 0)

    // Skill crystals
    const colGap = new THREE.Color('#241255')
    const colLit = new THREE.Color('#9d6bff')
    const texCache = {}

    const nodes = SKILLS.map((name, i) => {
      const t = 0.09 + i * 0.112
      const p = curve.getPointAt(t)
      const side = i % 2 === 0 ? 1 : -1

      const group = new THREE.Group()
      group.position.set(p.x + side * 2.2, p.y + 0.5, p.z)

      const geo = new THREE.IcosahedronGeometry(0.78, 0)

      const mat = new THREE.MeshPhysicalMaterial({
        color: colGap,
        metalness: 0.15,
        roughness: 0.1,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        emissive: '#7c3aed',
        emissiveIntensity: 0,
        flatShading: true,
        envMapIntensity: 1.3
      })

      const crystal = new THREE.Mesh(geo, mat)

      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(geo),
        new THREE.LineBasicMaterial({
          color: '#c4b5fd',
          transparent: true,
          opacity: 0.3
        })
      )

      crystal.add(edges)

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.25, 0.018, 8, 80),
        new THREE.MeshBasicMaterial({
          color: '#c4b5fd',
          transparent: true,
          opacity: 0
        })
      )

      ring.rotation.x = Math.PI / 2

      texCache[name + 0] = pillTexture(name, false)
      texCache[name + 1] = pillTexture(name, true)

      const label = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: texCache[name + 0],
          transparent: true,
          depthWrite: false,
          toneMapped: false
        })
      )

      label.scale.set(3.2, 0.8, 1)
      label.position.y = 1.65

      group.add(crystal, ring, label)
      scene.add(group)

      return {
        t, group, crystal, edges, ring, label,
        mat, name, mix: 0,
        baseY: group.position.y,
        litLabel: false
      }
    })

    // Gold certificate medal
    const medal = new THREE.Group()

    const gold = new THREE.MeshPhysicalMaterial({
      color: '#f6c768',
      metalness: 1,
      roughness: 0.22,
      clearcoat: 0.6,
      emissive: '#f59e0b',
      emissiveIntensity: 0.15,
      envMapIntensity: 1.6
    })

    const coin = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 0.22, 64),
      gold
    )
    coin.rotation.x = Math.PI / 2

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(1.1, 0.075, 16, 64),
      gold
    )

    const starGeo = new THREE.ExtrudeGeometry(
      starShape(0.62, 0.27),
      {
        depth: 0.1,
        bevelEnabled: true,
        bevelSize: 0.03,
        bevelThickness: 0.03,
        bevelSegments: 2
      }
    )

    starGeo.center()

    const star = new THREE.Mesh(
      starGeo,
      new THREE.MeshPhysicalMaterial({
        color: '#7c3aed',
        metalness: 0.5,
        roughness: 0.2,
        clearcoat: 1,
        emissive: '#7c3aed',
        emissiveIntensity: 0.4
      })
    )

    star.position.z = 0.17

    const medalLabel = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: pillTexture('Certificate', true),
        transparent: true,
        depthWrite: false,
        toneMapped: false
      })
    )

    medalLabel.scale.set(3.2, 0.8, 1)
    medalLabel.position.y = 2.1

    medal.add(coin, rim, star)

    const MEDAL_T = 0.97
    const mp = curve.getPointAt(MEDAL_T)

    medal.position.set(mp.x, mp.y + 0.4, mp.z)
    medalLabel.position.add(medal.position)

    scene.add(medal, medalLabel)

    // Moving You orb
    const orb = new THREE.Group()

    const orbCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 48, 48),
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#e9ddff',
        emissiveIntensity: 1.4
      })
    )

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture(),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      })
    )

    halo.scale.set(1.7, 1.7, 1)

    const orbLight = new THREE.PointLight('#c4b5fd', 18, 14, 2)

    const youLabel = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: pillTexture('You', true),
        transparent: true,
        depthWrite: false,
        toneMapped: false
      })
    )

    youLabel.scale.set(1.5, 0.375, 1)
    youLabel.position.y = 0.95

    orb.add(orbCore, halo, orbLight, youLabel)
    scene.add(orb)

    // Floating shards
    const SHARDS = small ? 22 : 44

    const shardMesh = new THREE.InstancedMesh(
      new THREE.TetrahedronGeometry(0.2),
      new THREE.MeshStandardMaterial({
        color: '#7c3aed',
        metalness: 0.7,
        roughness: 0.25,
        flatShading: true,
        envMapIntensity: 1.2
      }),
      SHARDS
    )

    const shards = []

    for (let i = 0; i < SHARDS; i++) {
      const base = curve.getPointAt(Math.random())
      const a = Math.random() * Math.PI * 2
      const rad = 3 + Math.random() * 7

      shards.push({
        x: base.x + Math.cos(a) * rad,
        y: base.y + (Math.random() - 0.5) * 8,
        z: base.z + Math.sin(a) * rad,
        s: 0.6 + Math.random() * 1.6,
        rx: Math.random() * 2,
        ry: Math.random() * 2,
        ph: Math.random() * 6
      })
    }

    scene.add(shardMesh)

    // Floating dust
    const DUST = small ? 500 : 1100
    const dustArr = new Float32Array(DUST * 3)

    for (let i = 0; i < DUST; i++) {
      const base = curve.getPointAt(Math.random())
      const a = Math.random() * Math.PI * 2
      const rad = 1.5 + Math.random() * 14

      dustArr[i * 3] = base.x + Math.cos(a) * rad
      dustArr[i * 3 + 1] = base.y + (Math.random() - 0.5) * 12
      dustArr[i * 3 + 2] = base.z + Math.sin(a) * rad
    }

    const dustGeo = new THREE.BufferGeometry()
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustArr, 3))

    scene.add(new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        color: '#c4b5fd',
        size: 0.07,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    ))

    // Glow effects
    const rt = new THREE.WebGLRenderTarget(
      W * pr,
      H * pr,
      { type: THREE.HalfFloatType, samples: 4 }
    )

    const composer = new EffectComposer(renderer, rt)
    composer.setPixelRatio(pr)
    composer.setSize(W, H)

    composer.addPass(new RenderPass(scene, camera))
    composer.addPass(
      new UnrealBloomPass(
        new THREE.Vector2(W, H),
        small ? 0.25 : 0.35,
        0.5,
        0.9
      )
    )
    composer.addPass(new OutputPass())

    // Mouse movement and screen resizing
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 }

    const onMove = (e) => {
      pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2
      pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2
    }

    const onResize = () => {
      W = window.innerWidth
      H = window.innerHeight

      renderer.setSize(W, H)
      composer.setSize(W, H)

      camera.aspect = W / H
      camera.fov = W / H < 1 ? 72 : 55
      camera.updateProjectionMatrix()
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('resize', onResize)
    onResize()

    // Animation loop
    const camPos = new THREE.Vector3()
    const look = new THREE.Vector3()
    const up = new THREE.Vector3(0, 1, 0)
    const tmpA = new THREE.Vector3()
    const tmpB = new THREE.Vector3()
    const right = new THREE.Vector3()
    const dummy = new THREE.Object3D()

    let sp = 0
    let time = 0
    let last = performance.now()
    let raf = 0
    let lastCount = -1
    let first = true

    const report = (n) => {
      if (n !== lastCount) {
        lastCount = n
        if (cb.current) cb.current({ n, total: SKILLS.length })
      }
    }

    report(0)

    const loop = (now) => {
      raf = requestAnimationFrame(loop)

      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      time += dt

      const max = document.documentElement.scrollHeight - window.innerHeight
      const p = max > 0 ? clamp(window.scrollY / max, 0, 1) : 0

      sp = first ? p : damp(sp, p, 3.5, dt)

      const tc = sp * 0.93
      const orbT = tc + 0.045

      const base = curve.getPointAt(tc)
      const tan = curve.getTangentAt(tc)

      tmpA.copy(base).addScaledVector(tan, -5.4)
      tmpA.y += 2.4

      if (!reduce) {
        pointer.x = damp(pointer.x, pointer.tx, 2.5, dt)
        pointer.y = damp(pointer.y, pointer.ty, 2.5, dt)
        tmpA.x += pointer.x * 0.9
        tmpA.y -= pointer.y * 0.5
      }

      tmpB.copy(curve.getPointAt(Math.min(tc + 0.08, 1)))
      tmpB.y += 0.6

      const shift = (W > 992 ? 3.0 : 0) *
        (1 - smooth(clamp(sp / 0.1, 0, 1)))

      right.copy(tmpB).sub(tmpA).normalize().cross(up).normalize()
      tmpB.addScaledVector(right, -shift)

      if (first) {
        camPos.copy(tmpA)
        look.copy(tmpB)
      } else {
        camPos.lerp(tmpA, 1 - Math.exp(-6 * dt))
        look.lerp(tmpB, 1 - Math.exp(-6 * dt))
      }

      camera.position.copy(camPos)
      camera.lookAt(look)

      // Orb travels along the path
      const op = curve.getPointAt(clamp(orbT, 0, 1))

      orb.position.set(
        op.x,
        op.y + 0.4 + (reduce ? 0 : Math.sin(time * 2) * 0.07),
        op.z
      )

      halo.material.opacity = 0.45 +
        (reduce ? 0 : Math.sin(time * 3) * 0.12)

      litGeo.setDrawRange(
        0,
        Math.floor((litGeo.index.count * clamp(orbT, 0, 1)) / 3) * 3
      )

      // Skill crystals glow as the orb passes
      let count = 0

      nodes.forEach((n, i) => {
        const on = orbT >= n.t

        if (on && n.mix > 0.6) count++

        n.mix = damp(n.mix, on ? 1 : 0, 4, dt)

        const m = n.mix

        n.mat.color.lerpColors(colGap, colLit, m)
        n.mat.emissiveIntensity = m * 1.7
        n.edges.material.opacity = 0.3 + 0.7 * m
        n.ring.material.opacity = m * 0.85
        n.ring.scale.setScalar(1 + (1 - m) * 0.5)

        n.group.scale.setScalar(
          1 + 0.22 * Math.sin(Math.PI * clamp(m, 0, 1))
        )

        if (!reduce) {
          n.crystal.rotation.y += dt * (0.25 + m * 0.6)
          n.crystal.rotation.x = Math.sin(time * 0.6 + i) * 0.2
          n.group.position.y = n.baseY +
            Math.sin(time * 0.9 + i * 1.7) * 0.18
        }

        if (m > 0.5 && !n.litLabel) {
          n.litLabel = true
          n.label.material.map = texCache[n.name + 1]
          n.label.material.needsUpdate = true
        }

        if (m < 0.4 && n.litLabel) {
          n.litLabel = false
          n.label.material.map = texCache[n.name + 0]
          n.label.material.needsUpdate = true
        }
      })

      report(count)

      // Certificate medal glows at the end
      gold.emissiveIntensity = damp(
        gold.emissiveIntensity,
        orbT > MEDAL_T - 0.03 ? 0.9 : 0.15,
        3,
        dt
      )

      if (!reduce) medal.rotation.y = time * 0.7

      // Floating crystal shards
      for (let i = 0; i < SHARDS; i++) {
        const s = shards[i]

        dummy.position.set(
          s.x,
          s.y + (reduce ? 0 : Math.sin(time * 0.6 + s.ph) * 0.4),
          s.z
        )

        dummy.rotation.set(
          reduce ? 0 : time * 0.3 * s.rx,
          reduce ? 0 : time * 0.3 * s.ry,
          0
        )

        dummy.scale.setScalar(s.s)
        dummy.updateMatrix()
        shardMesh.setMatrixAt(i, dummy.matrix)
      }

      shardMesh.instanceMatrix.needsUpdate = true

      composer.render()
      first = false
    }

    raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)

      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('resize', onResize)

      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose()

        const mats = o.material
          ? (Array.isArray(o.material) ? o.material : [o.material])
          : []

        mats.forEach((mm) => {
          Object.values(mm).forEach((v) => {
            if (v && v.isTexture) v.dispose()
          })
          mm.dispose()
        })
      })

      Object.values(texCache).forEach((t) => t.dispose())

      envTex.dispose()
      pmrem.dispose()
      rt.dispose()

      if (composer.dispose) composer.dispose()

      renderer.dispose()

      if (renderer.forceContextLoss) {
        renderer.forceContextLoss()
      }

      if (renderer.domElement.parentNode === el) {
        el.removeChild(renderer.domElement)
      }
    }
  }, [])

  return <div ref={host} className="scene3d scene3d-gl" aria-hidden="true" />
}
